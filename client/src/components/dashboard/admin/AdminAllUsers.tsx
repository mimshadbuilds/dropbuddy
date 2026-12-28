"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    ArrowLeft,
    Ban,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    MapPin,
    MoreVertical,
    Shield,
    UserCheck,
    Users,
    X,
} from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type UserRole = "donor" | "volunteer" | "admin";
type UserStatus = "active" | "blocked";
type UserAction = "promote-volunteer" | "promote-admin" | "block" | "unblock";

type PlatformUser = {
    id: string;
    initials: string;
    name: string;
    email: string;
    bloodGroup: string;
    district: string;
    upazila: string;
    role: UserRole;
    status: UserStatus;
};

const INITIAL_USERS: PlatformUser[] = [
    { id: "usr-1", initials: "NR", name: "Nadia Rahman", email: "nadia.rahman@dropbuddy.org", bloodGroup: "O+", district: "Dhaka", upazila: "Dhanmondi", role: "donor", status: "active" },
    { id: "usr-2", initials: "RI", name: "Rafiqul Islam", email: "rafiqul.islam@dropbuddy.org", bloodGroup: "AB+", district: "Dhaka", upazila: "Bashundhara", role: "volunteer", status: "active" },
    { id: "usr-3", initials: "FK", name: "Dr. Farhana Kabir", email: "farhana.kabir@dropbuddy.org", bloodGroup: "A+", district: "Chattogram", upazila: "Panchlaish", role: "donor", status: "active" },
    { id: "usr-4", initials: "MH", name: "Mahmudul Haque", email: "mahmudul.h@dropbuddy.org", bloodGroup: "B-", district: "Barishal", upazila: "Kotwali", role: "donor", status: "blocked" },
    { id: "usr-5", initials: "IC", name: "Imran Chowdhury", email: "imran.c@dropbuddy.org", bloodGroup: "B+", district: "Sylhet", upazila: "Zindabazar", role: "volunteer", status: "active" },
    { id: "usr-6", initials: "SA", name: "Sadia Afrin", email: "sadia.afrin@dropbuddy.org", bloodGroup: "A-", district: "Khulna", upazila: "Sonadanga", role: "donor", status: "active" },
    { id: "usr-7", initials: "TA", name: "Tariq Ahmed", email: "tariq.ahmed@dropbuddy.org", bloodGroup: "AB+", district: "Dhaka", upazila: "Banani", role: "admin", status: "active" },
    { id: "usr-8", initials: "KI", name: "Kamrul Islam", email: "kamrul.islam@dropbuddy.org", bloodGroup: "O-", district: "Rajshahi", upazila: "Boalia", role: "donor", status: "blocked" },
    { id: "usr-9", initials: "NJ", name: "Nusrat Jahan", email: "nusrat.j@dropbuddy.org", bloodGroup: "O+", district: "Dhaka", upazila: "Uttara", role: "donor", status: "active" },
];

const FILTERS = [
    { key: "all", label: "All Users" },
    { key: "active", label: "Active" },
    { key: "blocked", label: "Blocked" },
];

const PAGE_SIZE = 6;
const CURRENT_ADMIN_ID = "usr-7";

function roleBadge(role: UserRole) {
    if (role === "admin") {
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-tint text-primary font-label text-label-sm whitespace-nowrap">Admin</span>;
    }
    if (role === "volunteer") {
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container font-label text-label-sm whitespace-nowrap">Volunteer</span>;
    }
    return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant font-label text-label-sm whitespace-nowrap">Donor</span>;
}

function statusBadge(status: UserStatus) {
    if (status === "active") {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                Active
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-label text-label-sm whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-error" aria-hidden="true" />
            Blocked
        </span>
    );
}

