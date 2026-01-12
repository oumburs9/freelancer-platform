import React from "react";

export function Footer() {
    return (
        <footer className="border-t border-zinc-200 bg-zinc-100 py-6 mt-auto">
            <div className="mx-auto max-w-7xl px-4 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-zinc-500">
                <div>&copy; {new Date().getFullYear()} Video Clip Approval System. All rights reserved.</div>
                <div className="flex items-center gap-4">
                    <a href="#" className="hover:text-indigo-600 transition">Privacy Policy</a>
                    <a href="#" className="hover:text-indigo-600 transition">Terms of Service</a>
                    <a href="#" className="hover:text-indigo-600 transition">Help Center</a>
                </div>
            </div>
        </footer>
    );
}
