import React from "react";

export function ProgressBar({ value = 0 }) {
    return (
        <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden border border-zinc-200">
            <div className="h-full bg-zinc-900" style={{ width: `${value}%` }} />
        </div>
    );
}
