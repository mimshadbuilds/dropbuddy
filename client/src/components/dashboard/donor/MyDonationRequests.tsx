"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    Droplets,
    Eye,
    FilterX,
    MapPin,
    Pencil,
    Plus,
    Trash2,
    X,
} from "lucide-react";
import { StatusBadge, type RequestStatus } from "./StatusBadge";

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
    donorName: string | null;
    donorEmail: string | null;
};

const INITIAL_REQUESTS: DonationRequest[] = [
    { id: "req-1", recipient: "Tariqul Hasan", hospital: "Square Hospital", district: "Dhaka", upazila: "Dhanmondi", bloodGroup: "A+", date: "Dec 23, 2026", time: "10:30 AM", status: "inprogress", donorName: "Dr. Farhana Kabir", donorEmail: "farhana@dropbuddy.org" },
    { id: "req-2", recipient: "Mehedi Hasan", hospital: "Chattogram Medical College", district: "Chattogram", upazila: "Panchlaish", bloodGroup: "O+", date: "Dec 24, 2026", time: "02:00 PM", status: "pending", donorName: null, donorEmail: null },
    { id: "req-3", recipient: "Nusrat Jahan", hospital: "Evercare Hospital", district: "Dhaka", upazila: "Bashundhara", bloodGroup: "AB+", date: "Dec 25, 2026", time: "11:15 AM", status: "inprogress", donorName: "Rafiqul Islam", donorEmail: "rafiqul@dropbuddy.org" },
    { id: "req-4", recipient: "Salma Akter", hospital: "Sylhet MAG Osmani Medical", district: "Sylhet", upazila: "Zindabazar", bloodGroup: "B+", date: "Dec 19, 2026", time: "09:00 AM", status: "done", donorName: "Imran Chowdhury", donorEmail: "imran.c@dropbuddy.org" },
    { id: "req-5", recipient: "Kamrul Islam", hospital: "Rajshahi Medical College", district: "Rajshahi", upazila: "Boalia", bloodGroup: "O-", date: "Dec 26, 2026", time: "04:00 PM", status: "pending", donorName: null, donorEmail: null },
    { id: "req-6", recipient: "Sadia Afrin", hospital: "Khulna City Medical", district: "Khulna", upazila: "Sonadanga", bloodGroup: "A-", date: "Dec 15, 2026", time: "01:30 PM", status: "done", donorName: "Tanvir Ahmed", donorEmail: "tanvir@dropbuddy.org" },
    { id: "req-7", recipient: "Mahmudul Haque", hospital: "Sher-e-Bangla Medical", district: "Barishal", upazila: "Kotwali", bloodGroup: "B-", date: "Dec 12, 2026", time: "08:45 AM", status: "canceled", donorName: null, donorEmail: null },
];

const FILTERS = [
    { key: "all", label: "All" },
    { key: "pending", label: "Pending" },
    { key: "inprogress", label: "In Progress" },
    { key: "done", label: "Done" },
    { key: "canceled", label: "Canceled" },
];

const PAGE_SIZE = 5;

