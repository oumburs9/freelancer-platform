import json

# Load users to get email mappings
with open('db/users.json', 'r') as f:
    users = json.load(f)

# Create freelancerId -> email mapping
user_emails = {user['id']: user['email'] for user in users}

# Load projects
with open('db/projects.json', 'r') as f:
    projects = json.load(f)

# Update all submissions with freelancerEmail
updated_count = 0
for project in projects:
    for clip_request in project['clipRequests']:
        for submission in clip_request['submissions']:
            freelancer_id = submission.get('freelancerId')
            if freelancer_id and freelancer_id in user_emails:
                submission['freelancerEmail'] = user_emails[freelancer_id]
                updated_count += 1
                print(f"Added email {user_emails[freelancer_id]} to submission {submission['id']}")

# Save updated projects
with open('db/projects.json', 'w') as f:
    json.dump(projects, f, indent=2)

print(f"\nDone! Updated {updated_count} submissions with freelancerEmail field.")
