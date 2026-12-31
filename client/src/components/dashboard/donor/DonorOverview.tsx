"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Chart from "chart.js/auto";
import {
    AlertCircle,
    ArrowRight,
    Calendar,
    Droplets,
    Eye,
    Loader2,
    MapPin,
    Plus,
    RefreshCw,
} from "lucide-react";
import { useSession } from "@/app/lib/auth-client";
import { apiRequestPaginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { StatusBadge, type RequestStatus } from "./StatusBadge";
import { ActionsMenu, type ActionItem } from "../ActionsMenu";

// Raw shape returned by GET /api/v1/requests/mine (see the backend model).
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
    createdAt: string;
    updatedAt: string;
};

// Display shape mapped from the backend record.
type DonationRequest = {
    id: string;
    recipient: string;
    district: string;
    upazila: string;
    bloodGroup: string;
    date: string;
    time: string;
    status: RequestStatus;
    assigned: boolean;
    createdAt: string;
};

type StatusSegment = {
    label: string;
    value: number;
    color: string;
    dotClass: string;
};

type MonthlyActivityEntry = {
    month: string;
    value: number;
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function mapRequest(item: BackendDonationRequest): DonationRequest {
    const formatted = formatDateTime(item.donationDate);
    const [datePart = formatted, timePart = ""] = formatted.split(" • ");
    return {
        id: item._id,
        recipient: item.recipientName,
        district: item.district,
        upazila: item.upazila,
        bloodGroup: item.bloodGroup,
        date: datePart,
        time: timePart,
        status: item.status,
        // The backend has no donor identity; `confirmedById` only tells
        // whether a request was confirmed (assigned) by someone else.
        assigned: Boolean(item.confirmedById) && (item.status === "inprogress" || item.status === "done"),
        createdAt: item.createdAt,
    };
}

// Last six calendar months (including zero-count months), oldest first.
function computeMonthlyActivity(requests: DonationRequest[]): MonthlyActivityEntry[] {
    const now = new Date();
    const buckets: { key: string; label: string; value: number }[] = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTH_NAMES[d.getMonth()], value: 0 });
    }
    for (const request of requests) {
        const d = new Date(request.createdAt);
        const bucket = buckets.find((b) => b.key === `${d.getFullYear()}-${d.getMonth()}`);
        if (bucket) bucket.value += 1;
    }
    return buckets.map((b) => ({ month: b.label, value: b.value }));
}

