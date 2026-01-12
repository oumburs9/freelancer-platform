import React from "react";
import { cn } from "../../lib/utils";

export function Button({ variant = "primary", className, ...props }) {
    const styles =
        variant === "primary"
            ? "bg-zinc-900 text-white hover:bg-zinc-800"
            : variant === "secondary"
                ? "bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-900"
                : variant === "danger"
                    ? "bg-red-600 text-white hover:bg-red-500"
                    : variant === "success"
                        ? "bg-green-600 text-white hover:bg-green-500"
                        : variant === "warning"
                            ? "bg-orange-600 text-white hover:bg-orange-500"
                            : variant === "gradient-primary"
                                ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-md border-transparent"
                                : variant === "gradient-secondary"
                                    ? "bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50 shadow-sm"
                                    : "bg-zinc-900 text-white hover:bg-zinc-800";

    return (
        <button
            className={cn(
                "inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed",
                styles,
                className
            )}
            {...props}
        />
    );
}
