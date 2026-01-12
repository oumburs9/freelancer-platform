import React, { useRef } from "react";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { STATUS, ROLE, getLatestSubmission } from "../lib/helpers";

function StatusBadge({ status }) {
    switch (status) {
        case STATUS.APPROVED:
            return <Badge tone="green">Approved</Badge>;
        case STATUS.CHANGES_REQUESTED:
            return <Badge tone="orange">Changes requested</Badge>;
        case STATUS.SUBMITTED:
            return <Badge tone="blue">Pending</Badge>;
        case STATUS.NOT_STARTED:
            return <Badge tone="neutral">Not started</Badge>;
        default:
            return <Badge tone="neutral">Pending</Badge>;
    }
}

export function ClipRow({ cr, role, user, onApprove, onRequestChanges, onUpload, onDelete }) {
    const latest = getLatestSubmission(cr);

    const getVideoUrl = (url) => {
        if (!url) return "";
        if (url.startsWith("http") || url.startsWith("blob:")) return url;
        return url;
    };

    const hasSubmission = !!latest;
    const status = cr.status;

    // Helper to check if THIS specific freelancer is the winner
    // distinct from just "is the clip approved"
    const isMySubmissionApproved = role === ROLE.FREELANCER && latest && latest.adminDecision === 'APPROVED';

    // For admin: show all submissions
    // For freelancer: show only their own (already filtered by backend)
    const submissionsToShow = role === ROLE.ADMIN
        ? cr.submissions.filter(s => s.url && s.adminDecision !== 'CHANGES_REQUESTED')
        : cr.submissions.filter(s => s.freelancerId === user?.id);

    // If Admin and no active submissions (all deleted), show nothing expanded?
    // Or just show the row. The row handles empty submissionsToShow gracefully.

    // RENDER: Position Filled View (Freelancer Only, Clip is Approved)
    if (role === ROLE.FREELANCER && status === STATUS.APPROVED) {
        return (
            <div className="border rounded-lg p-4 bg-white shadow-sm hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                        <div className="flex items-center gap-3 mb-1">
                            <h3 className="font-semibold text-gray-800">{cr.sentence}</h3>
                            <StatusBadge status={status} />
                        </div>
                        {cr.notes && (
                            <p className="text-sm text-gray-500 mt-1">Notes: {cr.notes}</p>
                        )}
                    </div>
                </div>

                <div className="mt-4 border-2 border-dashed border-green-100 bg-green-50/30 rounded-lg p-8 flex flex-col items-center justify-center">
                    <div className="text-center">
                        <svg className="mx-auto h-12 w-12 text-green-500 mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-lg font-semibold text-gray-700">Position Filled - Approved</p>
                        {isMySubmissionApproved ? (
                            <p className="text-sm text-green-600 font-medium mt-2">✓ Your submission was selected!</p>
                        ) : (
                            <p className="text-sm text-gray-500 mt-1">Another submission was selected for this clip</p>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // RENDER: Default View (Admin or Pending details)
    return (
        <div className="border rounded-lg p-4 bg-white shadow-sm hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                        <h3 className="font-semibold text-gray-800">{cr.sentence}</h3>
                        <StatusBadge status={status} />
                    </div>
                    {cr.notes && (
                        <p className="text-sm text-gray-500 mt-1">Notes: {cr.notes}</p>
                    )}
                </div>
            </div>

            {submissionsToShow.length > 0 ? (
                <div className="mt-4 space-y-4">
                    {submissionsToShow.map((submission, index) => (
                        <div key={submission.id} className="bg-gray-50 rounded p-3 border border-gray-200">
                            {/* Show freelancer info for admin when multiple submissions */}
                            {role === ROLE.ADMIN && submissionsToShow.length > 1 && (
                                <div className="mb-2 flex items-center justify-between">
                                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                                        Submission {index + 1} - {submission.freelancerEmail || submission.freelancerName || "Unknown"}
                                    </span>
                                    <span className="text-xs text-gray-500">{submission.createdAt}</span>
                                </div>
                            )}

                            {/* Show freelancer email for single submission too */}
                            {role === ROLE.ADMIN && submissionsToShow.length === 1 && (
                                <div className="mb-2">
                                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                                        {submission.freelancerEmail || submission.freelancerName || "Unknown Freelancer"}
                                    </span>
                                </div>
                            )}

                            <div className="flex flex-col md:flex-row gap-4">
                                {/* Hide player for Admin if changes requested (to "remove" from view as requested) */}
                                {/* Also hide if URL is empty (deleted) */}
                                {submission.url && submission.adminDecision !== 'CHANGES_REQUESTED' ? (
                                    <div className="flex-1 relative bg-zinc-100 aspect-video rounded-xl overflow-hidden border border-zinc-200">
                                        <video
                                            src={getVideoUrl(submission.url)}
                                            controls
                                            className="w-full h-full object-contain"
                                        />
                                    </div>
                                ) : (
                                    <div className="flex-1 aspect-video rounded-xl border-2 border-dashed border-zinc-200 bg-zinc-50 flex items-center justify-center text-zinc-400 text-sm p-4 overflow-hidden relative">
                                        {role === ROLE.ADMIN && submission.adminDecision === 'CHANGES_REQUESTED'
                                            ? "Changes Requested (Hidden from view)"
                                            : (role === ROLE.FREELANCER && submission.adminDecision === 'CHANGES_REQUESTED' ? (
                                                <div className="text-left text-xs text-red-600 bg-red-50 p-3 rounded w-full h-full overflow-y-auto">
                                                    <p className="font-bold mb-2">Requirements Check:</p>
                                                    <ul className="list-disc pl-4 space-y-1">
                                                        <li>Straight to the point: the clip should immediately show the action/idea we’re illustrating (no long intro, no slow buildup).</li>
                                                        <li>4:5 Aspect Ratio</li>
                                                        <li>Has no text on the video</li>
                                                        <li>Has no watermark on the video</li>
                                                    </ul>
                                                </div>
                                            ) : "File Removed / Deleted")}
                                    </div>
                                )}

                                <div className="flex-1 flex flex-col justify-between">
                                    <div>
                                        <p className="text-sm font-medium text-gray-700 mb-1">
                                            {submission.fileName}
                                        </p>
                                        {submissionsToShow.length === 1 && (
                                            <p className="text-xs text-gray-500">
                                                Uploaded: {submission.createdAt}
                                            </p>
                                        )}
                                        {submission.freelancerNote && (
                                            <div className="mt-2 bg-blue-50 p-2 rounded text-sm text-blue-800">
                                                <strong>Freelancer Note:</strong> {submission.freelancerNote}
                                            </div>
                                        )}
                                    </div>

                                    {/* Admin actions for each submission */}
                                    {role === ROLE.ADMIN && (
                                        <div className="flex flex-wrap gap-2 mt-3">
                                            {submission.adminDecision === 'PENDING' && (
                                                <>
                                                    <Button
                                                        className="bg-green-600 hover:bg-green-700 text-white text-sm py-1 px-3"
                                                        onClick={() => onApprove(cr.id, submission.id)}
                                                    >
                                                        Approve
                                                    </Button>
                                                    <Button
                                                        className="bg-orange-500 hover:bg-orange-600 text-white text-sm py-1 px-3"
                                                        onClick={() => onRequestChanges(cr.id, submission.id)}
                                                    >
                                                        Request changes
                                                    </Button>
                                                </>
                                            )}
                                            <button
                                                onClick={() => {
                                                    onDelete(submission.id);
                                                }}
                                                className="text-sm text-red-600 hover:text-red-700 border border-red-200 hover:bg-red-50 rounded px-3 py-1 transition"
                                            >
                                                Delete Submission
                                            </button>
                                        </div>
                                    )}

                                    {/* Show admin decision for this specific submission */}
                                    {submission.adminDecision === 'CHANGES_REQUESTED' && submission.adminComment && (
                                        <div className="mt-3 bg-red-50 text-red-700 p-2 rounded text-sm">
                                            <strong>Feedback:</strong> {submission.adminComment}
                                        </div>
                                    )}
                                    {submission.adminDecision === 'APPROVED' && (
                                        <div className="mt-3 bg-green-50 text-green-700 p-2 rounded text-sm font-medium">
                                            <strong>Approved!</strong>
                                        </div>
                                    )}

                                    {/* Freelancer re-upload if changes requested */}
                                    {role === ROLE.FREELANCER && submission.adminDecision === 'CHANGES_REQUESTED' && (
                                        <div className="mt-3 text-right">
                                            <Button onClick={() => onUpload(cr.id)}>Upload New Version</Button>
                                        </div>
                                    )}

                                    {/* Freelancer delete option */}
                                    {role === ROLE.FREELANCER && status !== STATUS.APPROVED && (
                                        <div className="mt-3 text-right">
                                            <button
                                                onClick={() => onDelete(submission.id)}
                                                className="text-sm text-red-600 hover:underline cursor-pointer"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="mt-4 border-2 border-dashed border-gray-200 rounded-lg p-8 flex flex-col items-center justify-center text-gray-400 bg-gray-50/50">
                    {/* If we are here as a freelancer, it means Status is NOT Approved (handled above), and no submission */}
                    {role === ROLE.FREELANCER ? (
                        <Button onClick={() => onUpload(cr.id)}>+ Upload Clip</Button>
                    ) : (
                        <span>Waiting for submission...</span>
                    )}
                </div>
            )}
        </div>
    );
}
