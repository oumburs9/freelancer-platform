import React from "react";
import { cn } from "../../lib/utils";

export function Badge({ tone = "neutral", children }) {
    const toneMap = {
        neutral: "bg-zinc-100 text-zinc-700 border-zinc-200",
        blue: "bg-blue-50 text-blue-700 border-blue-200",
        green: "bg-green-50 text-green-700 border-green-200",
        orange: "bg-orange-50 text-orange-800 border-orange-200",
        red: "bg-red-50 text-red-700 border-red-200",
    };
    return (
        <span
            className={cn(
                "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                toneMap[tone] || toneMap.neutral
            )}
        >
            {children}
        </span>
    );
}
