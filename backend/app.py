import os
import json
import uuid
import datetime
from flask import Flask, request, jsonify, send_from_directory, send_file, redirect, Response
from flask_cors import CORS
from werkzeug.utils import secure_filename
import zipfile
import io
import boto3
from moviepy.editor import VideoFileClip
import tempfile
import requests

app = Flask(__name__, static_folder='static', static_url_path='')
CORS(app)  # Enable CORS for all routes

# Configuration
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_DIR = os.path.join(BASE_DIR, 'db')
UPLOADS_DIR = os.path.join(BASE_DIR, 'uploads')
USERS_FILE = os.path.join(DB_DIR, 'users.json')
PROJECTS_FILE = os.path.join(DB_DIR, 'projects.json')

# Ensure directories exist
os.makedirs(UPLOADS_DIR, exist_ok=True)
os.makedirs(DB_DIR, exist_ok=True)

# S3 Configuration
S3_ACCESS_KEY = "AKIA3ETPXFJGJVSFMZPX"
S3_SECRET_KEY = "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"
S3_BUCKET_NAME = "s3videocrafter"
S3_REGION = "us-east-1"

s3_client = boto3.client(
    's3',
    aws_access_key_id=S3_ACCESS_KEY,
    aws_secret_access_key=S3_SECRET_KEY,
    region_name=S3_REGION
)

TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")

# Helper Functions
def load_json(filepath):
    if not os.path.exists(filepath):
        return []
    with open(filepath, 'r') as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return []

def save_json(filepath, data):
    with open(filepath, 'w') as f:
        json.dump(data, f, indent=2)


def send_telegram_notification(message: str):
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHAT_ID:
        print("Telegram credentials missing")
        return

    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"

    payload = {
        "chat_id": TELEGRAM_CHAT_ID,
        "text": message
    }

    try:
        requests.post(url, json=payload, timeout=5)
    except Exception as e:
        print("Telegram error:", e)


# --- Routes ---

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    
    users = load_json(USERS_FILE)
    user = next((u for u in users if u['email'] == email and u['password'] == password), None)
    
    if user:
        return jsonify({'success': True, 'role': user['role'], 'user': user})
    
    return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    
    if not email or not password:
         return jsonify({'error': 'Email and password are required'}), 400

    users = load_json(USERS_FILE)
    
    # Check if email exists
    if any(u['email'] == email for u in users):
        return jsonify({'error': 'Email already exists'}), 409
        
    new_user = {
        'id': str(uuid.uuid4()),
        'email': email,
        'password': password,
        'role': 'FREELANCER',
        'name': email.split('@')[0]
    }
    
    users.append(new_user)
    save_json(USERS_FILE, users)
    
    return jsonify({'success': True, 'message': 'Account created successfully'})

@app.route('/api/projects', methods=['GET'])
def get_projects():
    projects = load_json(PROJECTS_FILE)
    
    # Freelancer Isolation Logic
    freelancer_id = request.args.get('freelancerId')
    
    if freelancer_id:
        # Filter submissions so freelancer only sees their own work
        filtered_projects = []
        for p in projects:
            p_copy = json.loads(json.dumps(p)) 
            for cr in p_copy['clipRequests']:
                global_status = cr.get('status', 'NOT_STARTED')
                cr['submissions'] = [s for s in cr['submissions'] if s.get('freelancerId') == freelancer_id]
                if global_status == 'APPROVED':
                    cr['status'] = 'APPROVED'
                else:
                    if not cr['submissions']:
                        cr['status'] = 'NOT_STARTED'
                    else:
                        last_sub = cr['submissions'][-1]
                        cr['status'] = last_sub.get('adminDecision', 'SUBMITTED')
            filtered_projects.append(p_copy)
        
        return jsonify(filtered_projects)
        
    # Admin View
    for p in projects:
        active_emails = set()
        for cr in p['clipRequests']:
            for sub in cr['submissions']:
                if sub.get('freelancerEmail'):
                    active_emails.add(sub['freelancerEmail'])
        p['activeFreelancers'] = ", ".join(sorted(list(active_emails))) if active_emails else None

    return jsonify(projects)

