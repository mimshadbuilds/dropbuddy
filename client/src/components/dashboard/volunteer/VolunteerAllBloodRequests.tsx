"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Eye,
    FilterX,
    Play,
    X,
    XCircle,
} from "lucide-react";
import { StatusBadge, type RequestStatus } from "../donor/StatusBadge";

type DonationRequest = {
    id: string;
    recipient: string;
    hospital: string;
    district: string;
    upazila: string;
    bloodGroup: string;
    date: string;
    time: string;
    status: RequestStatus;
};

const INITIAL_REQUESTS: DonationRequest[] = [
    { id: "req-1", recipient: "Tariqul Hasan", hospital: "Square Hospital", district: "Dhaka", upazila: "Dhanmondi", bloodGroup: "A+", date: "Dec 23, 2026", time: "10:30 AM", status: "inprogress" },
    { id: "req-2", recipient: "Mehedi Hasan", hospital: "Chattogram Medical College", district: "Chattogram", upazila: "Panchlaish", bloodGroup: "O+", date: "Dec 24, 2026", time: "02:00 PM", status: "pending" },
    { id: "req-3", recipient: "Nusrat Jahan", hospital: "Evercare Hospital", district: "Dhaka", upazila: "Bashundhara", bloodGroup: "AB+", date: "Dec 25, 2026", time: "11:15 AM", status: "inprogress" },
    { id: "req-4", recipient: "Salma Akter", hospital: "Sylhet MAG Osmani Medical", district: "Sylhet", upazila: "Zindabazar", bloodGroup: "B+", date: "Dec 19, 2026", time: "09:00 AM", status: "done" },
    { id: "req-5", recipient: "Kamrul Islam", hospital: "Rajshahi Medical College", district: "Rajshahi", upazila: "Boalia", bloodGroup: "O-", date: "Dec 26, 2026", time: "04:00 PM", status: "pending" },
    { id: "req-6", recipient: "Sadia Afrin", hospital: "Khulna City Medical", district: "Khulna", upazila: "Sonadanga", bloodGroup: "A-", date: "Dec 15, 2026", time: "01:30 PM", status: "done" },
    { id: "req-7", recipient: "Mahmudul Haque", hospital: "Sher-e-Bangla Medical", district: "Barishal", upazila: "Kotwali", bloodGroup: "B-", date: "Dec 12, 2026", time: "08:45 AM", status: "canceled" },
    { id: "req-8", recipient: "Arifur Rahman", hospital: "United Hospital", district: "Dhaka", upazila: "Gulshan", bloodGroup: "O+", date: "Dec 27, 2026", time: "03:15 PM", status: "pending" },
];

const FILTERS: { key: string; label: string }[] = [
    { key: "all", label: "All" },
    { key: "pending", label: "Pending" },
    { key: "inprogress", label: "In Progress" },
    { key: "done", label: "Done" },
    { key: "canceled", label: "Canceled" },
];

const PAGE_SIZE = 5;

function statusLabel(status: RequestStatus) {
    if (status === "inprogress") return "In Progress";
    if (status === "done") return "Done";
    if (status === "canceled") return "Canceled";
    return "Pending";
}

