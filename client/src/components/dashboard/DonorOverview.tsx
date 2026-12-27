"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Chart from "chart.js/auto";
import { toast } from "sonner";
import {
    ArrowRight,
    Calendar,
    Check,
    Droplets,
    Eye,
    MapPin,
    Pencil,
    Plus,
    Trash2,
    X,
} from "lucide-react";

type RequestStatus = "inprogress" | "pending" | "done" | "canceled";

type DonationRequest = {
    id: string;
    recipient: string;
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
    { id: "req-1", recipient: "Tariqul Hasan", district: "Dhaka", upazila: "Dhanmondi", bloodGroup: "A+", date: "Dec 23, 2026", time: "10:30 AM", status: "inprogress", donorName: "Dr. Farhana Kabir", donorEmail: "farhana@dropbuddy.org" },
    { id: "req-2", recipient: "Mehedi Hasan", district: "Chattogram", upazila: "Panchlaish", bloodGroup: "O+", date: "Dec 24, 2026", time: "02:00 PM", status: "pending", donorName: null, donorEmail: null },
    { id: "req-3", recipient: "Salma Akter", district: "Sylhet", upazila: "Zindabazar", bloodGroup: "B+", date: "Dec 19, 2026", time: "09:00 AM", status: "done", donorName: null, donorEmail: null },
];

const STATUS_SEGMENTS = [
    { label: "Done", value: 4, color: "#006D30", dotClass: "bg-success" },
    { label: "In Progress", value: 1, color: "#0069B3", dotClass: "bg-tertiary-container" },
    { label: "Pending", value: 2, color: "#9B4500", dotClass: "bg-warning" },
    { label: "Canceled", value: 1, color: "#BF0715", dotClass: "bg-error" },
];

const MONTHLY_ACTIVITY = [
    { month: "Jul", value: 1 },
    { month: "Aug", value: 0 },
    { month: "Sep", value: 2 },
    { month: "Oct", value: 1 },
    { month: "Nov", value: 1 },
    { month: "Dec", value: 3 },
];

const STATUS_STYLES: Record<RequestStatus, string> = {
    inprogress: "bg-tertiary-container text-on-tertiary-container",
    pending: "bg-warning-container text-on-warning-container",
    done: "bg-success-container text-on-success-container",
    canceled: "bg-error-container text-on-error-container",
};

const STATUS_LABELS: Record<RequestStatus, string> = {
    inprogress: "In Progress",
    pending: "Pending",
    done: "Done",
    canceled: "Canceled",
};

function StatusBadge({ status }: { status: RequestStatus }) {
    return (
        <span className={`inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full font-label text-label-sm ${STATUS_STYLES[status]}`}>
            {STATUS_LABELS[status]}
        </span>
    );
}

// Chart.js versions of the reference's donor dashboard charts (AP-22) —
// same data, colours and options as the Stitch reference.
function StatusDonut() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvasRef.current) return;
        const chart = new Chart(canvasRef.current, {
            type: "doughnut",
            data: {
                labels: STATUS_SEGMENTS.map((segment) => segment.label),
                datasets: [
                    {
                        data: STATUS_SEGMENTS.map((segment) => segment.value),
                        backgroundColor: STATUS_SEGMENTS.map((segment) => segment.color),
                        borderColor: "#FFFFFF",
                        borderWidth: 2,
                        hoverOffset: 4,
                    },
                ],
            },
            options: {
                animation: false,
                responsive: true,
                maintainAspectRatio: false,
                cutout: "66%",
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: "#213145",
                        titleColor: "#EAF1FF",
                        bodyColor: "#EAF1FF",
                        padding: 10,
                        cornerRadius: 8,
                    },
                },
            },
        });
        return () => chart.destroy();
    }, []);

    return (
        <canvas
            ref={canvasRef}
            role="img"
            aria-label="Requests by status doughnut chart"
            className="h-full w-full"
        />
    );
}

function MonthlyBars() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvasRef.current) return;
        const chart = new Chart(canvasRef.current, {
            type: "bar",
            data: {
                labels: MONTHLY_ACTIVITY.map((entry) => entry.month),
                datasets: [
                    {
                        label: "Requests",
                        data: MONTHLY_ACTIVITY.map((entry) => entry.value),
                        backgroundColor: "#C81E1E",
                        hoverBackgroundColor: "#A1000C",
                        borderRadius: 6,
                        barThickness: 24,
                    },
                ],
            },
            options: {
                animation: false,
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: "#213145",
                        titleColor: "#EAF1FF",
                        bodyColor: "#EAF1FF",
                        padding: 10,
                        cornerRadius: 8,
                    },
                },
                scales: {
                    x: {
                        grid: { display: false },
                        border: { display: false },
                        ticks: {
                            color: "#38485D",
                            font: { family: "Instrument Sans", size: 12 },
                        },
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            color: "#38485D",
                            font: { family: "Instrument Sans", size: 12 },
                        },
                        grid: { color: "#EFF4FF" },
                        border: { display: false },
                    },
                },
            },
        });
        return () => chart.destroy();
    }, []);

    return (
        <div className="relative h-40 w-full min-w-0">
            <canvas
                ref={canvasRef}
                role="img"
                aria-label="Monthly request activity bar chart"
                className="h-full w-full"
            />
        </div>
    );
}