@app.route('/api/projects', methods=['POST'])
def create_project():
    data = request.json
    name = data.get('name')
    freelancer_name = "Open Pool" # Auto-set to Open Pool as requested
    due_date = data.get('due_date')
    script_text = data.get('script_text', '')
    
    if not name or not script_text:
        return jsonify({'error': 'Name and Script are required'}), 400

    # Parse Script: Split by newlines, filter empty, clean quotes
    sentences = []
    for line in script_text.split('\n'):
        clean_line = line.strip().replace('"', '').replace("'", "").strip() # Remove double and single quotes
        if clean_line:
            sentences.append(clean_line)
    
    clip_requests = []
    for sentence in sentences:
        clip_requests.append({
            'id': str(uuid.uuid4()),
            'sentence': sentence,
            'notes': '',
            'status': 'NOT_STARTED',
            'submissions': []
        })

    new_project = {
        'id': str(uuid.uuid4()),
        'name': name,
        'freelancerName': freelancer_name,
        'dueDate': due_date,
        'clipRequests': clip_requests,
        'createdAt': datetime.datetime.now().isoformat()
    }
    
    projects = load_json(PROJECTS_FILE)
    projects.append(new_project)
    save_json(PROJECTS_FILE, projects)
    
    return jsonify(new_project), 201