// Chart.js versions of the reference's donor dashboard charts (AP-22) —
// same design, colours and options as the Stitch reference, fed from props.
function StatusDonut({ segments }: { segments: StatusSegment[] }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvasRef.current) return;
        const chart = new Chart(canvasRef.current, {
            type: "doughnut",
            data: {
                labels: segments.map((segment) => segment.label),
                datasets: [
                    {
                        data: segments.map((segment) => segment.value),
                        backgroundColor: segments.map((segment) => segment.color),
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
    }, [segments]);

    return (
        <canvas
            ref={canvasRef}
            role="img"
            aria-label="Requests by status doughnut chart"
            className="h-full w-full"
        />
    );
}

function MonthlyBars({ entries }: { entries: MonthlyActivityEntry[] }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvasRef.current) return;
        const chart = new Chart(canvasRef.current, {
            type: "bar",
            data: {
                labels: entries.map((entry) => entry.month),
                datasets: [
                    {
                        label: "Requests",
                        data: entries.map((entry) => entry.value),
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
    }, [entries]);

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
    const { data: session } = useSession();
    const userName = session?.user?.name;
    const [requests, setRequests] = useState<DonationRequest[]>([]);
    const [total, setTotal] = useState(0);
    const [monthlyActivity, setMonthlyActivity] = useState<MonthlyActivityEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/mine?page=1&limit=100")
            .then(({ data, pagination }) => {
                if (cancelled) return;
                const mapped = data.map(mapRequest);
                setRequests(mapped);
                setTotal(pagination.total);
                setMonthlyActivity(computeMonthlyActivity(mapped));
            })
            .catch((err) => {
                if (cancelled) return;
                setRequests([]);
                setError(err instanceof Error ? err.message : "Could not load your donation requests.");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [retryKey]);

    const doneCount = requests.filter((request) => request.status === "done").length;
    const inProgressCount = requests.filter((request) => request.status === "inprogress").length;
    const pendingCount = requests.filter((request) => request.status === "pending").length;
    const canceledCount = requests.filter((request) => request.status === "canceled").length;

    const STATUS_SEGMENTS: StatusSegment[] = [
        { label: "Done", value: doneCount, color: "#006D30", dotClass: "bg-success" },
        { label: "In Progress", value: inProgressCount, color: "#0069B3", dotClass: "bg-tertiary-container" },
        { label: "Pending", value: pendingCount, color: "#9B4500", dotClass: "bg-warning" },
        { label: "Canceled", value: canceledCount, color: "#BF0715", dotClass: "bg-error" },
    ];

    const visible = requests.slice(0, 3);

    function actionsFor(request: DonationRequest) {
        // Only navigation remains; status-change/delete behaviour that used
        // to mutate local mock state was removed (no mutation APIs here).
        const items: ActionItem[] = [
            { label: "View", icon: Eye, href: `/donation-requests/${request.id}` },
        ];
        return <ActionsMenu label={`Actions for ${request.recipient}`} items={items} />;
    }

    function reload() {
        setLoading(true);
        setError(null);
        setRetryKey((key) => key + 1);
    }

    return (
        <>
            {/* Personalized Welcome Section */}
            <section aria-label="Welcome banner" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">Welcome back{userName ? `, ${userName}` : ""}</h1>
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

            {loading ? (
                <section aria-label="Loading requests" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
                    <p className="font-body text-body-md text-on-surface-variant">Loading your donation requests...</p>
                </section>
            ) : error ? (
                <section aria-label="Error loading requests" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-12 h-12 rounded bg-error-container text-on-error-container flex items-center justify-center">
                        <AlertCircle className="w-6 h-6" aria-hidden="true" />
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
                </section>
            ) : (
                <>
                    {/* Compact Visual Activity Summary */}
                    <section aria-label="Donor activity summary" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-w-0">
                        {/* Requests by Status (Doughnut) */}
                        <div className="lg:col-span-5 min-w-0 overflow-hidden bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex flex-col gap-0.5 min-w-0">
                                    <h2 className="font-title text-title-md text-on-surface">Requests by Status</h2>
                                    <p className="font-body text-label-sm text-on-surface-variant">Your donation request breakdown</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 min-w-0">
                                <div className="relative h-40 w-full max-w-[180px] mx-auto min-w-0">
                                    <StatusDonut segments={STATUS_SEGMENTS} />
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
                                <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label text-label-sm shrink-0">
                                    {monthlyActivity[0].month} – {monthlyActivity[monthlyActivity.length - 1].month}
                                </span>
                            </div>

                            <MonthlyBars entries={monthlyActivity} />
                        </div>
                    </section>

                    {/* Recent Donation Requests Section (Up to 3 requests) */}
                    <section aria-label="Recent donation requests" className="flex flex-col gap-4 min-w-0">
                        <div className="flex items-center justify-between gap-4">
                            <div className="flex flex-col gap-0.5 min-w-0">
                                <h2 className="font-title text-title-lg text-on-surface">Recent Donation Requests</h2>
                                <p className="font-body text-body-md text-on-surface-variant">Showing your latest 3 of {total} requests</p>
                            </div>
                        </div>

                        {visible.length === 0 ? (
                            /* Empty State (user has no requests) */
                            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-8 flex flex-col items-center justify-center text-center gap-3">
                                <div className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                                    <Droplets className="w-5 h-5" aria-hidden="true" />
                                </div>
                                <p className="font-title text-title-md text-on-surface">No recent donation requests</p>
                                <p className="font-body text-body-md text-on-surface-variant max-w-sm">You have no donation requests yet.</p>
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
                                                const showDonor = request.assigned;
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
                                                                    <span className="font-title text-body-md text-on-surface">Assigned</span>
                                                                    <span className="font-body text-label-sm text-on-surface-variant">Donor confirmed</span>
                                                                </div>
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
                                        const showDonor = request.assigned;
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
                </>
            )}
        </>
    );
}
