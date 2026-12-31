"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    AlertCircle,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Droplets,
    Eye,
    FilterX,
    Loader2,
    MapPin,
    Pencil,
    Plus,
    RefreshCw,
    Trash2,
    X,
} from "lucide-react";
import { apiRequest, apiRequestPaginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { StatusBadge, type RequestStatus } from "./StatusBadge";
import { ActionsMenu, type ActionItem } from "../ActionsMenu";
import { EditRequestDialog, type EditableDonationRequest } from "./EditRequestDialog";

type BackendDonationRequest = {
    _id: string;
    recipientName: string;
    recipientPhone: string;
    hospital: string;
    address: string;
    district: string;
    upazila: string;
    bloodGroup: string;
    donationDate: string;
    message: string | null;
    status: RequestStatus;
    confirmedById: string | null;
};

type DonationRequest = EditableDonationRequest & {
    recipient: string;
    date: string;
    time: string;
    status: RequestStatus;
    hasConfirmedDonor: boolean;
};

const FILTERS = [
    { key: "all", label: "All" },
    { key: "pending", label: "Pending" },
    { key: "inprogress", label: "In Progress" },
    { key: "done", label: "Done" },
    { key: "canceled", label: "Canceled" },
];

const PAGE_SIZE = 5;

function mapRequest(item: BackendDonationRequest): DonationRequest {
    const formatted = formatDateTime(item.donationDate);
    const [datePart = formatted, timePart = ""] = formatted.split(" • ");
    return {
        id: item._id,
        recipient: item.recipientName,
        recipientName: item.recipientName,
        recipientPhone: item.recipientPhone,
        hospital: item.hospital,
        address: item.address,
        district: item.district,
        upazila: item.upazila,
        bloodGroup: item.bloodGroup,
        donationDate: item.donationDate,
        message: item.message ?? "",
        date: datePart,
        time: timePart,
        status: item.status,
        hasConfirmedDonor: Boolean(item.confirmedById),
    };
}

export function MyDonationRequests() {
    const [requests, setRequests] = useState<DonationRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [activeFilter, setActiveFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [editTarget, setEditTarget] = useState<DonationRequest | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DonationRequest | null>(null);

    useEffect(() => {
        let cancelled = false;
        apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/mine?page=1&limit=100")
            .then(({ data }) => {
                if (cancelled) return;
                setRequests(data.map(mapRequest));
                setError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                const message = err instanceof Error ? err.message : "Could not load your donation requests.";
                setRequests([]);
                setError(message);
                toast.error(message);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [refreshKey]);

    const filtered = activeFilter === "all" ? requests : requests.filter((request) => request.status === activeFilter);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const page = Math.min(currentPage, totalPages);
    const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    function reload() {
        setLoading(true);
        setError(null);
        setRefreshKey((k) => k + 1);
    }

    // The reference closes the delete dialog with Escape.
    useEffect(() => {
        if (!deleteTarget) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && !busyId) setDeleteTarget(null);
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [deleteTarget, busyId]);

    function chooseFilter(key: string) {
        setActiveFilter(key);
        setCurrentPage(1);
    }

    async function cancelRequest(id: string) {
        if (busyId) return;
        setBusyId(id);
        try {
            await apiRequest(`/api/v1/requests/${encodeURIComponent(id)}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "canceled" }),
            });
            toast.success("Request canceled");
            reload();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not cancel request.");
        } finally {
            setBusyId(null);
        }
    }

    async function confirmDelete() {
        if (!deleteTarget || busyId) return;
        setBusyId(deleteTarget.id);
        try {
            await apiRequest(`/api/v1/requests/${encodeURIComponent(deleteTarget.id)}`, {
                method: "DELETE",
            });
            setDeleteTarget(null);
            toast.success("Request deleted");
            reload();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not delete request.");
        } finally {
            setBusyId(null);
        }
    }

    function countFor(key: string) {
        if (key === "all") return requests.length;
        return requests.filter((request) => request.status === key).length;
    }

    function actionsFor(request: DonationRequest) {
        const items: ActionItem[] = [];
        // Backend rule (BR-10 / AP-08): owners may cancel only while `pending`;
        // marking a request `done` is volunteer/admin only.
        if (request.status === "pending") {
            items.push({
                label: "Cancel",
                icon: X,
                destructive: true,
                onClick: () => cancelRequest(request.id),
            });
        }
        items.push(
            { label: "View", icon: Eye, href: `/donation-requests/${request.id}` },
            { label: "Edit", icon: Pencil, onClick: () => setEditTarget(request) },
            { label: "Delete", icon: Trash2, destructive: true, onClick: () => setDeleteTarget(request) },
        );
        return <ActionsMenu label={`Actions for ${request.recipient}`} items={items} />;
    }

    const summary = loading
        ? "Loading..."
        : error
            ? "Unavailable"
            : requests.length === 0
                ? "0 requests"
                : filtered.length === 0
                    ? "0 matching requests"
                    : `Showing ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + visible.length} of ${filtered.length} requests`;

    return (
        <>
            {/* Page Heading */}
            <section aria-label="Page heading" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">My Donation Requests</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">Filter, monitor, and manage every blood donation request you have submitted.</p>
                </div>

                <Link
                    href="/dashboard/create-donation-request"
                    className="min-h-[44px] px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Create Request</span>
                </Link>
            </section>

            {/* Status Filter Bar */}
            <section aria-label="Filter requests by status" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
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
                                className={`min-h-[36px] px-3 py-1.5 rounded-full font-label text-label-sm inline-flex items-center gap-1.5 transition-colors duration-state-change ease-state-change ${
                                    isActive ? "bg-primary text-on-primary" : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                                }`}
                            >
                                <span>{filter.label}</span>
                                <span className={`px-1.5 py-0.5 rounded-full font-mono text-label-sm tabular-nums ${isActive ? "bg-primary-container text-on-primary" : "bg-surface-container-lowest text-on-surface-variant"}`}>
                                    {countFor(filter.key)}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <p className="font-body text-body-md text-on-surface-variant tabular-nums shrink-0">{summary}</p>
            </section>

            {/* Requests List */}
            <section aria-label="Donation requests list" className="flex flex-col gap-4 min-w-0">
                {loading ? (
                    <div role="status" aria-live="polite" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3 text-on-surface-variant">
                        <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
                        <p className="font-body text-body-md">Loading your donation requests...</p>
                    </div>
                ) : error ? (
                    <div role="alert" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
                            <AlertCircle className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1">
                            <h2 className="font-title text-title-md text-on-surface">Could not load requests</h2>
                            <p className="font-body text-body-md text-on-surface-variant max-w-sm text-pretty">{error}</p>
                        </div>
                        <button
                            type="button"
                            onClick={reload}
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Retry</span>
                        </button>
                    </div>
                ) : requests.length === 0 ? (
                    /* Empty State (user has 0 requests total) */
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-primary-tint text-primary flex items-center justify-center">
                            <Droplets className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1">
                            <h2 className="font-title text-title-md text-on-surface">No donation requests yet</h2>
                            <p className="font-body text-body-md text-on-surface-variant max-w-sm text-pretty">Create your first blood donation request to connect with verified donors nearby.</p>
                        </div>
                        <Link
                            href="/dashboard/create-donation-request"
                            className="min-h-[44px] px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change"
                        >
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Create Request</span>
                        </Link>
                    </div>
                ) : filtered.length === 0 ? (
                    /* No-Results State (filter returns 0 items) */
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-8 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                            <FilterX className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1">
                            <h2 className="font-title text-title-md text-on-surface">No matching requests</h2>
                            <p className="font-body text-body-md text-on-surface-variant max-w-sm text-pretty">
                                No donation requests currently have the &quot;{FILTERS.find((filter) => filter.key === activeFilter)?.label}&quot; status.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => chooseFilter("all")}
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Show All Requests
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table (xl and up) */}
                        <div className="hidden xl:block bg-surface-container-lowest border border-outline-variant rounded-lg overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-surface-container-low border-b border-outline-variant">
                                        <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Recipient &amp; Location</th>
                                        <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Blood</th>
                                        <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Date &amp; Time</th>
                                        <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Status</th>
                                        <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Donor Info</th>
                                        <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-outline-variant">
                                    {visible.map((request) => {
                                        const showDonor = (request.status === "inprogress" || request.status === "done") && request.hasConfirmedDonor;
                                        return (
                                            <tr key={request.id} className="hover:bg-surface-container-low transition-colors duration-state-change ease-state-change">
                                                <td className="px-5 py-4 align-middle">
                                                    <div className="flex flex-col">
                                                        <span className="font-title text-title-md text-on-surface">{request.recipient}</span>
                                                        <span className="font-body text-body-md text-on-surface-variant flex items-center gap-1 mt-0.5">
                                                            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                                            <span>{request.hospital} • {request.district}, {request.upazila}</span>
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 align-middle">
                                                    <span className="inline-flex items-center justify-center min-w-[40px] px-2.5 py-1 rounded bg-primary-tint text-primary font-mono text-mono-md">{request.bloodGroup}</span>
                                                </td>
                                                <td className="px-4 py-4 align-middle whitespace-nowrap">
                                                    <div className="flex flex-col tabular-nums">
                                                        <span className="font-body text-body-md text-on-surface">{request.date}</span>
                                                        <span className="font-body text-label-sm text-on-surface-variant">{request.time}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 align-middle"><StatusBadge status={request.status} /></td>
                                                <td className="px-4 py-4 align-middle">
                                                    {showDonor ? (
                                                        <span className="font-body text-body-md text-on-surface">Assigned</span>
                                                    ) : (
                                                        <span className="font-body text-body-md text-on-surface-variant">—</span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4 align-middle">
                                                    <div className="flex items-center justify-end">{actionsFor(request)}</div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile & Tablet Stacked Cards (below xl) */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:hidden">
                            {visible.map((request) => {
                                const showDonor = (request.status === "inprogress" || request.status === "done") && request.hasConfirmedDonor;
                                return (
                                    <article key={request.id} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col gap-4 justify-between">
                                        <div className="flex flex-col gap-3">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <span className="w-10 h-10 rounded bg-primary-tint text-primary font-mono text-mono-md flex items-center justify-center shrink-0">{request.bloodGroup}</span>
                                                    <div className="min-w-0">
                                                        <h3 className="font-title text-title-md text-on-surface truncate">{request.recipient}</h3>
                                                        <p className="font-body text-body-md text-on-surface-variant flex items-center gap-1">
                                                            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                                            <span className="truncate">{request.district}, {request.upazila}</span>
                                                        </p>
                                                    </div>
                                                </div>
                                                <StatusBadge status={request.status} />
                                            </div>
                                            <div className="flex items-center gap-2 font-body text-body-md text-on-surface-variant tabular-nums">
                                                <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                                                <span>{request.date} • {request.time}</span>
                                            </div>
                                            {showDonor && (
                                                <div className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-0.5">
                                                    <span className="font-label text-label-sm text-on-surface-variant">Assigned Donor</span>
                                                    <span className="font-title text-body-md text-on-surface">Donor confirmed</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="pt-3 border-t border-outline-variant flex flex-wrap items-center gap-2">{actionsFor(request)}</div>
                                    </article>
                                );
                            })}
                        </div>
                    </>
                )}

                {/* Pagination Bar */}
                {filtered.length > 0 && (
                    <nav aria-label="Pagination" className="bg-surface-container-lowest border border-outline-variant rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <p className="font-body text-body-md text-on-surface-variant tabular-nums">Page {page} of {totalPages}</p>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                disabled={page <= 1}
                                onClick={() => setCurrentPage(page - 1)}
                                className="min-h-[36px] px-3 py-1.5 rounded-sm border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low disabled:opacity-40 disabled:pointer-events-none text-on-surface font-label text-label-sm inline-flex items-center gap-1 transition-colors duration-state-change ease-state-change"
                            >
                                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                                <span>Previous</span>
                            </button>
                            {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
                                <button
                                    key={number}
                                    type="button"
                                    aria-current={number === page ? "page" : undefined}
                                    onClick={() => setCurrentPage(number)}
                                    className={`min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-sm font-label text-label-sm tabular-nums transition-colors duration-state-change ease-state-change ${
                                        number === page ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface"
                                    }`}
                                >
                                    {number}
                                </button>
                            ))}
                            <button
                                type="button"
                                disabled={page >= totalPages}
                                onClick={() => setCurrentPage(page + 1)}
                                className="min-h-[36px] px-3 py-1.5 rounded-sm border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low disabled:opacity-40 disabled:pointer-events-none text-on-surface font-label text-label-sm inline-flex items-center gap-1 transition-colors duration-state-change ease-state-change"
                            >
                                <span>Next</span>
                                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>
                    </nav>
                )}
            </section>

            {/* Edit Request Modal */}
            <EditRequestDialog
                request={editTarget}
                onClose={() => setEditTarget(null)}
                onSaved={reload}
            />

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => setDeleteTarget(null)} />
                    <div className="relative z-10 w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                                <Trash2 className="w-5 h-5" aria-hidden="true" />
                            </div>
                            <div className="flex flex-col gap-1">
                                <h3 id="delete-modal-title" className="font-title text-title-lg text-on-surface">Delete Donation Request?</h3>
                                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                    Remove the blood donation request for {deleteTarget.recipient} ({deleteTarget.bloodGroup})? This action cannot be undone.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={Boolean(busyId)}
                                onClick={() => setDeleteTarget(null)}
                                className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={Boolean(busyId)}
                                onClick={confirmDelete}
                                className="min-h-[40px] px-4 py-2 rounded bg-error-container text-on-error-container font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change disabled:opacity-60"
                            >
                                {busyId === deleteTarget.id && (
                                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                                )}
                                <span>{busyId === deleteTarget.id ? "Deleting..." : "Delete Request"}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
