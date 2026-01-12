import React, { useState, useEffect, useRef } from "react";
import { Button } from "./ui/Button";
import * as api from "../lib/api";

export function Header({ role, user, onLogout, onLoginClick }) {
    const [notifications, setNotifications] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);
    const dropdownRef = useRef(null);

    // Fetch notifications periodically if logged in
    useEffect(() => {
        if (!role) return;

        const fetchNotifs = async () => {
            try {
                // userId is needed for Freelancer notifications
                // We can pass user object to Header
                const data = await api.getNotifications(role, user?.id);
                setNotifications(data);
            } catch (e) { console.error(e); }
        };

        fetchNotifs();
        const interval = setInterval(fetchNotifs, 10000); // Poll every 10s
        return () => clearInterval(interval);
    }, [role, user]);

    // Click outside to close
    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <header className="sticky top-0 z-40 border-b border-zinc-200 bg-zinc-100/90 backdrop-blur-md shadow-sm">
            <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold shadow-lg">
                        VC
                    </div>
                    <div>
                        <div className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-900 to-purple-900 text-lg leading-tight">
                            Video Clip Approval System
                        </div>
                        {role && (
                            <div className="text-xs font-medium text-indigo-600/80">
                                Logged in as: {user?.email || role}
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {role && (
                        <div className="relative" ref={dropdownRef}>
                            <button
                                onClick={() => setShowDropdown(!showDropdown)}
                                className="relative p-2 rounded-full hover:bg-zinc-200/50 transition text-zinc-600"
                            >
                                {/* Bell Icon */}
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
                                {notifications.length > 0 && (
                                    <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-red-500 border border-white"></span>
                                )}
                            </button>

                            {showDropdown && (
                                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white border border-zinc-200 shadow-xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                                    <div className="px-4 py-3 border-b border-zinc-100 bg-zinc-50/50">
                                        <div className="font-semibold text-sm text-zinc-900">Notifications</div>
                                    </div>
                                    <div className="max-h-[300px] overflow-y-auto">
                                        {notifications.length === 0 ? (
                                            <div className="p-4 text-center text-xs text-zinc-500">No new notifications</div>
                                        ) : (
                                            notifications.map((n) => (
                                                <div key={n.id} className="p-3 border-b border-zinc-50 hover:bg-zinc-50 transition text-left">
                                                    <div className="text-xs font-medium text-zinc-900 mb-0.5">
                                                        {n.type === 'NEW_SUBMISSION' && `New Clip from ${n.freelancer}`}
                                                        {n.type === 'CHANGES_REQUESTED' && `Changes Requested`}
                                                        {n.type === 'APPROVED' && `Clip Approved!`}
                                                    </div>
                                                    <div className="text-xs text-zinc-600 line-clamp-2 mb-1">
                                                        {n.type === 'CHANGES_REQUESTED' ? `Note: "${n.notes}"` : `On "${n.sentence}"`}
                                                    </div>
                                                    <div className="text-[10px] text-zinc-400">{n.time}</div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {role ? (
                        <Button variant="gradient-secondary" onClick={onLogout} size="sm">
                            Sign Out
                        </Button>
                    ) : (
                        onLoginClick && (
                            <Button variant="gradient-secondary" onClick={onLoginClick} size="sm">
                                Admin Login
                            </Button>
                        )
                    )}
                </div>
            </div>
        </header>
    );
}
