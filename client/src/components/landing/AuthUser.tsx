"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, LogOut } from "lucide-react";
import { authClient, useSession } from "../../app/lib/auth-client";

const ROLE_LABELS: Record<string, string> = {
    donor: "Donor",
    volunteer: "Volunteer",
    admin: "Admin",
};

/**
 * Navbar account area (adapted from mentorlagbe-client's AuthUser):
 * signed out → nothing (the navbar keeps its own Login / Join links);
 * signed in → avatar + name button opening a small account menu.
 */
export function AuthUser() {
    const router = useRouter();
    const { data: session } = useSession();
    const user = session?.user;
    const [menuOpen, setMenuOpen] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);

    // Close the menu on outside click or Escape.
    useEffect(() => {
        if (!menuOpen) return;
        function onMouseDown(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setMenuOpen(false);
            }
        }
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setMenuOpen(false);
        }
        document.addEventListener("mousedown", onMouseDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("mousedown", onMouseDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [menuOpen]);

    async function handleSignOut() {
        setSigningOut(true);
        try {
            const { error } = await authClient.signOut();
            if (error) {
                toast.error(error.message || "Sign out failed. Please try again.");
                return;
            }
            toast.success("Signed out successfully.");
            setMenuOpen(false);
            router.replace("/login");
            router.refresh();
        } finally {
            setSigningOut(false);
        }
    }

    if (!user) return null;

    const initial = (user.name ?? "U").charAt(0).toUpperCase();

    return (
        <div ref={wrapperRef} className="relative">
            <button
                type="button"
                aria-label="Account menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-2 rounded text-on-surface hover:bg-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
                <span className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm flex items-center justify-center shrink-0">
                    {initial}
                </span>
                <span className="hidden lg:block max-w-[140px] truncate font-label text-label-lg">
                    {user.name}
                </span>
                <ChevronDown className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
            </button>

            {menuOpen && (
                <div
                    role="menu"
                    aria-label="Account"
                    className="absolute right-0 top-full mt-2 w-64 rounded-lg border border-outline-variant bg-surface-container-lowest p-2 shadow-[0_8px_24px_rgba(11,28,48,0.08)] z-40"
                >
                    <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                        <div className="min-w-0">
                            <p className="truncate font-label text-label-lg text-on-surface">
                                {user.name}
                            </p>
                            <p className="truncate font-body text-body-md text-on-surface-variant">
                                {user.email}
                            </p>
                        </div>
                        <span className="shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                            {ROLE_LABELS[user.role] ?? user.role}
                        </span>
                    </div>

                    <div className="border-t border-outline-variant my-1" />

                    <button
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={handleSignOut}
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded text-on-surface hover:bg-surface-container-low font-label text-label-lg text-left transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        {signingOut ? "Signing out…" : "Sign out"}
                    </button>
                </div>
            )}
        </div>
    );
}
