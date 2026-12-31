"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Chart from "chart.js/auto";
import {
    AlertCircle,
    ArrowRight,
    Droplets,
    Loader2,
    RefreshCw,
    Users,
    Wallet,
    type LucideIcon,
} from "lucide-react";
import { useSession } from "@/app/lib/auth-client";
import { apiRequestPaginated } from "@/lib/api";
import type { RequestStatus } from "../donor/StatusBadge";

// Raw shape returned by GET /api/v1/admin/users (see the backend projection).
type AdminUser = {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: "donor" | "volunteer" | "admin";
    status: "active" | "blocked";
    bloodGroup: string | null;
    district: string | null;
    upazila: string | null;
    image: string | null;
    donationCount: number;
    lastDonationAt: string | null;
};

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

// Raw shape returned by GET /api/v1/payments (see PaymentSummary in the
// payment service — amount is in poisha).
type PaymentSummary = {
    id: string;
    userId: string;
    tranId: string;
    amount: number;
    currency: string;
    gateway: string;
    status: "initiated" | "pending" | "success" | "failed" | "canceled";
    createdAt: string;
    updatedAt: string;
};

type StatusSegment = {
    label: string;
    value: number;
    color: string;
    dotClass: string;
};

type MonthlyActivityEntry = {
    label: string;
    requests: number;
    funding: number;
};

type RecentActivityEntry = {
    createdAt: string;
    item: RecentActivityItem;
};

type RecentActivityItem = {
    icon: LucideIcon;
    iconClass: string;
    title: string;
    meta: string;
    status: string;
    statusClass: string;
};

const CHART_TOOLTIP = {
    backgroundColor: "#213145",
    titleColor: "#EAF1FF",
    bodyColor: "#EAF1FF",
    padding: 10,
    cornerRadius: 8,
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// --- Shared display helpers ---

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

function paymentStatusLabel(status: PaymentSummary["status"]): string {
    if (status === "initiated") return "Initiated";
    if (status === "pending") return "Pending";
    if (status === "success") return "Success";
    if (status === "failed") return "Failed";
    return "Canceled";
}

function paymentStatusPillClass(status: PaymentSummary["status"]): string {
    if (status === "success") return "bg-success-container text-on-success-container";
    if (status === "failed" || status === "canceled") return "bg-error-container text-on-error-container";
    return "bg-warning-container text-on-warning-container";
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

function formatBDT(value: number): string {
    return `৳${value.toFixed(2)}`;
}

// --- Monthly activity bucketing (based on createdAt only) ---

function computeMonthlyActivity(
    requests: BackendDonationRequest[],
    payments: PaymentSummary[]
): MonthlyActivityEntry[] {
    const now = new Date();
    const months: { key: string; label: string; count: number; funding: number }[] = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTH_NAMES[d.getMonth()], count: 0, funding: 0 });
    }
    for (const request of requests) {
        const d = new Date(request.createdAt);
        const bucket = months.find((m) => m.key === `${d.getFullYear()}-${d.getMonth()}`);
        if (bucket) bucket.count += 1;
    }
    for (const payment of payments) {
        if (payment.status !== "success") continue;
        const d = new Date(payment.createdAt);
        const bucket = months.find((m) => m.key === `${d.getFullYear()}-${d.getMonth()}`);
        if (bucket) bucket.funding += payment.amount / 100;
    }
    return months.map((m) => ({ label: m.label, requests: m.count, funding: m.funding }));
}

// --- Chart components (fed from props) ---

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
                    tooltip: CHART_TOOLTIP,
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