@app.route('/api/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
        
    filename = secure_filename(file.filename)
    unique_filename = f"{uuid.uuid4()}_{filename}"
    filepath = os.path.join(UPLOADS_DIR, unique_filename)
    
    # Save to final location directly (Local Storage)
    file.save(filepath)
        
    try:
        # Check duration
        clip = VideoFileClip(filepath)
        duration = clip.duration
        clip.close()
        
        if duration < 3 or duration > 20:
            os.remove(filepath)
            return jsonify({'error': 'Clip must be between 3 and 20 seconds'}), 400
            
        # Upload to S3
        s3_client.upload_file(
            filepath, 
            S3_BUCKET_NAME, 
            unique_filename,
            ExtraArgs={'ContentType': file.content_type}
        )
        
        # We KEEP the local file as a cache!
        # This gives us S3 backup + Instant Local Playback.
        # If the server restarts or cleans temp, we can re-download (handled in serve route).
        
        file_url = f"/api/uploads/{unique_filename}"
        return jsonify({'url': file_url, 'filename': filename, 'serverFilename': unique_filename})
        
    except Exception as e:
        print(f"Upload error: {e}")
        # Only delete local if it failed; if success we keep it for cache
        if os.path.exists(filepath):
             try: os.remove(filepath)
             except: pass
        return jsonify({'error': str(e)}), 500
    # No finally block removing the file, we keep it!

@app.route('/api/uploads/<filename>')
def serve_upload(filename):
    local_path = os.path.join(UPLOADS_DIR, filename)
    
    # 1. Try serving local cache
    if os.path.exists(local_path):
        return send_from_directory(UPLOADS_DIR, filename)
    
    # 2. If missing locally, fetch from S3 (Self-Healing Cache)
    try:
        print(f"Fetching {filename} from S3 cache...")
        s3_client.download_file(S3_BUCKET_NAME, filename, local_path)
        return send_from_directory(UPLOADS_DIR, filename)
    except Exception as e:
        print(f"S3 Fetch Error: {e}")
        return jsonify({'error': 'File not found'}), 404

@app.route('/api/submit-clip', methods=['POST'])
def submit_clip():
    data = request.json
    project_id = data.get('projectId')
    clip_request_id = data.get('clipRequestId')
    file_url = data.get('fileUrl')
    file_name = data.get('fileName')
    freelancer_id = data.get('freelancerId')
    freelancer_name = data.get('freelancerName', 'Unknown')
    freelancer_note = data.get('freelancerNote', '')
    
    projects = load_json(PROJECTS_FILE)
    project = next((p for p in projects if p['id'] == project_id), None)
    
    if not project:
        return jsonify({'error': 'Project not found'}), 404
        
    clip_request = next((cr for cr in project['clipRequests'] if cr['id'] == clip_request_id), None)
    
    if not clip_request:
        return jsonify({'error': 'Clip request not found'}), 404
    
    # Get freelancer email from users database
    users = load_json(USERS_FILE)
    freelancer = next((u for u in users if u['id'] == freelancer_id), None)
    freelancer_email = freelancer['email'] if freelancer else None
        
    new_submission = {
        'id': str(uuid.uuid4()),
        'createdAt': datetime.datetime.now().strftime("%Y-%m-%d %H:%M"),
        'fileName': file_name,
        'url': file_url,
        'freelancerId': freelancer_id,
        'freelancerName': freelancer_name,
        'freelancerEmail': freelancer_email,
        'freelancerNote': freelancer_note,
        'adminDecision': 'PENDING',
        'adminComment': ''
    }
    
    clip_request['submissions'].append(new_submission)
    
    # Only update global status if it's the most relevant one? 
    # Actually, for Open Pool, the global status might be confusing. 
    # But filters handle the view. We set it to SUBMITTED to indicate generic activity.
    clip_request['status'] = 'SUBMITTED'
    
    save_json(PROJECTS_FILE, projects)

    # --- Telegram Notification ---
    send_telegram_notification(
        "📥 New clip submitted\n"
        f"Project: {project.get('name')}\n"
        f"Sentence: {clip_request.get('sentence')[:60]}...\n"
        f"Freelancer: {freelancer_name}\n"
        f"Email: {freelancer_email or 'N/A'}"
    )

    return jsonify({'success': True, 'clipRequest': clip_request})

@app.route('/api/review-clip', methods=['POST'])
def review_clip():
    data = request.json
    project_id = data.get('projectId')
    clip_request_id = data.get('clipRequestId')
    submission_id = data.get('submissionId')
    decision = data.get('decision') # APPROVED or CHANGES_REQUESTED
    comment = data.get('comment', '')
    
    projects = load_json(PROJECTS_FILE)
    project = next((p for p in projects if p['id'] == project_id), None)
    if not project: return jsonify({'error': 'Project not found'}), 404
    
    clip_request = next((cr for cr in project['clipRequests'] if cr['id'] == clip_request_id), None)
    if not clip_request: return jsonify({'error': 'Clip request not found'}), 404
    
    # Find the specific submission by ID
    target_submission = next((s for s in clip_request['submissions'] if s['id'] == submission_id), None)
    if not target_submission: return jsonify({'error': 'Submission not found'}), 404
    
    # Update the specific submission
    target_submission['adminDecision'] = decision
    target_submission['adminComment'] = comment
    
    # If approving, set global status to APPROVED so all freelancers see "Position Filled"
    if decision == 'APPROVED':
        clip_request['status'] = 'APPROVED'
    elif decision == 'CHANGES_REQUESTED':
        # Reverted auto-delete so freelancer can see the file/feedback
        # Frontend for Admin will hide the player to "remove" it from their view
        
        # For changes requested, keep status as SUBMITTED unless already approved
        if clip_request['status'] != 'APPROVED':
            clip_request['status'] = 'SUBMITTED'
    
    save_json(PROJECTS_FILE, projects)
    return jsonify({'success': True, 'clipRequest': clip_request})

@app.route('/api/projects/<project_id>/sentences', methods=['POST'])
def add_sentences(project_id):
    data = request.json
    script_text = data.get('script_text', '')
    
    projects = load_json(PROJECTS_FILE)
    project = next((p for p in projects if p['id'] == project_id), None)
    
    if not project:
        return jsonify({'error': 'Project not found'}), 404
        
    sentences = []
    for line in script_text.split('\n'):
        clean_line = line.strip().replace('"', '').replace("'", "").strip()
        if clean_line:
            sentences.append(clean_line)
            
    new_requests = []
    for sentence in sentences:
        new_req = {
            'id': str(uuid.uuid4()),
            'sentence': sentence,
            'notes': '',
            'status': 'NOT_STARTED',
            'submissions': []
        }
        project['clipRequests'].append(new_req)
        new_requests.append(new_req)
        
    save_json(PROJECTS_FILE, projects)
    return jsonify({'success': True, 'added': new_requests})

@app.route('/api/download/<submission_id>', methods=['GET'])
def download_clip(submission_id):
    projects = load_json(PROJECTS_FILE)
    
    # Find submission and related sentence
    target_sub = None
    target_sentence = None
    
    for p in projects:
        for cr in p['clipRequests']:
            for sub in cr['submissions']:
                if sub['id'] == submission_id:
                    target_sub = sub
                    target_sentence = cr['sentence']
                    break
            if target_sub: break
        if target_sub: break
        
    if not target_sub:
        return jsonify({'error': 'Submission not found'}), 404
        
    # Construct filename from sentence
    # limit length, remove illegal chars
    safe_sentence = "".join([c for c in target_sentence if c.isalnum() or c in (' ', '-', '_')]).strip()
    safe_sentence = safe_sentence[:50] # Limit length
    original_ext = os.path.splitext(target_sub['fileName'])[1]
    download_name = f"{safe_sentence}{original_ext}"
    
    server_filename = target_sub['url'].split('/')[-1]
    
    # Always serve from local uploads dir
    return send_from_directory(UPLOADS_DIR, server_filename, as_attachment=True, download_name=download_name)
    
@app.route('/api/submissions/<submission_id>', methods=['DELETE'])
def delete_submission(submission_id):
    projects = load_json(PROJECTS_FILE)
    freelancer_id = request.args.get('freelancerId')
    
    submission_found = False
    
    for p in projects:
        for cr in p['clipRequests']:
            original_count = len(cr['submissions'])
            # Filter out the submission to delete
            # Security: If freelancerId is provided, ensure they own it. 
            # If Admin (no freelancerId passed or we trust client context for this MVP), just delete.
            # For this MVP, we'll check ownership if freelancerId is present.
            
            new_submissions = []
            for sub in cr['submissions']:
                if sub['id'] == submission_id:
                    if freelancer_id and sub.get('freelancerId') != freelancer_id:
                        return jsonify({'error': 'Unauthorized'}), 403
                    submission_found = True
                    
                    # Common: Delete actual file from disk
                    filename = sub.get('url', '').split('/')[-1]
                    if filename:
                        try:
                            os.remove(os.path.join(UPLOADS_DIR, filename))
                        except: pass
                    
                    if not freelancer_id: 
                        # Admin Action: Soft Delete (Keep record, clear URL, auto-message)
                        sub['url'] = ''
                        sub['fileName'] += ' (Deleted by Admin)'
                        sub['adminDecision'] = 'CHANGES_REQUESTED' # Treat as rejected
                        
                        sys_msg = {
                            'id': str(uuid.uuid4()),
                            'sender': 'Admin',
                            'text': (f"Your clip for '{cr['sentence'][:30]}...' was deleted. "
                                     "Your clip doesn’t match our requirements please remember the following:\n\n"
                                     "• Straight to the point: the clip should immediately show the action/idea we’re illustrating (no long intro, no slow buildup).\n"
                                     "- 4:5 Aspect Ratio\n"
                                     "- Has no text on the video\n"
                                     "- Has no watermark on the video"),
                            'timestamp': datetime.datetime.now().isoformat()
                        }
                        if 'messages' not in p: p['messages'] = []
                        p['messages'].append(sys_msg)
                        
                        new_submissions.append(sub) # Keep the record
                    else:
                        # Freelancer Action: Hard Delete (Remove entirely)
                        continue 
                else:
                    new_submissions.append(sub)
            
            if submission_found:
                cr['submissions'] = new_submissions
                # Re-evaluate status
                if not cr['submissions']:
                    cr['status'] = 'NOT_STARTED'
                else:
                    # If soft deleted, it exists with CHANGES_REQUESTED
                    last_sub = cr['submissions'][-1]
                    decision = last_sub.get('adminDecision', 'SUBMITTED')
                    if decision == 'APPROVED':
                        cr['status'] = 'APPROVED'
                    elif decision == 'CHANGES_REQUESTED':
                        cr['status'] = 'SUBMITTED' # Or custom status? Let's stick to SUBMITTED to show activity
                    else:
                        cr['status'] = 'SUBMITTED'
                break
        if submission_found: break
        
    if not submission_found:
        return jsonify({'error': 'Submission not found'}), 404
        
    save_json(PROJECTS_FILE, projects)
    return jsonify({'success': True})

@app.route('/api/notifications', methods=['GET'])
def get_notifications():
    # Derived notifications based on state
    role = request.args.get('role')
    user_id = request.args.get('userId')
    
    projects = load_json(PROJECTS_FILE)
    notifications = []
    
    for p in projects:
        for cr in p['clipRequests']:
            # Admin Notifications: New Submissions that are PENDING
            if role == 'ADMIN':
                for sub in cr['submissions']:
                    if sub.get('adminDecision') == 'PENDING':
                        notifications.append({
                            'id': sub['id'],
                            'type': 'NEW_SUBMISSION',
                            'project': p['name'],
                            'sentence': cr['sentence'],
                            'time': sub['createdAt'],
                            'freelancer': sub.get('freelancerName', 'Unknown')
                        })
            
            # Freelancer Notifications: Approvals or Changes Requested on THEIR submissions
            elif role == 'FREELANCER' and user_id:
                for sub in cr['submissions']:
                    if sub.get('freelancerId') == user_id:
                        # If decision is made
                        decision = sub.get('adminDecision')
                        if decision == 'CHANGES_REQUESTED':
                            notifications.append({
                                'id': sub['id'],
                                'type': 'CHANGES_REQUESTED',
                                'project': p['name'],
                                'sentence': cr['sentence'],
                                'time': sub['createdAt'], # Or a separate 'updatedAt'? Using create for now.
                                'notes': sub.get('adminComment', '')
                            })
                        elif decision == 'APPROVED':
                             notifications.append({
                                'id': sub['id'],
                                'type': 'APPROVED',
                                'project': p['name'],
                                'sentence': cr['sentence'],
                                'time': sub['createdAt']
                            })

    # Sort by time (descending - simple string compare works for ISO-like YYYY-MM-DD HH:MM)
    notifications.sort(key=lambda x: x['time'], reverse=True)
    
    return jsonify(notifications)

@app.route('/api/projects/<project_id>/export', methods=['GET'])
def export_project(project_id):
    projects = load_json(PROJECTS_FILE)
    project = next((p for p in projects if p['id'] == project_id), None)
    
    if not project:
        return jsonify({'error': 'Project not found'}), 404
        
    # Create in-memory zip
    memory_file = io.BytesIO()
    with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zf:
        added_files = set()
        for cr in project['clipRequests']:
            # Find approved submission
            approved_sub = next((s for s in cr['submissions'] if s.get('adminDecision') == 'APPROVED'), None)
            if approved_sub:
                # Resolve file path
                server_filename = approved_sub['url'].split('/')[-1]
                filepath = os.path.join(UPLOADS_DIR, server_filename)
                
                # Construct nice filename
                safe_sentence = "".join([c for c in cr['sentence'] if c.isalnum() or c in (' ', '-', '_')]).strip()
                safe_sentence = safe_sentence[:50]
                ext = os.path.splitext(approved_sub['fileName'])[1]
                zip_filename = f"{safe_sentence}{ext}"
                
                # Handle duplicates in zip
                counter = 1
                base_name = zip_filename
                while zip_filename in added_files:
                    name_part, ext_part = os.path.splitext(base_name)
                    zip_filename = f"{name_part}_{counter}{ext_part}"
                    counter += 1

                if os.path.exists(filepath):
                    zf.write(filepath, zip_filename)
                    added_files.add(zip_filename)
                    
    memory_file.seek(0)
    memory_file.seek(0)
    return send_file(
        memory_file,
        mimetype='application/zip',
        as_attachment=True,
        download_name=f"{project['name'].replace(' ', '_')}_approved_clips.zip"
    )

@app.route('/api/projects/<project_id>', methods=['DELETE'])
def delete_project(project_id):
    projects = load_json(PROJECTS_FILE)
    projects = [p for p in projects if p['id'] != project_id]
    save_json(PROJECTS_FILE, projects)
    return jsonify({'success': True})

@app.route('/api/projects/<project_id>/contact', methods=['POST'])
def contact_admin(project_id):
    data = request.json
    message = data.get('message')
    sender = data.get('sender', 'Anonymous')
    
    projects = load_json(PROJECTS_FILE)
    project = next((p for p in projects if p['id'] == project_id), None)
    
    if not project:
        return jsonify({'error': 'Project not found'}), 404
        
    if 'messages' not in project:
        project['messages'] = []
        
    msg_obj = {
        'id': str(uuid.uuid4()),
        'sender': sender,
        'message': message,
        'createdAt': datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    }
    project['messages'].append(msg_obj)
    save_json(PROJECTS_FILE, projects)
    
    return jsonify({'success': True, 'message': msg_obj})

@app.route('/')
def serve_index():
    return send_from_directory(app.static_folder, 'index.html')

@app.errorhandler(404)
def not_found(e):
    # For SPA: serve index.html for unknown routes so React Router handles them
    return send_from_directory(app.static_folder, 'index.html')

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', debug=True, port=port)
