"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    ArrowLeft,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Eye,
    FilterX,
    Pencil,
    Trash2,
    X,
} from "lucide-react";
import { StatusBadge, type RequestStatus } from "../donor/StatusBadge";

type DonationRequest = {
    id: string;
    recipient: string;
    hospital: string;
    district: string;
    upazila: string;
    requesterName: string;
    requesterEmail: string;
    bloodGroup: string;
    date: string;
    time: string;
    status: RequestStatus;
};

const INITIAL_REQUESTS: DonationRequest[] = [
    { id: "req-1", recipient: "Tariqul Hasan", hospital: "Square Hospital", district: "Dhaka", upazila: "Dhanmondi", requesterName: "Nadia Rahman", requesterEmail: "nadia.rahman@dropbuddy.org", bloodGroup: "A+", date: "Dec 23, 2026", time: "10:30 AM", status: "inprogress" },
    { id: "req-2", recipient: "Mehedi Hasan", hospital: "Chattogram Medical College", district: "Chattogram", upazila: "Panchlaish", requesterName: "Dr. Farhana Kabir", requesterEmail: "farhana.k@dropbuddy.org", bloodGroup: "O+", date: "Dec 24, 2026", time: "02:00 PM", status: "pending" },
    { id: "req-3", recipient: "Nusrat Jahan", hospital: "Evercare Hospital", district: "Dhaka", upazila: "Bashundhara", requesterName: "Rafiqul Islam", requesterEmail: "rafiqul.i@dropbuddy.org", bloodGroup: "AB+", date: "Dec 25, 2026", time: "11:15 AM", status: "inprogress" },
    { id: "req-4", recipient: "Salma Akter", hospital: "Sylhet MAG Osmani Medical", district: "Sylhet", upazila: "Zindabazar", requesterName: "Imran Chowdhury", requesterEmail: "imran.c@dropbuddy.org", bloodGroup: "B+", date: "Dec 19, 2026", time: "09:00 AM", status: "done" },
    { id: "req-5", recipient: "Kamrul Islam", hospital: "Rajshahi Medical College", district: "Rajshahi", upazila: "Boalia", requesterName: "Kamrul Islam", requesterEmail: "kamrul.i@dropbuddy.org", bloodGroup: "O-", date: "Dec 26, 2026", time: "04:00 PM", status: "pending" },
    { id: "req-6", recipient: "Sadia Afrin", hospital: "Khulna City Medical", district: "Khulna", upazila: "Sonadanga", requesterName: "Sadia Afrin", requesterEmail: "sadia.a@dropbuddy.org", bloodGroup: "A-", date: "Dec 15, 2026", time: "01:30 PM", status: "done" },
    { id: "req-7", recipient: "Mahmudul Haque", hospital: "Sher-e-Bangla Medical", district: "Barishal", upazila: "Kotwali", requesterName: "Mahmudul Haque", requesterEmail: "mahmudul.h@dropbuddy.org", bloodGroup: "B-", date: "Dec 12, 2026", time: "08:45 AM", status: "canceled" },
    { id: "req-8", recipient: "Arifur Rahman", hospital: "United Hospital", district: "Dhaka", upazila: "Gulshan", requesterName: "Nadia Rahman", requesterEmail: "nadia.rahman@dropbuddy.org", bloodGroup: "O+", date: "Dec 27, 2026", time: "03:15 PM", status: "pending" },
];

const FILTERS: { key: string; label: string }[] = [
    { key: "all", label: "All" },
    { key: "pending", label: "Pending" },
    { key: "inprogress", label: "In Progress" },
    { key: "done", label: "Done" },
    { key: "canceled", label: "Canceled" },
];

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const PAGE_SIZE = 5;

function statusLabel(status: RequestStatus) {
    if (status === "inprogress") return "In Progress";
    if (status === "done") return "Done";
    if (status === "canceled") return "Canceled";
    return "Pending";
}

