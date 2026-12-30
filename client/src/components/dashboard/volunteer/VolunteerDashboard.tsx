"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Chart from "chart.js/auto";
import {
    AlertCircle,
    ArrowRight,
    CheckCircle2,
    Clock,
    Droplets,
    Loader2,
    RefreshCw,
    X,
} from "lucide-react";
import { useSession } from "@/app/lib/auth-client";
import { apiRequestPaginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { RequestStatus } from "../donor/StatusBadge";

type Range = "daily" | "weekly" | "monthly";

// Raw shape returned by GET /api/v1/requests/manage (see the backend model).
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

type StatusSegment = {
    label: string;
    value: number;
    color: string;
    dotClass: string;
};

type ActivityEntry = {
    label: string;
    requests: number;
    done: number;
};

const TIMEFRAMES: { key: Range; label: string }[] = [
    { key: "daily", label: "Daily" },
    { key: "weekly", label: "Weekly" },
    { key: "monthly", label: "Monthly" },
];

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Chart.js versions of the reference's volunteer dashboard charts (AP-22) —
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
            aria-label="Donation request status doughnut chart"
            className="h-full w-full"
        />
    );
}

function ActivityBars({ entries }: { entries: ActivityEntry[] }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvasRef.current) return;
        const chart = new Chart(canvasRef.current, {
            type: "bar",
            data: {
                labels: entries.map((entry) => entry.label),
                datasets: [
                    {
                        label: "Requests",
                        data: entries.map((entry) => entry.requests),
                        backgroundColor: "#C81E1E",
                        hoverBackgroundColor: "#A1000C",
                        borderRadius: 5,
                        barThickness: 16,
                    },
                    {
                        label: "Completed",
                        data: entries.map((entry) => entry.done),
                        backgroundColor: "#006D30",
                        hoverBackgroundColor: "#005023",
                        borderRadius: 5,
                        barThickness: 16,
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
        <canvas
            ref={canvasRef}
            role="img"
            aria-label="Donation request activity bar chart"
            className="h-full w-full"
        />
    );
}

// --- Activity bucketing helpers (based on createdAt only) ---

function periodKeyFor(range: Range, date: Date): string {
    if (range === "daily") {
        return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    }
    if (range === "weekly") {
        // Calendar weeks start on Monday.
        const dow = (date.getDay() + 6) % 7;
        const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - dow);
        return `${monday.getFullYear()}-${monday.getMonth()}-${monday.getDate()}`;
    }
    return `${date.getFullYear()}-${date.getMonth()}`;
}

function buildActivityPeriods(range: Range): { key: string; label: string }[] {
    const periods: { key: string; label: string }[] = [];
    if (range === "daily") {
        const now = new Date();
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            periods.push({
                key: periodKeyFor(range, d),
                label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
            });
        }
    } else if (range === "weekly") {
        const now = new Date();
        const dow = (now.getDay() + 6) % 7;
        const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow);
        for (let i = 3; i >= 0; i--) {
            const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - i * 7);
            periods.push({
                key: periodKeyFor(range, d),
                label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
            });
        }
    } else {
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            periods.push({ key: periodKeyFor(range, d), label: MONTH_NAMES[d.getMonth()] });
        }
    }
    return periods;
}

function computeActivity(requests: BackendDonationRequest[], range: Range): ActivityEntry[] {
    const periods = buildActivityPeriods(range);
    const counts = periods.map(() => ({ requests: 0, done: 0 }));
    for (const request of requests) {
        const date = new Date(request.createdAt);
        const key = periodKeyFor(range, date);
        const index = periods.findIndex((p) => p.key === key);
        if (index === -1) continue;
        counts[index].requests += 1;
        if (request.status === "done") counts[index].done += 1;
    }
    return periods.map((p, i) => ({ label: p.label, requests: counts[i].requests, done: counts[i].done }));
}

function timeAgo(iso: string): string {
    const then = new Date(iso).getTime();
    const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (seconds < 60) return "just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
}

function statusLabel(status: RequestStatus): string {
    if (status === "inprogress") return "In Progress";
    if (status === "done") return "Done";
    if (status === "canceled") return "Canceled";
    return "Pending";
}

function statusPillClass(status: RequestStatus): string {
    if (status === "pending") return "bg-warning-container text-on-warning-container";
    if (status === "inprogress") return "bg-tertiary-container text-on-tertiary-container";
    if (status === "done") return "bg-success-container text-on-success-container";
    return "bg-error-container text-on-error-container";
}