export function VolunteerAllBloodRequests() {
    const [requests, setRequests] = useState<DonationRequest[]>(INITIAL_REQUESTS);
    const [activeFilter, setActiveFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [pendingChange, setPendingChange] = useState<{ id: string; nextStatus: RequestStatus } | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);

    const filtered = activeFilter === "all" ? requests : requests.filter((request) => request.status === activeFilter);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const page = Math.min(currentPage, totalPages);
    const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const target = pendingChange ? requests.find((request) => request.id === pendingChange.id) ?? null : null;

    function chooseFilter(key: string) {
        setActiveFilter(key);
        setCurrentPage(1);
    }

    function confirmStatusChange() {
        if (!pendingChange || !target) return;
        const nextStatus = pendingChange.nextStatus;
        setRequests((list) => list.map((request) => (request.id === pendingChange.id ? { ...request, status: nextStatus } : request)));
        const message = `Updated ${target.recipient}'s request status to ${statusLabel(nextStatus)}.`;
        setFeedback(message);
        toast.success(message);
        setPendingChange(null);
    }

    // The reference closes the status dialog with Escape (same as the donor page).
    useEffect(() => {
        if (!pendingChange) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setPendingChange(null);
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [pendingChange]);

    function countFor(key: string) {
        if (key === "all") return requests.length;
        return requests.filter((request) => request.status === key).length;
    }

    const summary =
        filtered.length === 0
            ? "Showing 0 requests"
            : `Showing ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + visible.length} of ${filtered.length} request${filtered.length === 1 ? "" : "s"}`;

    function actionsFor(request: DonationRequest) {
        return (
            <div className="flex flex-wrap items-center gap-1.5">
                <Link
                    href={`/donation-requests/${request.id}`}
                    className="min-h-[34px] px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                >
                    <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>View</span>
                </Link>
                {request.status === "pending" && (
                    <button
                        type="button"
                        onClick={() => setPendingChange({ id: request.id, nextStatus: "inprogress" })}
                        className="min-h-[34px] px-2.5 py-1.5 rounded bg-tertiary text-on-tertiary hover:bg-tertiary-container font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                    >
                        <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Mark In Progress</span>
                    </button>
                )}
                {request.status === "inprogress" && (
                    <>
                        <button
                            type="button"
                            onClick={() => setPendingChange({ id: request.id, nextStatus: "done" })}
                            className="min-h-[34px] px-2.5 py-1.5 rounded bg-secondary text-on-secondary hover:bg-secondary/90 font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                        >
                            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Mark Done</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setPendingChange({ id: request.id, nextStatus: "canceled" })}
                            className="min-h-[34px] px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-error-container hover:text-on-error-container text-error font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                        >
                            <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Cancel</span>
                        </button>
                    </>
                )}
            </div>
        );
    }

    return (
        <>
            {/* Page Heading */}
            <section aria-label="Page heading" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">All Blood Requests</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Review incoming blood donation requests and update request statuses as donations progress.
                    </p>
                </div>

                <span className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant font-label text-label-sm self-start sm:self-auto shrink-0">
                    Status management only
                </span>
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
            <section aria-label="Filter blood requests by status" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div role="tablist" aria-label="Request status filter" className="flex flex-wrap items-center gap-2">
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

            {/* Requests Table (Desktop xl and up) & Stacked Cards (Mobile / Tablet below xl) */}
            <section aria-label="All blood donation requests" className="flex flex-col gap-4 min-w-0">
                {filtered.length === 0 ? (
                    /* No-Results State */
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-8 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                            <FilterX className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1">
                            <h2 className="font-title text-title-md text-on-surface">No matching requests</h2>
                            <p className="font-body text-body-md text-on-surface-variant max-w-sm text-pretty">
                                No blood donation requests match the selected status filter.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => chooseFilter("all")}
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
                        >
                            Show All Requests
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
                                            <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Recipient &amp; Location</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Blood</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Date &amp; Time</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Status</th>
                                            <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant">
                                        {visible.map((request) => (
                                            <tr key={request.id} className="hover:bg-surface-container-low/50 transition-colors duration-state-change ease-state-change">
                                                <td className="px-5 py-4">
                                                    <div className="min-w-0">
                                                        <p className="font-title text-body-md text-on-surface truncate">{request.recipient}</p>
                                                        <p className="font-body text-label-sm text-on-surface-variant truncate">
                                                            {request.hospital} • {request.district}, {request.upazila}
                                                        </p>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4">
                                                    <span className="px-2.5 py-1 rounded bg-primary-tint text-primary font-mono text-mono-md whitespace-nowrap">{request.bloodGroup}</span>
                                                </td>
                                                <td className="px-4 py-4">
                                                    <div className="flex flex-col whitespace-nowrap tabular-nums">
                                                        <span className="font-body text-body-md text-on-surface">{request.date}</span>
                                                        <span className="font-body text-label-sm text-on-surface-variant">{request.time}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4">
                                                    <StatusBadge status={request.status} dot />
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center justify-end">{actionsFor(request)}</div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile & Tablet Stacked Cards (below xl) */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:hidden">
                                {visible.map((request) => (
                                    <article key={request.id} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <h2 className="font-title text-title-md text-on-surface truncate">{request.recipient}</h2>
                                                <p className="font-body text-label-sm text-on-surface-variant truncate">
                                                    {request.hospital} • {request.district}, {request.upazila}
                                                </p>
                                            </div>
                                            <span className="px-2.5 py-1 rounded bg-primary-tint text-primary font-mono text-mono-md shrink-0">{request.bloodGroup}</span>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
                                                {request.date} • {request.time}
                                            </span>
                                            <StatusBadge status={request.status} dot />
                                        </div>

                                        <div className="pt-3 border-t border-outline-variant">{actionsFor(request)}</div>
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

            {/* Status Update Confirmation Modal (Volunteer Only) */}
            {target && pendingChange && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="status-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => setPendingChange(null)} />
                    <div className="relative z-10 w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                            </div>
                            <div className="flex flex-col gap-1 min-w-0">
                                <h3 id="status-modal-title" className="font-title text-title-lg text-on-surface">
                                    Mark request as {statusLabel(pendingChange.nextStatus)}?
                                </h3>
                                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                    Update the {target.bloodGroup} blood request for {target.recipient} at {target.hospital} to {statusLabel(pendingChange.nextStatus)}.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setPendingChange(null)}
                                className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmStatusChange}
                                className="min-h-[40px] px-4 py-2 rounded bg-secondary hover:bg-secondary/90 text-on-secondary font-label text-label-lg transition-colors duration-state-change ease-state-change"
                            >
                                Update Status
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
