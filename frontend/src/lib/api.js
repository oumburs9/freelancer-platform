const API_BASE = '/api';

export async function login(email, password) {
    const res = await fetch(`${API_BASE}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error('Login failed');
    return res.json();
}

export async function register(email, password) {
    const res = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
    });
    // Return the response object itself so caller can check status (e.g. 409)
    // Or throw error if not ok, but caller needs to handle specific 409
    if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Registration failed');
    }
    return res.json();
}

export async function getProjects(freelancerId = null) {
    const url = freelancerId
        ? `${API_BASE}/projects?freelancerId=${freelancerId}`
        : `${API_BASE}/projects`;

    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch projects');
    return res.json();
}

export async function createProject(data) {
    const res = await fetch(`${API_BASE}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create project');
    return res.json();
}

export async function addSentences(projectId, scriptText) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/sentences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script_text: scriptText }),
    });
    if (!res.ok) throw new Error('Failed to add sentences');
    return res.json();
}

export async function deleteSubmission(submissionId, freelancerId) {
    const res = await fetch(`${API_BASE}/submissions/${submissionId}?freelancerId=${freelancerId || ''}`, {
        method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete submission');
    return res.json();
}

export async function getNotifications(role, userId) {
    const res = await fetch(`${API_BASE}/notifications?role=${role}&userId=${userId || ''}`);
    if (!res.ok) throw new Error('Failed to fetch notifications');
    return res.json();
}

export async function uploadClip(projectId, clipRequestId, file, freelancerId, freelancerName, note = '') {
    const formData = new FormData();
    formData.append('file', file);

    // 1. Upload File
    const uploadRes = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
    });
    if (!uploadRes.ok) throw new Error('File upload failed');
    const uploadData = await uploadRes.json();

    // 2. Submit Clip Metadata
    const submitRes = await fetch(`${API_BASE}/submit-clip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            projectId,
            clipRequestId,
            fileUrl: uploadData.url,
            fileName: uploadData.filename,
            freelancerId,
            freelancerName,
            freelancerNote: note
        }),
    });
    if (!submitRes.ok) throw new Error('Clip submission failed');
    return submitRes.json();
}

export async function reviewClip(projectId, clipRequestId, submissionId, decision, comment) {
    const res = await fetch(`${API_BASE}/review-clip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, clipRequestId, submissionId, decision, comment }),
    });
    if (!res.ok) throw new Error('Review failed');
    return res.json();
}

export function getExportUrl(projectId) {
    return `${API_BASE}/projects/${projectId}/export`;
}

export async function deleteProject(projectId) {
    const res = await fetch(`${API_BASE}/projects/${projectId}`, {
        method: 'DELETE',
    });
    if (!res.ok) throw new Error('Delete failed');
    return res.json();
}

export async function sendMessage(projectId, sender, message) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender, message }),
    });
    if (!res.ok) throw new Error('Message failure');
    return res.json();
}
