export const STATUS = {
    NOT_STARTED: "NOT_STARTED",
    SUBMITTED: "SUBMITTED",
    CHANGES_REQUESTED: "CHANGES_REQUESTED",
    APPROVED: "APPROVED",
};

export const ROLE = {
    ADMIN: "ADMIN",
    FREELANCER: "FREELANCER",
};

export function calcProjectProgress(project) {
    if (!project) return { total: 0, approved: 0, pct: 0 };
    const total = project.clipRequests.length;
    const approved = project.clipRequests.filter((r) => r.status === STATUS.APPROVED).length;
    const pct = total === 0 ? 0 : Math.round((approved / total) * 100);
    return { total, approved, pct };
}

export function getLatestSubmission(clipRequest) {
    if (!clipRequest.submissions?.length) return null;
    return clipRequest.submissions[clipRequest.submissions.length - 1];
}
