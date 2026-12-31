"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    AlertCircle,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Eye,
    FilterX,
    Loader2,
    Play,
    RefreshCw,
    X,
    XCircle,
} from "lucide-react";
import { useSession } from "@/app/lib/auth-client";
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
    requesterId: string;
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

const PAGE_SIZE = 5;

function statusLabel(status: RequestStatus) {
    if (status === "inprogress") return "In Progress";
    if (status === "done") return "Done";
    if (status === "canceled") return "Canceled";
    return "Pending";
}

function mapRequest(item: BackendDonationRequest): DonationRequest {
    const formatted = formatDateTime(item.donationDate);
    const [datePart = formatted, timePart = ""] = formatted.split(" • ");
    return {
        id: item._id,
        requesterId: item.requesterId,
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

export function VolunteerAllBloodRequests() {
    const { data: session } = useSession();
    const currentUserId = session?.user?.id ?? null;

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
    const [pendingChange, setPendingChange] = useState<{ id: string; nextStatus: RequestStatus } | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);

    const target = pendingChange ? requests.find((request) => request.id === pendingChange.id) ?? null : null;

    // Fetch the current server-side page of requests.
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
        setRefreshKey((key) => key + 1);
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

    const summary = loading
        ? "Loading requests..."
        : error
            ? "Unavailable"
            : totalRequests === 0
              ? "Showing 0 requests"
              : `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${(currentPage - 1) * PAGE_SIZE + requests.length} of ${totalRequests} request${totalRequests === 1 ? "" : "s"}`;

    // The reference closes the status dialog with Escape (same as the donor page).
    // A status submission in flight must not dismiss the modal.
    useEffect(() => {
        if (!pendingChange) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && !submitting) setPendingChange(null);
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [pendingChange, submitting]);

    async function confirmStatusChange() {
        if (!pendingChange || !target || submitting) return;
        setSubmitting(true);
        try {
            if (pendingChange.nextStatus === "inprogress") {
                // Pending -> In Progress goes through the atomic confirm endpoint.
                await apiRequest(`/api/v1/requests/${encodeURIComponent(target.id)}/confirm`, { method: "POST" });
            } else {
                // In Progress -> Done/Canceled goes through the status transition endpoint.
                await apiRequest(`/api/v1/requests/${encodeURIComponent(target.id)}/status`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ status: pendingChange.nextStatus }),
                });
            }
            const message = `Updated ${target.recipient}'s request status to ${statusLabel(pendingChange.nextStatus)}.`;
            setFeedback(message);
            toast.success(message);
            setPendingChange(null);
            reload();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not update request status.");
        } finally {
            setSubmitting(false);
        }
    }

    function actionsFor(request: DonationRequest) {
        const items: ActionItem[] = [{ label: "View", icon: Eye, href: `/donation-requests/${request.id}` }];
        if (request.status === "pending") {
            // A volunteer cannot confirm their own request (BR: confirm never one's own request).
            if (currentUserId && request.requesterId !== currentUserId) {
                items.push({ label: "Mark In Progress", icon: Play, onClick: () => setPendingChange({ id: request.id, nextStatus: "inprogress" }) });
            }
        }
        if (request.status === "inprogress") {
            items.push({ label: "Mark Done", icon: Check, onClick: () => setPendingChange({ id: request.id, nextStatus: "done" }) });
            items.push({ label: "Cancel", icon: XCircle, destructive: true, onClick: () => setPendingChange({ id: request.id, nextStatus: "canceled" }) });
        }

        // A lone View doesn't justify a menu — keep the direct button.
        if (items.length === 1) {
            return (
                <Link
                    href={`/donation-requests/${request.id}`}
                    className="min-h-[34px] px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                >
                    <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>View</span>
                </Link>
            );
        }

        return <ActionsMenu label={`Actions for ${request.recipient}`} items={items} />;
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
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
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
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Blood</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Date &amp; Time</th>
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Status</th>
                                            <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant text-right">Actions</th>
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
                                {Array.from({ length: totalPages }, (_, index) => index + 1).map((value) => {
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

            {/* Status Update Confirmation Modal (Volunteer Only) */}
            {target && pendingChange && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="status-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => { if (!submitting) setPendingChange(null); }} />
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
                                disabled={submitting}
                                onClick={() => setPendingChange(null)}
                                className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmStatusChange}
                                disabled={submitting}
                                className={`min-h-[40px] px-4 py-2 rounded bg-secondary hover:bg-secondary/90 text-on-secondary font-label text-label-lg transition-colors duration-state-change ease-state-change ${
                                    submitting ? "opacity-60 cursor-not-allowed" : ""
                                }`}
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
