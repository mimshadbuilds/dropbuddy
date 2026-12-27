"use client";

import { type ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
    ArrowRight,
    Bell,
    ChevronRight,
    Droplets,
    Home,
    LayoutGrid,
    LogOut,
    PanelLeft,
    PlusCircle,
    User,
    Wallet,
    X,
} from "lucide-react";

const WORKSPACE_LINKS = [
    { label: "Overview", href: "/dashboard", icon: LayoutGrid },
    { label: "My Requests", href: "/dashboard/my-donation-requests", icon: Droplets },
    { label: "Create Requests", href: "/dashboard/create-donation-request", icon: PlusCircle },
    { label: "Funding", href: "/dashboard/funding", icon: Wallet },
];

const QUICK_LINKS = [
    { label: "Homepage", href: "/", icon: Home },
    { label: "Update Profile", href: "/dashboard/profile", icon: User },
];

type DashboardShellProps = {
    current: string;
    children: ReactNode;
};

export function DashboardShell({ current, children }: DashboardShellProps) {
    const [drawerOpen, setDrawerOpen] = useState(false);

    // The shared shell reference closes the drawer with Escape.
    useEffect(() => {
        if (!drawerOpen) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setDrawerOpen(false);
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [drawerOpen]);

    function navGroups(mobile: boolean) {
        const closeDrawer = () => setDrawerOpen(false);
        const itemBase = `w-full ${mobile ? "min-h-[44px]" : "min-h-[40px]"} px-3 py-2 rounded-sm flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change`;
        return (
            <div className="flex flex-col gap-6">
                <div className="flex flex-col gap-1">
                    <p className="px-3 pb-1 font-label text-label-sm text-on-surface-variant">Workspace</p>
                    <ul className="flex flex-col gap-1">
                        {WORKSPACE_LINKS.map(({ label, href, icon: Icon }) => {
                            const active = label === current;
                            return (
                                <li key={label}>
                                    <Link
                                        href={href}
                                        onClick={mobile ? closeDrawer : undefined}
                                        aria-current={active ? "page" : undefined}
                                        className={`${itemBase} ${
                                            active
                                                ? "font-label text-label-lg bg-primary-tint text-primary"
                                                : "font-body text-body-md text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                                        }`}
                                    >
                                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        <span>{label}</span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <div className="flex flex-col gap-1">
                    <p className="px-3 pb-1 font-label text-label-sm text-on-surface-variant">Quick Links</p>
                    <ul className="flex flex-col gap-1">
                        {QUICK_LINKS.map(({ label, href, icon: Icon }) => (
                            <li key={label}>
                                <Link
                                    href={href}
                                    onClick={mobile ? closeDrawer : undefined}
                                    className={`${itemBase} font-body text-body-md text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    <span>{label}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        );
    }

    function supportCard() {
        return (
            <div className="p-4 rounded-md bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                <p className="font-title text-title-md text-on-surface">Need a hand?</p>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                    Our team is here to help you make a difference.
                </p>
                <Link
                    href="/#contact"
                    className="pt-1 font-label text-label-lg text-primary hover:underline inline-flex items-center gap-1.5 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                >
                    <span>Ask our assistant</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
            </div>
        );
    }

    function userCard() {
        return (
            <div className="p-2.5 rounded-md bg-surface-container-low border border-outline-variant flex items-center gap-3">
                <div className="relative shrink-0">
                    <div className="w-9 h-9 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-title text-label-lg">NR</div>
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-success border-2 border-surface-container-lowest" title="Active donor" />
                </div>
                <div className="min-w-0 flex-1">
                    <p className="font-title text-body-md text-on-surface truncate">Nadia Rahman</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-label text-label-sm text-primary">Donor</span>
                        <span className="text-outline" aria-hidden="true">•</span>
                        <span className="font-mono text-mono-md text-on-surface-variant">O+</span>
                    </div>
                </div>
            </div>
        );
    }

    function signOutLink(mobile: boolean) {
        return (
            <Link
                href="/login"
                className={`w-full ${mobile ? "min-h-[44px]" : "min-h-[40px]"} px-3 py-2 rounded-sm flex items-center gap-3 font-label text-label-lg text-error hover:bg-error-container hover:text-on-error-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
            >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sign Out</span>
            </Link>
        );
    }

    return (
        <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
            {/* Desktop Persistent Sidebar */}
            <aside
                aria-label="Dashboard sidebar"
                className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-surface-container-lowest border-r border-outline-variant"
            >
                <div className="px-5 pt-5 pb-4 flex items-center gap-3 shrink-0">
                    <Link href="/" className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm">
                        <Image
                            src="/logo.svg"
                            alt="dropbuddy logo"
                            width={32}
                            height={32}
                            className="w-8 h-8 rounded-sm shrink-0"
                        />
                        <span className="flex flex-col">
                            <span className="font-display text-title-lg leading-none tracking-tight">
                                <span className="text-on-surface">drop</span>
                                <span className="text-on-surface-variant">buddy</span>
                            </span>
                            <span className="font-body text-label-sm text-on-surface-variant mt-0.5">Donor Suite</span>
                        </span>
                    </Link>
                </div>

                <div className="px-3 pb-3 border-b border-outline-variant shrink-0">{userCard()}</div>

                <nav aria-label="Dashboard navigation" className="flex-1 px-3 py-4 flex flex-col gap-6 overflow-y-auto">
                    {navGroups(false)}
                </nav>

                <div className="px-3 pb-3 shrink-0">{supportCard()}</div>

                <div className="p-3 border-t border-outline-variant shrink-0">{signOutLink(false)}</div>
            </aside>

            {/* Mobile & Tablet Slide-Over Drawer */}
            {drawerOpen && (
                <div className="lg:hidden fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Dashboard navigation drawer">
                    <div
                        className="fixed inset-0 bg-scrim/40 transition-opacity duration-surface-enter ease-surface-enter"
                        onClick={() => setDrawerOpen(false)}
                    />
                    <aside
                        id="mobile-drawer"
                        className="relative z-10 w-72 max-w-[85vw] h-full max-h-screen overflow-y-auto bg-surface-container-lowest border-r border-outline-variant flex flex-col"
                    >
                        <div className="px-5 pt-5 pb-4 flex items-center justify-between border-b border-outline-variant shrink-0">
                            <span className="flex items-center gap-2.5">
                                <Image
                                    src="/logo.svg"
                                    alt="dropbuddy logo"
                                    width={32}
                                    height={32}
                                    className="w-8 h-8 rounded-sm shrink-0"
                                />
                                <span className="flex flex-col">
                                    <span className="font-display text-title-lg leading-none tracking-tight">
                                        <span className="text-on-surface">drop</span>
                                        <span className="text-on-surface-variant">buddy</span>
                                    </span>
                                    <span className="font-body text-label-sm text-on-surface-variant mt-0.5">Donor Suite</span>
                                </span>
                            </span>
                            <button
                                type="button"
                                aria-label="Close navigation drawer"
                                onClick={() => setDrawerOpen(false)}
                                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <X className="w-5 h-5" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="p-3 border-b border-outline-variant shrink-0">{userCard()}</div>

                        <nav aria-label="Mobile dashboard navigation" className="flex-1 px-3 py-4 flex flex-col gap-6 overflow-y-auto">
                            {navGroups(true)}
                        </nav>

                        <div className="px-3 pb-3 shrink-0">{supportCard()}</div>

                        <div className="p-3 border-t border-outline-variant shrink-0">{signOutLink(true)}</div>
                    </aside>
                </div>
            )}

            {/* Main Content Column */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Slim Workspace Top Bar */}
                <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-surface-container-lowest border-b border-outline-variant flex items-center justify-between gap-4 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            aria-label="Open dashboard menu"
                            aria-expanded={drawerOpen}
                            aria-controls="mobile-drawer"
                            onClick={() => setDrawerOpen(true)}
                            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <PanelLeft className="w-5 h-5" aria-hidden="true" />
                        </button>

                        <span className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant" aria-hidden="true">
                            <PanelLeft className="w-4 h-4" />
                        </span>

                        <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0">
                            <span className="hidden sm:inline font-body text-body-md text-on-surface-variant">Workspace</span>
                            <ChevronRight className="hidden sm:inline-block w-3.5 h-3.5 text-outline shrink-0" aria-hidden="true" />
                            <span className="font-title text-body-md text-on-surface truncate">{current}</span>
                        </nav>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        <button
                            type="button"
                            aria-label="Notifications"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <Bell className="w-4 h-4" aria-hidden="true" />
                        </button>

                        <span className="px-2.5 py-1 rounded-full bg-primary-tint text-primary font-label text-label-sm uppercase tracking-wide">Donor</span>

                        <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-title text-label-sm shrink-0" title="Nadia Rahman (O+)">NR</div>
                    </div>
                </header>

                {/* Main Content Area */}
                <main className="flex-1 min-w-0 p-4 sm:p-8 flex flex-col gap-6 max-w-6xl w-full mx-auto">{children}</main>
            </div>
        </div>
    );
}