export function AdminAllBloodRequests() {
    const [requests, setRequests] = useState<DonationRequest[]>(INITIAL_REQUESTS);
    const [activeFilter, setActiveFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ recipient: "", hospital: "", bloodGroup: "A+", status: "pending" as RequestStatus });
    const [feedback, setFeedback] = useState<string | null>(null);

    const filtered = activeFilter === "all" ? requests : requests.filter((request) => request.status === activeFilter);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const page = Math.min(currentPage, totalPages);
    const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const editTarget = editingId ? requests.find((request) => request.id === editingId) ?? null : null;
    const deleteTarget = deletingId ? requests.find((request) => request.id === deletingId) ?? null : null;

    function chooseFilter(key: string) {
        setActiveFilter(key);
        setCurrentPage(1);
    }

    function countFor(key: string) {
        if (key === "all") return requests.length;
        return requests.filter((request) => request.status === key).length;
    }

    function announce(message: string) {
        setFeedback(message);
        toast.success(message);
    }

    function markDone(request: DonationRequest) {
        setRequests((list) => list.map((item) => (item.id === request.id ? { ...item, status: "done" as RequestStatus } : item)));
        announce(`Marked ${request.recipient}'s request as Done.`);
    }

    function openEdit(request: DonationRequest) {
        setEditForm({ recipient: request.recipient, hospital: request.hospital, bloodGroup: request.bloodGroup, status: request.status });
        setEditingId(request.id);
    }

    function saveEdit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!editingId) return;
        const recipient = editForm.recipient.trim();
        const hospital = editForm.hospital.trim();
        if (!recipient || !hospital) return;
        setRequests((list) =>
            list.map((item) => (item.id === editingId ? { ...item, recipient, hospital, bloodGroup: editForm.bloodGroup, status: editForm.status } : item)),
        );
        setEditingId(null);
        announce(`Updated request for ${recipient}.`);
    }

    function confirmDelete() {
        if (!deleteTarget) return;
        setRequests((list) => list.filter((item) => item.id !== deleteTarget.id));
        setDeletingId(null);
        announce(`Deleted request for ${deleteTarget.recipient}.`);
    }

    // Both dialogs close with Escape (same pattern as the donor/volunteer pages).
    useEffect(() => {
        if (!editingId && !deletingId) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setEditingId(null);
                setDeletingId(null);
            }
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [editingId, deletingId]);

    const summary =
        filtered.length === 0
            ? "Showing 0 requests"
            : `Showing ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + visible.length} of ${filtered.length} request${filtered.length === 1 ? "" : "s"}`;

    function actionsFor(request: DonationRequest) {
        return (
            <>
                {request.status === "inprogress" && (
                    <button
                        type="button"
                        onClick={() => markDone(request)}
                        className="min-h-[34px] px-2.5 py-1.5 rounded bg-secondary text-on-secondary hover:bg-secondary/90 font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                    >
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Done</span>
                    </button>
                )}
                <Link
                    href={`/donation-requests/${request.id}`}
                    className="min-h-[34px] px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                >
                    <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>View</span>
                </Link>
                <button
                    type="button"
                    onClick={() => openEdit(request)}
                    className="min-h-[34px] px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                >
                    <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Edit</span>
                </button>
                <button
                    type="button"
                    onClick={() => setDeletingId(request.id)}
                    className="min-h-[34px] px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-error-container hover:text-on-error-container hover:border-error-container text-error font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap transition-colors duration-state-change ease-state-change"
                >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Delete</span>
                </button>
            </>
        );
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
                                            <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Requester</th>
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
                                                            {request.hospital} • {request.district}
                                                        </p>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4">
                                                    <div className="min-w-0">
                                                        <p className="font-body text-body-md text-on-surface truncate">{request.requesterName}</p>
                                                        <p className="font-body text-label-sm text-on-surface-variant truncate">{request.requesterEmail}</p>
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
                                                    <div className="flex flex-wrap items-center justify-end gap-1.5">{actionsFor(request)}</div>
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
                                            <div className="flex flex-col">
                                                <span className="font-body text-label-sm text-on-surface-variant">Requester: {request.requesterName}</span>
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

            {/* Edit Request Modal (Admin Only) */}
            {editTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => setEditingId(null)} />
                    <div className="relative z-10 w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex flex-col gap-1">
                                <h3 id="edit-modal-title" className="font-title text-title-lg text-on-surface">Edit Blood Request</h3>
                                <p className="font-body text-body-md text-on-surface-variant">Update recipient details, hospital, or status.</p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close edit dialog"
                                onClick={() => setEditingId(null)}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low"
                            >
                                <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>

                        <form onSubmit={saveEdit} className="flex flex-col gap-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Recipient Name</span>
                                    <input
                                        id="edit-recipient"
                                        type="text"
                                        required
                                        value={editForm.recipient}
                                        onChange={(event) => setEditForm((form) => ({ ...form, recipient: event.target.value }))}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                                    />
                                </label>
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Hospital Name</span>
                                    <input
                                        id="edit-hospital"
                                        type="text"
                                        required
                                        value={editForm.hospital}
                                        onChange={(event) => setEditForm((form) => ({ ...form, hospital: event.target.value }))}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                                    />
                                </label>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Blood Group</span>
                                    <select
                                        id="edit-blood"
                                        value={editForm.bloodGroup}
                                        onChange={(event) => setEditForm((form) => ({ ...form, bloodGroup: event.target.value }))}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                                    >
                                        {BLOOD_GROUPS.map((group) => (
                                            <option key={group} value={group}>{group}</option>
                                        ))}
                                    </select>
                                </label>
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Request Status</span>
                                    <select
                                        id="edit-status"
                                        value={editForm.status}
                                        onChange={(event) => setEditForm((form) => ({ ...form, status: event.target.value as RequestStatus }))}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                                    >
                                        <option value="pending">Pending</option>
                                        <option value="inprogress">In Progress</option>
                                        <option value="done">Done</option>
                                        <option value="canceled">Canceled</option>
                                    </select>
                                </label>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="min-h-[40px] px-4 py-2 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change"
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal (Admin Only) */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => setDeletingId(null)} />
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
                                onClick={() => setDeletingId(null)}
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
