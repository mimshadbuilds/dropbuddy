"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Chart from "chart.js/auto";
import { ArrowRight, CheckCircle2, Droplets, UserCheck, Users, Wallet } from "lucide-react";

const STATUS_SEGMENTS = [
    { label: "Done", value: 512, color: "#006D30", dotClass: "bg-success" },
    { label: "In Progress", value: 29, color: "#0069B3", dotClass: "bg-tertiary-container" },
    { label: "Pending", value: 42, color: "#9B4500", dotClass: "bg-warning" },
    { label: "Canceled", value: 55, color: "#BF0715", dotClass: "bg-error" },
];

const ACTIVITY_LABELS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REQUESTS_DATA = [78, 92, 105, 98, 121, 144];
const FUNDING_DATA = [14, 18, 22, 19, 25, 29];

const STATS = [
    {
        label: "Total Users & Donors",
        value: "1,482",
        icon: Users,
        iconClass: "bg-primary-tint text-primary",
        note: "1,410 donors • 72 volunteers",
        pill: "+8.4%",
        pillClass: "bg-success-container text-on-success-container tabular-nums",
    },
    {
        label: "Total Funding Raised",
        value: "$12,480",
        icon: Wallet,
        iconClass: "bg-secondary-container text-on-secondary-container",
        note: "186 contributions this quarter",
        pill: "+14.2%",
        pillClass: "bg-success-container text-on-success-container tabular-nums",
    },
    {
        label: "Total Blood Requests",
        value: "638",
        icon: Droplets,
        iconClass: "bg-tertiary-container text-on-tertiary-container",
        note: "42 pending • 29 in progress",
        pill: "Active",
        pillClass: "bg-warning-container text-on-warning-container",
    },
];

const RECENT_ACTIVITY = [
    {
        icon: Droplets,
        iconClass: "bg-primary-tint text-primary",
        title: "New O+ blood request submitted for Square Hospital, Dhaka",
        meta: "Requested by Nadia Rahman • Scheduled Dec 24, 2026",
        status: "Pending",
        statusClass: "bg-warning-container text-on-warning-container",
        time: "12m ago",
    },
    {
        icon: Wallet,
        iconClass: "bg-secondary-container text-on-secondary-container",
        title: "$150 funding contribution received from Dr. Farhana Kabir",
        meta: "Stripe payment verified • Emergency logistics",
        status: "Completed",
        statusClass: "bg-success-container text-on-success-container",
        time: "48m ago",
    },
    {
        icon: UserCheck,
        iconClass: "bg-tertiary-container text-on-tertiary-container",
        title: "Rafiqul Islam confirmed donation for AB+ request in Bashundhara",
        meta: "Status updated to In Progress • Evercare Hospital",
        status: "In Progress",
        statusClass: "bg-tertiary-container text-on-tertiary-container",
        time: "2h ago",
    },
    {
        icon: CheckCircle2,
        iconClass: "bg-success-container text-on-success-container",
        title: "B+ donation completed at Sylhet MAG Osmani Medical",
        meta: "Donor: Imran Chowdhury • Verified by volunteer",
        status: "Done",
        statusClass: "bg-success-container text-on-success-container",
        time: "5h ago",
    },
];

const CHART_TOOLTIP = {
    backgroundColor: "#213145",
    titleColor: "#EAF1FF",
    bodyColor: "#EAF1FF",
    padding: 10,
    cornerRadius: 8,
};

// Chart.js versions of the reference's admin dashboard charts (AP-22) —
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
                    tooltip: CHART_TOOLTIP,
                },
            },
        });
        return () => chart.destroy();
    }, []);

    return (
        <canvas
            ref={canvasRef}
            role="img"
            aria-label="Donation request status doughnut chart"
            className="h-full w-full"
        />
    );
}

function ActivityBars() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvasRef.current) return;
        const chart = new Chart(canvasRef.current, {
            type: "bar",
            data: {
                labels: ACTIVITY_LABELS,
                datasets: [
                    {
                        label: "Blood Requests",
                        data: REQUESTS_DATA,
                        backgroundColor: "#C81E1E",
                        hoverBackgroundColor: "#A1000C",
                        borderRadius: 5,
                        barThickness: 16,
                    },
                    {
                        label: "Funding ($100s)",
                        data: FUNDING_DATA,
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
    }, []);

    return (
        <canvas
            ref={canvasRef}
            role="img"
            aria-label="Monthly requests and funding activity bar chart"
            className="h-full w-full"
        />
    );
}

export function AdminDashboard() {
    return (
        <>
            {/* Personalized Welcome Message */}
            <section aria-label="Welcome banner" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg text-on-surface text-balance">Welcome back, Tariq Ahmed</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">Monitor donor growth, blood donation request fulfillment, and platform funding across DropBuddy.</p>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant font-label text-label-sm self-start sm:self-auto shrink-0">Sample preview</span>
            </section>

            {/* Three Summary Statistic Cards */}
            <section aria-label="Platform summary statistics" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                {STATS.map(({ label, value, icon: Icon, iconClass, note, pill, pillClass }) => (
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
                        <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label text-label-sm shrink-0">638 total</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 min-w-0">
                        <div className="relative h-44 w-full max-w-[180px] mx-auto min-w-0 overflow-hidden">
                            <StatusDonut />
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
                            <p className="font-body text-label-sm text-on-surface-variant">Monthly blood requests vs. funding raised (USD)</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
                                <span className="w-2.5 h-2.5 rounded-sm bg-primary-container shrink-0" aria-hidden="true" />
                                <span>Requests</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
                                <span className="w-2.5 h-2.5 rounded-sm bg-secondary shrink-0" aria-hidden="true" />
                                <span>Funding ($100s)</span>
                            </span>
                        </div>
                    </div>

                    <div className="relative h-44 w-full min-w-0 overflow-hidden">
                        <ActivityBars />
                    </div>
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

                <ul className="divide-y divide-outline-variant">
                    {RECENT_ACTIVITY.map(({ icon: Icon, iconClass, title, meta, status, statusClass, time }) => (
                        <li key={title} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="flex items-start gap-3 min-w-0">
                                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${iconClass}`}>
                                    <Icon className="w-4 h-4" aria-hidden="true" />
                                </div>
                                <div className="min-w-0 flex flex-col gap-0.5">
                                    <p className="font-title text-body-md text-on-surface">{title}</p>
                                    <p className="font-body text-label-sm text-on-surface-variant">{meta}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 sm:shrink-0 pl-12 sm:pl-0">
                                <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusClass}`}>{status}</span>
                                <span className="font-body text-label-sm text-on-surface-variant tabular-nums">{time}</span>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}