export function MyDonationRequests() {
    const [requests, setRequests] = useState<DonationRequest[]>(INITIAL_REQUESTS);
    const [activeFilter, setActiveFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [deleteTarget, setDeleteTarget] = useState<DonationRequest | null>(null);

    const filtered = activeFilter === "all" ? requests : requests.filter((request) => request.status === activeFilter);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const page = Math.min(currentPage, totalPages);
    const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    // The reference closes the delete dialog with Escape.
    useEffect(() => {
        if (!deleteTarget) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setDeleteTarget(null);
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [deleteTarget]);

    function chooseFilter(key: string) {
        setActiveFilter(key);
        setCurrentPage(1);
    }

    function markStatus(id: string, status: RequestStatus) {
        setRequests((list) => list.map((request) => (request.id === id ? { ...request, status } : request)));
        toast.success(status === "done" ? "Request marked as done" : "Request canceled");
    }

    function confirmDelete() {
        if (!deleteTarget) return;
        setRequests((list) => list.filter((request) => request.id !== deleteTarget.id));
        setDeleteTarget(null);
        toast.success("Request deleted");
    }

    function countFor(key: string) {
        if (key === "all") return requests.length;
        return requests.filter((request) => request.status === key).length;
    }

    const summary =
        requests.length === 0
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
                {requests.length === 0 ? (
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
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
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
                                        const showDonor = (request.status === "inprogress" || request.status === "done") && request.donorName;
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
                                                        <div className="flex flex-col">
                                                            <span className="font-title text-body-md text-on-surface">{request.donorName}</span>
                                                            <span className="font-body text-label-sm text-on-surface-variant">{request.donorEmail}</span>
                                                        </div>
                                                    ) : (
                                                        <span className="font-body text-body-md text-on-surface-variant">—</span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4 align-middle">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {request.status === "inprogress" && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => markStatus(request.id, "done")}
                                                                    className="min-h-[32px] px-2.5 py-1 rounded-sm bg-success-container text-on-success-container hover:bg-success hover:text-on-success font-label text-label-sm transition-colors duration-state-change ease-state-change"
                                                                >
                                                                    Done
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => markStatus(request.id, "canceled")}
                                                                    className="min-h-[32px] px-2.5 py-1 rounded-sm bg-error-container text-on-error-container hover:bg-error hover:text-on-error font-label text-label-sm transition-colors duration-state-change ease-state-change"
                                                                >
                                                                    Cancel
                                                                </button>
                                                            </>
                                                        )}
                                                        <Link
                                                            href={`/donation-requests/${request.id}`}
                                                            title="View details"
                                                            aria-label={`View details for ${request.recipient}`}
                                                            className="min-h-[32px] min-w-[32px] px-2 rounded-sm border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface inline-flex items-center justify-center gap-1 font-label text-label-sm transition-colors duration-state-change ease-state-change"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                                            <span>View</span>
                                                        </Link>
                                                        <a
                                                            href={`#edit-${request.id}`}
                                                            title="Edit request"
                                                            aria-label={`Edit request for ${request.recipient}`}
                                                            className="min-h-[32px] min-w-[32px] p-1.5 rounded-sm border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </a>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget(request)}
                                                            title="Delete request"
                                                            aria-label={`Delete request for ${request.recipient}`}
                                                            className="min-h-[32px] min-w-[32px] p-1.5 rounded-sm border border-outline-variant bg-surface-container-lowest hover:bg-error-container text-on-surface-variant hover:text-on-error-container inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                    </div>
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
                                const showDonor = (request.status === "inprogress" || request.status === "done") && request.donorName;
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
                                                    <span className="font-title text-body-md text-on-surface">{request.donorName} ({request.donorEmail})</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant">
                                            {request.status === "inprogress" && (
                                                <div className="grid grid-cols-2 gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => markStatus(request.id, "done")}
                                                        className="min-h-[40px] px-3 py-2 rounded-sm bg-success-container text-on-success-container font-label text-label-sm flex items-center justify-center gap-1.5"
                                                    >
                                                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                        <span>Done</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => markStatus(request.id, "canceled")}
                                                        className="min-h-[40px] px-3 py-2 rounded-sm bg-error-container text-on-error-container font-label text-label-sm flex items-center justify-center gap-1.5"
                                                    >
                                                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                                                        <span>Cancel</span>
                                                    </button>
                                                </div>
                                            )}
                                            <div className="grid grid-cols-3 gap-2">
                                                <Link
                                                    href={`/donation-requests/${request.id}`}
                                                    className="min-h-[40px] px-3 py-2 rounded-sm border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-sm flex items-center justify-center gap-1.5"
                                                >
                                                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                                    <span>View</span>
                                                </Link>
                                                <a
                                                    href={`#edit-${request.id}`}
                                                    className="min-h-[40px] px-3 py-2 rounded-sm border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-sm flex items-center justify-center gap-1.5"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                                    <span>Edit</span>
                                                </a>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteTarget(request)}
                                                    className="min-h-[40px] px-3 py-2 rounded-sm border border-outline-variant bg-surface-container-lowest hover:bg-error-container text-error font-label text-label-sm flex items-center justify-center gap-1.5"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                    <span>Delete</span>
                                                </button>
                                            </div>
                                        </div>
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
                                onClick={() => setDeleteTarget(null)}
                                className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmDelete}
                                className="min-h-[40px] px-4 py-2 rounded bg-error hover:bg-primary text-on-error font-label text-label-lg transition-colors duration-state-change ease-state-change"
                            >
                                Delete Request
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