function ActivityBars({ entries }: { entries: MonthlyActivityEntry[] }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvasRef.current) return;
        const chart = new Chart(canvasRef.current, {
            type: "bar",
            data: {
                labels: entries.map((entry) => entry.label),
                datasets: [
                    {
                        label: "Blood Requests",
                        data: entries.map((entry) => entry.requests),
                        backgroundColor: "#C81E1E",
                        hoverBackgroundColor: "#A1000C",
                        borderRadius: 5,
                        barThickness: 16,
                    },
                    {
                        label: "Funding (BDT)",
                        data: entries.map((entry) => entry.funding),
                        backgroundColor: "#006A63",
                        hoverBackgroundColor: "#00504A",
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
                    tooltip: CHART_TOOLTIP,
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
                        grid: {
                            color: "#EFF4FF",
                        },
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
            aria-label="Monthly requests and funding activity bar chart"
            className="h-full w-full"
        />
    );
}

// --- Recent activity assembly ---

function buildRecentActivity(requests: BackendDonationRequest[], payments: PaymentSummary[]): RecentActivityEntry[] {
    const entries: RecentActivityEntry[] = [];

    for (const request of requests) {
        entries.push({
            createdAt: request.createdAt,
            item: {
                icon: Droplets,
                iconClass: "bg-primary-tint text-primary",
                title: `${request.recipientName} blood request for ${request.hospital}, ${request.district}`,
                meta: `Blood: ${request.bloodGroup} • Status: ${statusLabel(request.status)}`,
                status: statusLabel(request.status),
                statusClass: statusPillClass(request.status),
            },
        });
    }

    for (const payment of payments) {
        entries.push({
            createdAt: payment.createdAt,
            item: {
                icon: Wallet,
                iconClass: "bg-secondary-container text-on-secondary-container",
                title: `${formatBDT(payment.amount / 100)} contribution`,
                meta: `Gateway: ${payment.gateway} • TranId: ${payment.tranId}`,
                status: paymentStatusLabel(payment.status),
                statusClass: paymentStatusPillClass(payment.status),
            },
        });
    }

    return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AdminDashboard() {
    const { data: session } = useSession();
    const userName = session?.user?.name;
    const [totalUsers, setTotalUsers] = useState(0);
    const [donorTotal, setDonorTotal] = useState(0);
    const [volunteerTotal, setVolunteerTotal] = useState(0);
    const [requests, setRequests] = useState<BackendDonationRequest[]>([]);
    const [totalRequests, setTotalRequests] = useState(0);
    const [pendingTotal, setPendingTotal] = useState(0);
    const [inprogressTotal, setInprogressTotal] = useState(0);
    const [doneTotal, setDoneTotal] = useState(0);
    const [canceledTotal, setCanceledTotal] = useState(0);
    const [payments, setPayments] = useState<PaymentSummary[]>([]);
    const [totalFunding, setTotalFunding] = useState(0);
    const [fundingLimited, setFundingLimited] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            apiRequestPaginated<AdminUser>("/api/v1/admin/users?page=1&limit=100"),
            apiRequestPaginated<AdminUser>("/api/v1/admin/users?page=1&limit=1&role=donor"),
            apiRequestPaginated<AdminUser>("/api/v1/admin/users?page=1&limit=1&role=volunteer"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=100"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1&status=pending"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1&status=inprogress"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1&status=done"),
            apiRequestPaginated<BackendDonationRequest>("/api/v1/requests/manage?page=1&limit=1&status=canceled"),
            apiRequestPaginated<PaymentSummary>("/api/v1/payments?page=1&limit=100"),
        ])
            .then(([usersRes, donorsRes, volunteersRes, requestsRes, pendingRes, inprogressRes, doneRes, canceledRes, paymentsRes]) => {
                if (cancelled) return;
                setTotalUsers(usersRes.pagination.total);
                setDonorTotal(donorsRes.pagination.total);
                setVolunteerTotal(volunteersRes.pagination.total);
                setRequests(requestsRes.data);
                setTotalRequests(requestsRes.pagination.total);
                setPendingTotal(pendingRes.pagination.total);
                setInprogressTotal(inprogressRes.pagination.total);
                setDoneTotal(doneRes.pagination.total);
                setCanceledTotal(canceledRes.pagination.total);
                setPayments(paymentsRes.data);
                const successTotal = paymentsRes.data
                    .filter((payment) => payment.status === "success")
                    .reduce((sum, payment) => sum + payment.amount, 0);
                setTotalFunding(successTotal / 100);
                setFundingLimited(paymentsRes.pagination.total > paymentsRes.data.length);
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err instanceof Error ? err.message : "Could not load admin dashboard data.");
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

    const STATUS_SEGMENTS: StatusSegment[] = [
        { label: "Done", value: doneTotal, color: "#006D30", dotClass: "bg-success" },
        { label: "In Progress", value: inprogressTotal, color: "#0069B3", dotClass: "bg-tertiary-container" },
        { label: "Pending", value: pendingTotal, color: "#9B4500", dotClass: "bg-warning" },
        { label: "Canceled", value: canceledTotal, color: "#BF0715", dotClass: "bg-error" },
    ];

    const recentActivity = buildRecentActivity(requests, payments);

    return (
        <>
            {/* Personalized Welcome Message */}
            <section aria-label="Welcome banner" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg text-on-surface text-balance">Welcome back{userName ? `, ${userName}` : ""}</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">Monitor donor growth, blood donation request fulfillment, and platform funding across DropBuddy.</p>
                </div>
            </section>

            {loading ? (
                <section aria-label="Loading requests" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
                    <p className="font-body text-body-md text-on-surface-variant">Loading admin dashboard data...</p>
                </section>
            ) : error ? (
                <section aria-label="Error loading dashboard data" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-12 h-12 rounded bg-error-container text-on-error-container flex items-center justify-center">
                        <AlertCircle className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1">
                        <h2 className="font-title text-title-md text-on-surface">Could not load dashboard data</h2>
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
                    {/* Three Summary Statistic Cards */}
                    <section aria-label="Platform summary statistics" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                        {[
                            {
                                label: "Total Users & Donors",
                                value: totalUsers,
                                icon: Users,
                                iconClass: "bg-primary-tint text-primary",
                                note: `${donorTotal} donors • ${volunteerTotal} volunteers`,
                                pill: "Live",
                                pillClass: "bg-success-container text-on-success-container tabular-nums",
                            },
                            {
                                label: "Total Funding Raised",
                                value: formatBDT(totalFunding),
                                icon: Wallet,
                                iconClass: "bg-secondary-container text-on-secondary-container",
                                note: fundingLimited ? "Based on the latest 100 payments, not the complete history" : "Total successful contributions",
                                pill: "Live",
                                pillClass: "bg-success-container text-on-success-container tabular-nums",
                            },
                            {
                                label: "Total Blood Requests",
                                value: totalRequests,
                                icon: Droplets,
                                iconClass: "bg-tertiary-container text-on-tertiary-container",
                                note: `${pendingTotal} pending • ${inprogressTotal} in progress`,
                                pill: "Live",
                                pillClass: "bg-warning-container text-on-warning-container",
                            },
                        ].map(({ label, value, icon: Icon, iconClass, note, pill, pillClass }) => (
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

                    {/* Visual Charts Row (Donation Requests + Funding & User Activity) */}
                    <section aria-label="Platform analytics charts" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-w-0">
                        {/* Chart 1: Donation Request Statuses (Doughnut) */}
                        <div className="lg:col-span-5 min-w-0 overflow-hidden bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex flex-col gap-0.5 min-w-0">
                                    <h2 className="font-title text-title-md text-on-surface">Donation Request Status</h2>
                                    <p className="font-body text-label-sm text-on-surface-variant">Platform-wide request breakdown</p>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label text-label-sm shrink-0">{totalRequests} total</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 min-w-0">
                                <div className="relative h-44 w-full max-w-[180px] mx-auto min-w-0 overflow-hidden">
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

                        {/* Chart 2: Monthly Requests & Funding Activity (Grouped Bar) */}
                        <div className="lg:col-span-7 min-w-0 overflow-hidden bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                                <div className="flex flex-col gap-0.5 min-w-0">
                                    <h2 className="font-title text-title-md text-on-surface">Requests &amp; Funding Activity</h2>
                                    <p className="font-body text-label-sm text-on-surface-variant">Monthly blood requests vs. funding raised (BDT)</p>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
                                        <span className="w-2.5 h-2.5 rounded-sm bg-primary-container shrink-0" />
                                        <span>Requests</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
                                        <span className="w-2.5 h-2.5 rounded-sm bg-secondary shrink-0" />
                                        <span>Funding (BDT)</span>
                                    </span>
                                </div>
                            </div>

                            <div className="relative h-44 w-full min-w-0">
                                <ActivityBars entries={computeMonthlyActivity(requests, payments)} />
                            </div>
                            {(totalRequests > requests.length || fundingLimited) ? (
                                <p className="font-body text-label-sm text-on-surface-variant">Figures are based on the latest 100 records per endpoint, not the complete history.</p>
                            ) : null}
                        </div>
                    </section>

                    {/* Clean Overview of Platform Activity */}
                    <section aria-label="Recent platform activity" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-outline-variant">
                            <div className="flex flex-col gap-0.5">
                                <h2 className="font-title text-title-lg text-on-surface">Recent Platform Activity</h2>
                                <p className="font-body text-body-md text-on-surface-variant">Latest donor registrations, blood request updates, and funding contributions</p>
                            </div>
                            <Link
                                href="/dashboard/admin/all-blood-requests"
                                className="font-label text-label-lg text-primary hover:underline inline-flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                            >
                                <span>View all requests</span>
                                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                            </Link>
                        </div>

                        {recentActivity.length === 0 ? (
                            <div className="py-6 text-center">
                                <p className="font-body text-body-md text-on-surface-variant">No recent activity.</p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-outline-variant">
                                {recentActivity.map(({ createdAt, item }) => (
                                    <li key={item.title} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                        <div className="flex items-start gap-3 min-w-0">
                                            <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${item.iconClass}`}>
                                                <item.icon className="w-4 h-4" aria-hidden="true" />
                                            </div>
                                            <div className="min-w-0 flex flex-col gap-0.5">
                                                <p className="font-title text-body-md text-on-surface">{item.title}</p>
                                                <p className="font-body text-label-sm text-on-surface-variant">{item.meta}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 sm:shrink-0 pl-12 sm:pl-0">
                                            <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${item.statusClass}`}>{item.status}</span>
                                            <span className="font-body text-label-sm text-on-surface-variant tabular-nums">{timeAgo(createdAt)}</span>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </>
            )}
        </>
    );
}
