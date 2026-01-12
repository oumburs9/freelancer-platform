import React from "react";
import { cn } from "../lib/utils";
import { Badge } from "./ui/Badge";
import { ProgressBar } from "./ui/ProgressBar";
import { calcProjectProgress } from "../lib/helpers";

export function ProjectCard({ project, isActive, onClick }) {
    const { total, approved, pct } = calcProjectProgress(project);
    return (
        <button
            onClick={onClick}
            className={cn(
                "w-full text-left rounded-2xl border p-4 transition",
                isActive ? "border-zinc-900 bg-zinc-50" : "border-zinc-200 hover:bg-zinc-50"
            )}
        >
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className="font-semibold text-zinc-900">{project.name}</div>
                    <div className="mt-1 text-xs text-zinc-600">
                        {project.activeFreelancers ? (
                            <span>Freelancers: <span className="font-medium text-indigo-600">{project.activeFreelancers}</span></span>
                        ) : (
                            <span>Freelancer: <span className="font-medium">{project.freelancerName}</span></span>
                        )}
                        {" "}• Due:{" "}
                        <span className="font-medium">{project.dueDate}</span>
                    </div>
                </div>
                <Badge tone={pct === 100 ? "green" : "neutral"}>{pct === 100 ? "Complete" : "Open"}</Badge>
            </div>
            <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-zinc-600 mb-2">
                    <span>
                        {approved}/{total} approved
                    </span>
                    <span>{pct}%</span>
                </div>
                <ProgressBar value={pct} />
            </div>
        </button>
    );
}
