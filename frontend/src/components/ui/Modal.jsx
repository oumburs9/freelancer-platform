import React from "react";

export function Modal({ open, title, children, onClose }) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl border border-zinc-200">
                <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100">
                    <div className="text-base font-semibold text-zinc-900">{title}</div>
                    <button
                        onClick={onClose}
                        className="rounded-lg p-2 hover:bg-zinc-100 text-zinc-700"
                        aria-label="Close"
                    >
                        ✕
                    </button>
                </div>
                <div className="px-5 py-4">{children}</div>
            </div>
        </div>
    );
}