export function AdminAllUsers() {
    const [users, setUsers] = useState<PlatformUser[]>(INITIAL_USERS);
    const [activeFilter, setActiveFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [pendingAction, setPendingAction] = useState<{ action: UserAction; id: string } | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);

    const filtered = activeFilter === "all" ? users : users.filter((user) => user.status === activeFilter);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const page = Math.min(currentPage, totalPages);
    const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const target = pendingAction ? users.find((user) => user.id === pendingAction.id) ?? null : null;

    function chooseFilter(key: string) {
        setActiveFilter(key);
        setCurrentPage(1);
    }

    function countFor(key: string) {
        if (key === "all") return users.length;
        return users.filter((user) => user.status === key).length;
    }

    function confirmAction() {
        if (!pendingAction || !target) return;
        const { action } = pendingAction;
        const message =
            action === "block"
                ? `${target.name} has been blocked.`
                : action === "unblock"
                  ? `${target.name} has been unblocked.`
                  : action === "promote-volunteer"
                    ? `${target.name} has been promoted to Volunteer.`
                    : `${target.name} has been promoted to Admin.`;
        setUsers((list) =>
            list.map((user): PlatformUser => {
                if (user.id !== target.id) return user;
                if (action === "block") return { ...user, status: "blocked" };
                if (action === "unblock") return { ...user, status: "active" };
                if (action === "promote-volunteer") return { ...user, role: "volunteer" };
                return { ...user, role: "admin" };
            }),
        );
        setFeedback(message);
        toast.success(message);
        setPendingAction(null);
    }

    // The reference closes the confirmation dialog with Escape (same as the volunteer page).
    useEffect(() => {
        if (!pendingAction) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setPendingAction(null);
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [pendingAction]);

    const summary =
        filtered.length === 0
            ? "Showing 0 users"
            : `Showing ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + visible.length} of ${filtered.length} user${filtered.length === 1 ? "" : "s"}`;

    function actionsFor(user: PlatformUser) {
        if (user.id === CURRENT_ADMIN_ID) {
            return <span className="px-2.5 py-1 font-body text-label-sm text-on-surface-variant whitespace-nowrap">Current Admin</span>;
        }

        return (
            <DropdownMenu>
                <DropdownMenuTrigger
                    aria-label={`Actions for ${user.name}`}
                    className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <MoreVertical className="size-4" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
                    {user.role === "donor" && (
                        <DropdownMenuItem
                            onClick={() => setPendingAction({ action: "promote-volunteer", id: user.id })}
                            className="cursor-pointer gap-2"
                        >
                            <UserCheck className="size-3.5" aria-hidden="true" />
                            <span>Make Volunteer</span>
                        </DropdownMenuItem>
                    )}
                    {user.role !== "admin" && (
                        <DropdownMenuItem
                            onClick={() => setPendingAction({ action: "promote-admin", id: user.id })}
                            className="cursor-pointer gap-2"
                        >
                            <Shield className="size-3.5" aria-hidden="true" />
                            <span>Make Admin</span>
                        </DropdownMenuItem>
                    )}
                    {user.status === "active" ? (
                        <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setPendingAction({ action: "block", id: user.id })}
                            className="cursor-pointer gap-2"
                        >
                            <Ban className="size-3.5" aria-hidden="true" />
                            <span>Block</span>
                        </DropdownMenuItem>
                    ) : (
                        <DropdownMenuItem
                            onClick={() => setPendingAction({ action: "unblock", id: user.id })}
                            className="cursor-pointer gap-2"
                        >
                            <CheckCircle2 className="size-3.5" aria-hidden="true" />
                            <span>Unblock</span>
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        );
    }

    // Confirmation copy for each action, straight from the reference.
    function modalFor(action: UserAction, user: PlatformUser) {
        if (action === "block") {
            return {
                icon: <Ban className="w-5 h-5" aria-hidden="true" />,
                iconWrap: "bg-error-container text-on-error-container",
                title: `Block ${user.name}?`,
                desc: `${user.name} will be prevented from signing in or submitting blood donation requests until unblocked.`,
                button: "bg-error hover:bg-error/90 text-on-error",
                label: "Block User",
            };
        }
        if (action === "unblock") {
            return {
                icon: <CheckCircle2 className="w-5 h-5" aria-hidden="true" />,
                iconWrap: "bg-secondary-container text-on-secondary-container",
                title: `Unblock ${user.name}?`,
                desc: `Restores full DropBuddy access for ${user.name} immediately.`,
                button: "bg-secondary hover:bg-secondary/90 text-on-secondary",
                label: "Unblock User",
            };
        }
        if (action === "promote-volunteer") {
            return {
                icon: <UserCheck className="w-5 h-5" aria-hidden="true" />,
                iconWrap: "bg-tertiary-container text-on-tertiary-container",
                title: `Promote ${user.name} to Volunteer?`,
                desc: "Volunteers can view all blood donation requests and update request statuses across the platform.",
                button: "bg-tertiary hover:bg-tertiary-container text-on-tertiary",
                label: "Make Volunteer",
            };
        }
        return {
            icon: <Shield className="w-5 h-5" aria-hidden="true" />,
            iconWrap: "bg-primary-tint text-primary",
            title: `Promote ${user.name} to Admin?`,
            desc: "Admins have full access to user management, all blood donation requests, and platform funding.",
            button: "bg-primary hover:bg-primary-container text-on-primary",
            label: "Make Admin",
        };
    }

    const modal = target && pendingAction ? modalFor(pendingAction.action, target) : null;

    return (
        <>
            {/* Page Heading */}
            <section aria-label="Page heading" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">All Users</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Manage user accounts, review donor profiles, update roles, and control platform access.
                    </p>
                </div>

                <Link
                    href="/dashboard/admin"
                    className="min-h-[44px] px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Back to Overview</span>
                </Link>
            </section>

            {/* Action Feedback Banner */}
            {feedback && (
                <div role="status" aria-live="polite" className="rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                            <Check className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <p className="font-body text-body-md text-on-surface text-pretty">{feedback}</p>
                    </div>
                    <button
                        type="button"
                        aria-label="Dismiss notification"
                        onClick={() => setFeedback(null)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors duration-state-change ease-state-change"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>
            )}

            {/* Status Filter Bar */}
            <section aria-label="Filter users by account status" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div role="tablist" aria-label="Account status filter" className="flex flex-wrap items-center gap-2">
                    {FILTERS.map((filter) => {
                        const isActive = activeFilter === filter.key;
                        return (
                            <button
                                key={filter.key}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => chooseFilter(filter.key)}
                                className={`min-h-[38px] px-3.5 py-1.5 rounded-full border font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change ${
                                    isActive
                                        ? "bg-primary text-on-primary border-primary"
                                        : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:bg-surface-container-low hover:text-on-surface"
                                }`}
                            >
                                <span>{filter.label}</span>
                                <span className={`px-1.5 py-0.5 rounded-full text-label-sm tabular-nums ${isActive ? "bg-on-primary/20 text-on-primary" : "bg-surface-container-low text-on-surface-variant"}`}>
                                    {countFor(filter.key)}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <p className="font-body text-body-md text-on-surface-variant tabular-nums shrink-0">{summary}</p>
            </section>

            {/* Users Table (Desktop xl and up) & Stacked Cards (Mobile / Tablet below xl) */}
            <section aria-label="Registered users directory" className="flex flex-col gap-4 min-w-0">
                {filtered.length === 0 ? (
                    /* No-Results State */
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-8 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                            <Users className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1">
                            <h2 className="font-title text-title-md text-on-surface">No matching users</h2>
                            <p className="font-body text-body-md text-on-surface-variant max-w-sm text-pretty">
                                No user accounts match the selected status filter.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => chooseFilter("all")}
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
                        >
                            Show All Users
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-col gap-4 min-w-0">
                            {/* Desktop Table */}
                            <div className="hidden xl:block bg-surface-container-lowest border border-outline-variant rounded-lg overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-surface-container-low border-b border-outline-variant">
                                            <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">User</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Blood &amp; Location</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Role</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Status</th>
                                            <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant">
                                        {visible.map((user) => (
                                            <tr key={user.id} className="hover:bg-surface-container-low/50 transition-colors duration-state-change ease-state-change">
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div
                                                            className={`w-9 h-9 rounded-full flex items-center justify-center font-title text-label-sm shrink-0 ${
                                                                user.status === "blocked" ? "bg-error-container text-on-error-container" : "bg-primary-tint text-primary"
                                                            }`}
                                                        >
                                                            {user.initials}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="font-title text-body-md text-on-surface truncate">{user.name}</p>
                                                            <p className="font-body text-label-sm text-on-surface-variant truncate">{user.email}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <span className="px-2 py-0.5 rounded bg-primary-tint text-primary font-mono text-mono-md shrink-0">{user.bloodGroup}</span>
                                                        <span className="font-body text-body-md text-on-surface-variant truncate">
                                                            {user.district}, {user.upazila}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4">{roleBadge(user.role)}</td>
                                                <td className="px-4 py-4">{statusBadge(user.status)}</td>
                                                <td className="px-5 py-4">
                                                    <div className="flex flex-wrap items-center justify-end gap-1.5">{actionsFor(user)}</div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile & Tablet Stacked Cards (below xl) */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:hidden">
                                {visible.map((user) => (
                                    <article key={user.id} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div
                                                    className={`w-10 h-10 rounded-full flex items-center justify-center font-title text-label-lg shrink-0 ${
                                                        user.status === "blocked" ? "bg-error-container text-on-error-container" : "bg-primary-tint text-primary"
                                                    }`}
                                                >
                                                    {user.initials}
                                                </div>
                                                <div className="min-w-0">
                                                    <h2 className="font-title text-title-md text-on-surface truncate">{user.name}</h2>
                                                    <p className="font-body text-label-sm text-on-surface-variant truncate">{user.email}</p>
                                                </div>
                                            </div>
                                            <span className="px-2.5 py-1 rounded bg-primary-tint text-primary font-mono text-mono-md shrink-0">{user.bloodGroup}</span>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-2 text-body-md">
                                            <div className="flex items-center gap-1.5 text-on-surface-variant">
                                                <MapPin className="w-3.5 h-3.5 shrink-0 text-outline" aria-hidden="true" />
                                                <span className="font-body text-label-sm">
                                                    {user.district}, {user.upazila}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                {roleBadge(user.role)}
                                                {statusBadge(user.status)}
                                            </div>
                                        </div>

                                        <div className="pt-3 border-t border-outline-variant flex flex-wrap items-center gap-2">{actionsFor(user)}</div>
                                    </article>
                                ))}
                            </div>
                        </div>

                        {/* Pagination Bar */}
                        <nav aria-label="Pagination" className="bg-surface-container-lowest border border-outline-variant rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="font-body text-body-md text-on-surface-variant tabular-nums">Page {page} of {totalPages}</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={page <= 1}
                                    onClick={() => setCurrentPage(page - 1)}
                                    className={`min-h-[38px] px-3 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm inline-flex items-center gap-1 ${
                                        page <= 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-surface-container-low"
                                    }`}
                                >
                                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                                    <span>Prev</span>
                                </button>
                                {Array.from({ length: totalPages }, (_, index) => index + 1).map((value) => {
                                    const isCurrent = value === page;
                                    return (
                                        <button
                                            key={value}
                                            type="button"
                                            aria-current={isCurrent ? "page" : undefined}
                                            onClick={() => setCurrentPage(value)}
                                            className={`min-h-[38px] min-w-[38px] px-3 py-1.5 rounded border font-label text-label-sm tabular-nums ${
                                                isCurrent
                                                    ? "bg-primary text-on-primary border-primary"
                                                    : "bg-surface-container-lowest text-on-surface border-outline-variant hover:bg-surface-container-low"
                                            }`}
                                        >
                                            {value}
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    disabled={page >= totalPages}
                                    onClick={() => setCurrentPage(page + 1)}
                                    className={`min-h-[38px] px-3 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm inline-flex items-center gap-1 ${
                                        page >= totalPages ? "opacity-40 cursor-not-allowed" : "hover:bg-surface-container-low"
                                    }`}
                                >
                                    <span>Next</span>
                                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                                </button>
                            </div>
                        </nav>
                    </>
                )}
            </section>

            {/* Confirmation Modal (Block / Unblock / Promote) */}
            {target && modal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => setPendingAction(null)} />
                    <div className="relative z-10 w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
                        <div className="flex items-start gap-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${modal.iconWrap}`}>
                                {modal.icon}
                            </div>
                            <div className="flex flex-col gap-1 min-w-0">
                                <h3 id="confirm-modal-title" className="font-title text-title-lg text-on-surface">{modal.title}</h3>
                                <p className="font-body text-body-md text-on-surface-variant text-pretty">{modal.desc}</p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setPendingAction(null)}
                                className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmAction}
                                className={`min-h-[40px] px-4 py-2 rounded font-label text-label-lg transition-colors duration-state-change ease-state-change ${modal.button}`}
                            >
                                {modal.label}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
