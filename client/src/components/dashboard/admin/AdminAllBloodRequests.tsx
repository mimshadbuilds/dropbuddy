"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    AlertCircle,
    ArrowLeft,
    Check,
    ChevronLeft,
    ChevronRight,
    Eye,
    FilterX,
    Loader2,
    Pencil,
    RefreshCw,
    Trash2,
    X,
} from "lucide-react";
import { apiRequest, apiRequestPaginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { StatusBadge, type RequestStatus } from "../donor/StatusBadge";
import { ActionsMenu, type ActionItem } from "../ActionsMenu";

type BackendDonationRequest = {
    _id: string;
    requesterId: string;
    recipientName: string;
    recipientPhone: string;
    bloodGroup: string;
    hospital: string;
    address: string;
    district: string;
    upazila: string;
    donationDate: string;
    message: string | null;
    status: RequestStatus;
    confirmedById: string | null;
    confirmedAt: string | null;
    createdAt: string;
    updatedAt: string;
};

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

const FILTERS = [
    { key: "all", label: "All" },
    { key: "pending", label: "Pending" },
    { key: "inprogress", label: "In Progress" },
    { key: "done", label: "Done" },
    { key: "canceled", label: "Canceled" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const PAGE_SIZE = 5;

// Compact pagination window: at most `maxVisible` page-number buttons, with
// "…" entries for skipped ranges (first/last are always shown).
function pageWindow(currentPage: number, totalPages: number, maxVisible = 5): (number | "…")[] {
    if (totalPages <= maxVisible) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }
    const items: (number | "…")[] = [1];
    const middleCount = maxVisible - 2;
    const half = Math.floor(middleCount / 2);
    let start = Math.max(2, currentPage - half);
    let end = Math.min(totalPages - 1, start + middleCount - 1);
    if (end - start + 1 < middleCount) {
        start = Math.max(2, totalPages - middleCount);
        end = Math.min(totalPages - 1, start + middleCount - 1);
    }
    if (start > 2) items.push("…");
    for (let page = start; page <= end; page++) items.push(page);
    if (end < totalPages - 1) items.push("…");
    items.push(totalPages);
    return items;
}

function mapRequest(item: BackendDonationRequest): DonationRequest {
    const formatted = formatDateTime(item.donationDate);
    const [datePart = formatted, timePart = ""] = formatted.split(" • ");
    return {
        id: item._id,
        recipient: item.recipientName,
        hospital: item.hospital,
        district: item.district,
        upazila: item.upazila,
        bloodGroup: item.bloodGroup,
        date: datePart,
        time: timePart,
        status: item.status,
    };
}

export function AdminAllBloodRequests() {
    const [requests, setRequests] = useState<DonationRequest[]>([]);
    const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalRequests, setTotalRequests] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [counts, setCounts] = useState<Record<FilterKey, number>>({
        all: 0,
        pending: 0,
        inprogress: 0,
        done: 0,
        canceled: 0,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ recipient: "", hospital: "", bloodGroup: "A+" });
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);

    const editTarget = editingId ? requests.find((request) => request.id === editingId) ?? null : null;
    const deleteTarget = deletingId ? requests.find((request) => request.id === deletingId) ?? null : null;

    // Fetch current server-side page of requests.
    useEffect(() => {
        let cancelled = false;
        const params = new URLSearchParams({
            page: String(currentPage),
            limit: String(PAGE_SIZE),
        });
        if (activeFilter !== "all") {
            params.set("status", activeFilter);
        }

        apiRequestPaginated<BackendDonationRequest>(`/api/v1/requests/manage?${params.toString()}`)
            .then(({ data, pagination }) => {
                if (cancelled) return;
                setRequests(data.map(mapRequest));
                setTotalRequests(pagination.total);
                setTotalPages(Math.max(1, pagination.totalPages));
                setError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                const message = err instanceof Error ? err.message : "Could not load blood requests.";
                setRequests([]);
                setTotalRequests(0);
                setTotalPages(1);
                setError(message);
                toast.error(message);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [activeFilter, currentPage, refreshKey]);

    // Fetch accurate platform-wide status counts using pagination.total (limit=1).
    useEffect(() => {
        let cancelled = false;
        Promise.all([
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1&status=pending"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1&status=inprogress"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1&status=done"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1&status=canceled"),
        ])
            .then(([allRes, pendingRes, inProgressRes, doneRes, canceledRes]) => {
                if (cancelled) return;
                setCounts({
                    all: allRes.pagination.total,
                    pending: pendingRes.pagination.total,
                    inprogress: inProgressRes.pagination.total,
                    done: doneRes.pagination.total,
                    canceled: canceledRes.pagination.total,
                });
            })
            .catch(() => {
                // Non-fatal: the main list error state handles API unavailability.
            });

        return () => {
            cancelled = true;
        };
    }, [refreshKey]);

    function reload() {
        setLoading(true);
        setError(null);
        setRefreshKey((k) => k + 1);
    }

    function chooseFilter(key: FilterKey) {
        if (key === activeFilter) return;
        setLoading(true);
        setError(null);
        setActiveFilter(key);
        setCurrentPage(1);
    }

    function goToPage(nextPage: number) {
        if (nextPage === currentPage || nextPage < 1 || nextPage > totalPages) return;
        setLoading(true);
        setError(null);
        setCurrentPage(nextPage);
    }

    function countFor(key: FilterKey) {
        return counts[key];
    }

    function announce(message: string) {
        setFeedback(message);
        toast.success(message);
    }

    async function markDone(request: DonationRequest) {
        if (submitting) return;
        setSubmitting(true);
        try {
            await apiRequest(`/api/v1/requests/${encodeURIComponent(request.id)}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "done" }),
            });
            announce(`Marked ${request.recipient}'s request as Done.`);
            reload();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not update request status.");
        } finally {
            setSubmitting(false);
        }
    }

    function openEdit(request: DonationRequest) {
        setEditForm({ recipient: request.recipient, hospital: request.hospital, bloodGroup: request.bloodGroup });
        setEditingId(request.id);
    }

    async function saveEdit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!editingId || submitting) return;
        const recipientName = editForm.recipient.trim();
        const hospital = editForm.hospital.trim();
        if (!recipientName || !hospital) return;

        setSubmitting(true);
        try {
            await apiRequest(`/api/v1/requests/${encodeURIComponent(editingId)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    recipientName,
                    hospital,
                    bloodGroup: editForm.bloodGroup,
                }),
            });
            setEditingId(null);
            announce(`Updated request for ${recipientName}.`);
            reload();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not update request.");
        } finally {
            setSubmitting(false);
        }
    }

    async function confirmDelete() {
        if (!deleteTarget || submitting) return;
        const deletingLastOnPage = requests.length === 1 && currentPage > 1;
        setSubmitting(true);
        try {
            await apiRequest(`/api/v1/requests/${encodeURIComponent(deleteTarget.id)}`, {
                method: "DELETE",
            });
            setDeletingId(null);
            announce(`Deleted request for ${deleteTarget.recipient}.`);
            if (deletingLastOnPage) {
                setCurrentPage((p) => Math.max(1, p - 1));
            }
            reload();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not delete request.");
        } finally {
            setSubmitting(false);
        }
    }

    // Both dialogs close with Escape (same pattern as the donor/volunteer pages).
    useEffect(() => {
        if (!editingId && !deletingId) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && !submitting) {
                setEditingId(null);
                setDeletingId(null);
            }
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [editingId, deletingId, submitting]);

    const summary = loading
        ? "Loading requests..."
        : error
          ? "Unavailable"
          : totalRequests === 0
            ? "Showing 0 requests"
            : `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${(currentPage - 1) * PAGE_SIZE + requests.length} of ${totalRequests} request${totalRequests === 1 ? "" : "s"}`;

    function actionsFor(request: DonationRequest) {
        const items: ActionItem[] = [];
        if (request.status === "inprogress") {
            items.push({ label: "Done", icon: Check, onClick: () => void markDone(request) });
        }
        items.push(
            { label: "View", icon: Eye, href: `/donation-requests/${request.id}` },
            { label: "Edit", icon: Pencil, onClick: () => openEdit(request) },
            { label: "Delete", icon: Trash2, destructive: true, onClick: () => setDeletingId(request.id) },
        );
        return <ActionsMenu label={`Actions for ${request.recipient}`} items={items} />;
    }

    return (
        <>
            {/* Page Heading */}
            <section aria-label="Page heading" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">All Blood Requests</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Monitor, filter, edit, and manage every blood donation request submitted across DropBuddy.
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
                {loading ? (
                    <div role="status" aria-live="polite" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3 text-on-surface-variant">
                        <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
                        <p className="font-body text-body-md">Loading blood requests...</p>
                    </div>
                ) : error ? (
                    <div role="alert" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-8 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
                            <AlertCircle className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1">
                            <h2 className="font-title text-title-md text-on-surface">Could not load requests</h2>
                            <p className="font-body text-body-md text-on-surface-variant max-w-sm text-pretty">{error}</p>
                        </div>
                        <button
                            type="button"
                            onClick={reload}
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change"
                        >
                            <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Retry</span>
                        </button>
                    </div>
                ) : requests.length === 0 ? (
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
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Requester</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Blood</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Date &amp; Time</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Status</th>
                                            <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant">
                                        {requests.map((request) => (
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
                                                    <p className="font-body text-label-sm text-on-surface-variant">
                                                        Requester details unavailable
                                                    </p>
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
                                                    <div className="flex flex-wrap items-center justify-end gap-1.5">{actionsFor(request)}</div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile & Tablet Stacked Cards (below xl) */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:hidden">
                                {requests.map((request) => (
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
                                            <div className="flex flex-col">
                                                <span className="font-body text-label-sm text-on-surface-variant">Requester details unavailable</span>
                                                <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
                                                    {request.date} • {request.time}
                                                </span>
                                            </div>
                                            <StatusBadge status={request.status} dot />
                                        </div>

                                        <div className="pt-3 border-t border-outline-variant flex flex-wrap items-center gap-2">{actionsFor(request)}</div>
                                    </article>
                                ))}
                            </div>
                        </div>

                        {/* Pagination Bar */}
                        <nav aria-label="Pagination" className="bg-surface-container-lowest border border-outline-variant rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="font-body text-body-md text-on-surface-variant tabular-nums">Page {currentPage} of {totalPages}</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={currentPage <= 1}
                                    onClick={() => goToPage(currentPage - 1)}
                                    className={`min-h-[38px] px-3 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm inline-flex items-center gap-1 ${
                                        currentPage <= 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-surface-container-low"
                                    }`}
                                >
                                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                                    <span>Prev</span>
                                </button>
                                {pageWindow(currentPage, totalPages).map((value, index) => {
                                    if (value === "…") {
                                        return (
                                            <span
                                                key={`ellipsis-${index}`}
                                                className="min-h-[38px] min-w-[38px] px-3 py-1.5 rounded border font-label text-label-sm text-on-surface-variant tabular-nums"
                                            >
                                                …
                                            </span>
                                        );
                                    }
                                    const isCurrent = value === currentPage;
                                    return (
                                        <button
                                            key={value}
                                            type="button"
                                            aria-current={isCurrent ? "page" : undefined}
                                            onClick={() => goToPage(value)}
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
                                    disabled={currentPage >= totalPages}
                                    onClick={() => goToPage(currentPage + 1)}
                                    className={`min-h-[38px] px-3 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm inline-flex items-center gap-1 ${
                                        currentPage >= totalPages ? "opacity-40 cursor-not-allowed" : "hover:bg-surface-container-low"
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

            {/* Edit Request Modal (Admin Only) */}
            {editTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => { if (!submitting) setEditingId(null); }} />
                    <div className="relative z-10 w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex flex-col gap-1">
                                <h3 id="edit-modal-title" className="font-title text-title-lg text-on-surface">Edit Blood Request</h3>
                                <p className="font-body text-body-md text-on-surface-variant">Update recipient details, hospital, or blood group.</p>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                aria-label="Close edit dialog"
                                onClick={() => setEditingId(null)}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low disabled:opacity-60"
                            >
                                <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>

                        <form onSubmit={(e) => void saveEdit(e)} className="flex flex-col gap-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Recipient Name</span>
                                    <input
                                        id="edit-recipient"
                                        type="text"
                                        required
                                        disabled={submitting}
                                        value={editForm.recipient}
                                        onChange={(event) => setEditForm((form) => ({ ...form, recipient: event.target.value }))}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                                    />
                                </label>
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Hospital Name</span>
                                    <input
                                        id="edit-hospital"
                                        type="text"
                                        required
                                        disabled={submitting}
                                        value={editForm.hospital}
                                        onChange={(event) => setEditForm((form) => ({ ...form, hospital: event.target.value }))}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                                    />
                                </label>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Blood Group</span>
                                    <select
                                        id="edit-blood"
                                        disabled={submitting}
                                        value={editForm.bloodGroup}
                                        onChange={(event) => setEditForm((form) => ({ ...form, bloodGroup: event.target.value }))}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                                    >
                                        {BLOOD_GROUPS.map((group) => (
                                            <option key={group} value={group}>{group}</option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => setEditingId(null)}
                                    className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change disabled:opacity-60"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="min-h-[40px] px-4 py-2 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change disabled:opacity-60"
                                >
                                    {submitting && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
                                    <span>{submitting ? "Saving..." : "Save Changes"}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal (Admin Only) */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => { if (!submitting) setDeletingId(null); }} />
                    <div className="relative z-10 w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                                <Trash2 className="w-5 h-5" aria-hidden="true" />
                            </div>
                            <div className="flex flex-col gap-1 min-w-0">
                                <h3 id="delete-modal-title" className="font-title text-title-lg text-on-surface">Delete Blood Request?</h3>
                                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                    Permanently delete the {deleteTarget.bloodGroup} blood request for {deleteTarget.recipient} at {deleteTarget.hospital}?
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setDeletingId(null)}
                                className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change disabled:opacity-60"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void confirmDelete()}
                                className="min-h-[40px] px-4 py-2 rounded bg-error-container text-on-error-container font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change disabled:opacity-60"
                            >
                                {submitting && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
                                <span>{submitting ? "Deleting..." : "Delete Request"}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