function recentItemIcon(status: RequestStatus) {
    if (status === "pending") return Droplets;
    if (status === "inprogress") return Clock;
    if (status === "done") return CheckCircle2;
    return X;
}

function recentItemIconClass(status: RequestStatus): string {
    if (status === "pending") return "bg-primary-tint text-primary";
    if (status === "inprogress") return "bg-tertiary-container text-on-tertiary-container";
    if (status === "done") return "bg-success-container text-on-success-container";
    return "bg-error-container text-on-error-container";
}

export function VolunteerDashboard() {
    const { data: session } = useSession();
    const userName = session?.user?.name;
    const [requests, setRequests] = useState<BackendDonationRequest[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [retryKey, setRetryKey] = useState(0);
    const [range, setRange] = useState<Range>("monthly");

    useEffect(() => {
        let cancelled = false;
        apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=100")
            .then(({ data, pagination }) => {
                if (cancelled) return;
                setRequests(data);
                setTotal(pagination.total);
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err instanceof Error ? err.message : "Could not load volunteer requests.");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [retryKey]);

    function reload() {
        setLoading(true);
        setError(null);
        setRetryKey((key) => key + 1);
    }

    const pendingCount = requests.filter((request) => request.status === "pending").length;
    const inProgressCount = requests.filter((request) => request.status === "inprogress").length;
    const doneCount = requests.filter((request) => request.status === "done").length;
    const canceledCount = requests.filter((request) => request.status === "canceled").length;

    const STATUS_SEGMENTS: StatusSegment[] = [
        { label: "Done", value: doneCount, color: "#006D30", dotClass: "bg-success" },
        { label: "In Progress", value: inProgressCount, color: "#0069B3", dotClass: "bg-tertiary-container" },
        { label: "Pending", value: pendingCount, color: "#9B4500", dotClass: "bg-warning" },
        { label: "Canceled", value: canceledCount, color: "#BF0715", dotClass: "bg-error" },
    ];

    const summaryCards = [
        {
            label: "Total Blood Requests",
            value: total,
            icon: Droplets,
            iconClass: "bg-tertiary-container text-on-tertiary-container",
            note: "Across all statuses",
            pill: "Live",
            pillClass: "bg-success-container text-on-success-container tabular-nums",
        },
        {
            label: "Pending Requests",
            value: pendingCount,
            icon: Clock,
            iconClass: "bg-primary-tint text-primary",
            note: "Awaiting volunteer follow-up",
            pill: "Live",
            pillClass: "bg-success-container text-on-success-container tabular-nums",
        },
        {
            label: "In Progress Requests",
            value: inProgressCount,
            icon: CheckCircle2,
            iconClass: "bg-tertiary-container text-on-tertiary-container",
            note: "Being processed",
            pill: "Live",
            pillClass: "bg-success-container text-on-success-container tabular-nums",
        },
    ];

    const recentRequests = requests.slice(0, 3);

    return (
        <>
            {/* Personalized Welcome Message */}
            <section aria-label="Welcome banner" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg text-on-surface text-balance">Welcome back{userName ? `, ${userName}` : ""}</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">Coordinate incoming blood donation requests and track fulfillment progress across DropBuddy.</p>
                </div>
            </section>

            {loading ? (
                <section aria-label="Loading requests" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
                    <p className="font-body text-body-md text-on-surface-variant">Loading your managed requests...</p>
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
                        className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change"
                    >
                        <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Retry</span>
                    </button>
                </section>
            ) : (
                <>
                    {/* Three Summary Statistic Cards (Read-only metrics, no admin controls) */}
                    <section aria-label="Platform summary statistics" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                        {summaryCards.map(({ label, value, icon: Icon, iconClass, note, pill, pillClass }) => (
                            <article key={label} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex flex-col gap-1">
                                        <p className="font-label text-label-lg text-on-surface-variant">{label}</p>
                                        <p className="font-display text-headline-lg text-on-surface tabular-nums">{value}</p>
                                    </div>
                                    <div className={`w-11 h-11 rounded-md flex items-center justify-center shrink-0 ${iconClass}`}>
                                        <Icon className="w-5 h-5" aria-hidden="true" />
                                    </div>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                                    <span className="font-body text-label-sm text-on-surface-variant truncate">{note}</span>
                                    <span className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${pillClass}`}>{pill}</span>
                                </div>
                            </article>
                        ))}
                    </section>

                    {/* Visual Charts Row (Donation Request Statistics & Activity) */}
                    <section aria-label="Volunteer donation request analytics" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-w-0">
                        {/* Chart 1: Donation Request Statuses (Doughnut) */}
                        <div className="lg:col-span-5 min-w-0 overflow-hidden bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex flex-col gap-0.5 min-w-0">
                                    <h2 className="font-title text-title-md text-on-surface">Donation Request Status</h2>
                                    <p className="font-body text-label-sm text-on-surface-variant">Current request distribution</p>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label text-label-sm shrink-0">{total} total</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 min-w-0">
                                <div className="relative h-44 w-full max-w-[180px] mx-auto overflow-hidden">
                                    <StatusDonut segments={STATUS_SEGMENTS} />
                                </div>

                                <ul className="flex flex-col gap-2.5 min-w-0">
                                    {STATUS_SEGMENTS.map((segment) => (
                                        <li key={segment.label} className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-2 font-body text-body-md text-on-surface">
                                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${segment.dotClass}`} aria-hidden="true" />
                                                <span>{segment.label}</span>
                                            </span>
                                            <span className="font-mono text-mono-md text-on-surface tabular-nums">{segment.value}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        {/* Chart 2: Donation Request Activity (Daily / Weekly / Monthly Bar Chart) */}
                        <div className="lg:col-span-7 min-w-0 overflow-hidden bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                <div className="flex flex-col gap-0.5 min-w-0">
                                    <h2 className="font-title text-title-md text-on-surface">Donation Request Activity</h2>
                                    <p className="font-body text-label-sm text-on-surface-variant">Incoming requests vs. completed donations</p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <div role="tablist" aria-label="Chart timeframe" className="inline-flex rounded-sm border border-outline-variant bg-surface-container-low p-0.5">
                                        {TIMEFRAMES.map(({ key, label }) => {
                                            const isActive = range === key;
                                            return (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={isActive}
                                                    onClick={() => setRange(key)}
                                                    className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors ${
                                                        isActive
                                                            ? "bg-surface-container-lowest text-primary border border-outline-variant"
                                                            : "text-on-surface-variant hover:text-on-surface"
                                                    }`}
                                                >
                                                    {label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-4">
                                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
                                    <span className="w-2.5 h-2.5 rounded-sm bg-primary-container shrink-0" />
                                    <span>Requests</span>
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
                                    <span className="w-2.5 h-2.5 rounded-sm bg-success shrink-0" />
                                    <span>Completed</span>
                                </span>
                            </div>

                            <div className="relative h-44 w-full min-w-0">
                                <ActivityBars entries={computeActivity(requests, range)} />
                            </div>
                        </div>
                    </section>

                    {/* Recent Blood Request Updates (Volunteer Action Queue) */}
                    <section aria-label="Recent donation request activity" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-outline-variant">
                            <div className="flex flex-col gap-0.5">
                                <h2 className="font-title text-title-lg text-on-surface">Recent Blood Request Updates</h2>
                                <p className="font-body text-body-md text-on-surface-variant">Requests requiring volunteer status follow-up or verification</p>
                            </div>
                            <Link
                                href="/dashboard/volunteer/all-blood-requests"
                                className="font-label text-label-lg text-primary hover:underline inline-flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                            >
                                <span>Manage request statuses</span>
                                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                            </Link>
                        </div>

                        {recentRequests.length === 0 ? (
                            <div className="py-6 text-center">
                                <p className="font-body text-body-md text-on-surface-variant">No requests to display.</p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-outline-variant">
                                {recentRequests.map((request) => {
                                    const Icon = recentItemIcon(request.status);
                                    return (
                                        <li key={request._id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                            <div className="flex items-start gap-3 min-w-0">
                                                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${recentItemIconClass(request.status)}`}>
                                                    <Icon className="w-4 h-4" aria-hidden="true" />
                                                </div>
                                                <div className="min-w-0 flex flex-col gap-0.5">
                                                    <p className="font-title text-body-md text-on-surface">{request.bloodGroup} blood request for {request.hospital}, {request.district}</p>
                                                    <p className="font-body text-label-sm text-on-surface-variant">Recipient: {request.recipientName} • Scheduled {formatDateTime(request.donationDate)}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 sm:shrink-0 pl-12 sm:pl-0">
                                                <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusPillClass(request.status)}`}>{statusLabel(request.status)}</span>
                                                <span className="font-body text-label-sm text-on-surface-variant tabular-nums">{timeAgo(request.createdAt)}</span>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                </>
            )}
        </>
    );
}