export function DonorOverview() {
    const [requests, setRequests] = useState<DonationRequest[]>(INITIAL_REQUESTS);
    const [deleteTarget, setDeleteTarget] = useState<DonationRequest | null>(null);

    const visible = requests.slice(0, 3);

    // The reference closes the delete dialog with Escape.
    useEffect(() => {
        if (!deleteTarget) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setDeleteTarget(null);
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [deleteTarget]);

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

    return (
        <>
            {/* Personalized Welcome Section */}
            <section aria-label="Welcome banner" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">Welcome back, Nadia Rahman</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Review your recent blood donation requests, monitor donor responses, and update active statuses.
                    </p>
                </div>

                <Link
                    href="/dashboard/create-donation-request"
                    className="min-h-[44px] px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Create Request</span>
                </Link>
            </section>

            {/* Compact Visual Activity Summary */}
            <section aria-label="Donor activity summary" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-w-0">
                {/* Requests by Status (Doughnut) */}
                <div className="lg:col-span-5 min-w-0 overflow-hidden bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-0.5 min-w-0">
                            <h2 className="font-title text-title-md text-on-surface">Requests by Status</h2>
                            <p className="font-body text-label-sm text-on-surface-variant">Your donation request breakdown</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label text-label-sm shrink-0">Sample preview</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 min-w-0">
                        <div className="relative h-40 w-full max-w-[180px] mx-auto min-w-0">
                            <StatusDonut />
                        </div>

                        <ul className="flex flex-col gap-2.5 min-w-0">
                            {STATUS_SEGMENTS.map((segment) => (
                                <li key={segment.label} className="flex items-center justify-between gap-2">
                                    <span className="flex items-center gap-2 font-body text-body-md text-on-surface">
                                        <span className={`w-2.5 h-2.5 rounded-full ${segment.dotClass} shrink-0`} />
                                        <span>{segment.label}</span>
                                    </span>
                                    <span className="font-mono text-mono-md text-on-surface tabular-nums">{segment.value}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Monthly Request Activity (Bar) */}
                <div className="lg:col-span-7 min-w-0 overflow-hidden bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-0.5 min-w-0">
                            <h2 className="font-title text-title-md text-on-surface">Monthly Request Activity</h2>
                            <p className="font-body text-label-sm text-on-surface-variant">Requests created over the last 6 months</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label text-label-sm shrink-0">Jul – Dec</span>
                    </div>

                    <MonthlyBars />
                </div>
            </section>

            {/* Recent Donation Requests Section (Up to 3 requests) */}
            <section aria-label="Recent donation requests" className="flex flex-col gap-4 min-w-0">
                <div className="flex items-center justify-between gap-4">
                    <div className="flex flex-col gap-0.5 min-w-0">
                        <h2 className="font-title text-title-lg text-on-surface">Recent Donation Requests</h2>
                        <p className="font-body text-body-md text-on-surface-variant">Showing your latest 3 blood donation requests</p>
                    </div>
                </div>

                {visible.length === 0 ? (
                    /* Empty State (shown only if all requests are deleted) */
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-8 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                            <Droplets className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <p className="font-title text-title-md text-on-surface">No recent donation requests</p>
                        <p className="font-body text-body-md text-on-surface-variant max-w-sm">You have no active or recent donation requests yet.</p>
                    </div>
                ) : (
                    <>
                        {/* Desktop Compact Table (xl and up) */}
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
                                        const showDonor = request.status === "inprogress" && request.donorName;
                                        return (
                                            <tr key={request.id} className="hover:bg-surface-container-low transition-colors duration-state-change ease-state-change">
                                                <td className="px-5 py-4 align-middle">
                                                    <div className="flex flex-col">
                                                        <span className="font-title text-title-md text-on-surface">{request.recipient}</span>
                                                        <span className="font-body text-body-md text-on-surface-variant flex items-center gap-1 mt-0.5">
                                                            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                                            <span>{request.district}, {request.upazila}</span>
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 align-middle">
                                                    <span className="inline-flex items-center justify-center min-w-[40px] px-2.5 py-1 rounded bg-primary-tint text-primary font-mono text-mono-md">{request.bloodGroup}</span>
                                                </td>
                                                <td className="px-4 py-4 align-middle">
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
                                const showDonor = request.status === "inprogress" && request.donorName;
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
                                                            <span>{request.district}, {request.upazila}</span>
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

                {/* View My All Requests Action */}
                <div className="flex justify-center sm:justify-end pt-2">
                    <Link
                        href="/dashboard/my-donation-requests"
                        className="min-h-[44px] px-5 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        <span>View My All Requests</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </Link>
                </div>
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
