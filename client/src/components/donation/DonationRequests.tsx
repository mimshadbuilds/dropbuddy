"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
    AlertCircle,
    ArrowRight,
    Building2,
    Calendar,
    Clock,
    Droplet,
    Loader2,
    MapPin,
    RefreshCw,
} from "lucide-react";
import { publicApiRequestPaginated } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Chatbot } from "../home/Chatbot";

interface PublicDonationRequest {
    _id: string;
    recipientName: string;
    bloodGroup: string;
    district: string;
    upazila: string;
    hospital: string;
    donationDate: string;
    status: "pending" | "inprogress" | "done" | "canceled";
}

const BLOOD_GROUPS = ["ALL", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function DonationRequests() {
    const [filter, setFilter] = useState("ALL");
    const [requests, setRequests] = useState<PublicDonationRequest[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        const params = new URLSearchParams({ page: "1", limit: "100" });
        if (filter !== "ALL") {
            params.set("bloodGroup", filter);
        }

        publicApiRequestPaginated<PublicDonationRequest>(`/api/v1/requests?${params.toString()}`)
            .then(({ data, pagination }) => {
                if (cancelled) return;
                setRequests(data);
                setTotal(pagination.total);
                setError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                setRequests([]);
                setTotal(0);
                setError(err instanceof Error ? err.message : "Could not load pending donation requests.");
            })
            .finally(() => {
                if (cancelled) return;
                setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [filter, refreshKey]);

    function selectFilter(value: string) {
        if (value === filter) return;
        setLoading(true);
        setError(null);
        setFilter(value);
    }

    function refresh() {
        setLoading(true);
        setError(null);
        setRefreshKey((k) => k + 1);
    }

    function showAll() {
        setLoading(true);
        setError(null);
        if (filter === "ALL") {
            setRefreshKey((k) => k + 1);
        } else {
            setFilter("ALL");
        }
    }

    return (
        <>
            {/* Page Header & Blood Group Filter Bar */}
            <section aria-labelledby="requests-heading" className="w-full bg-surface-container-lowest border-b border-outline-variant">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 flex flex-col gap-6">

                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div className="max-w-2xl flex flex-col gap-2.5">
                            <h1 id="requests-heading" className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                                Pending donation requests
                            </h1>
                            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                                Review active blood donation requests from patients
                                and hospitals. Select View details to see full
                                information and respond.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={refresh}
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low font-label text-label-lg shrink-0 self-start md:self-auto transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <RefreshCw className="w-4 h-4" aria-hidden="true" />
                            <span>Refresh list</span>
                        </button>
                    </div>

                    {/* Blood Group Filter Chips */}
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter pending requests by blood group">
                        {BLOOD_GROUPS.map((value) => {
                            const active = filter === value;
                            const isAll = value === "ALL";
                            return (
                                <button
                                    key={value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => selectFilter(value)}
                                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full border transition-colors duration-state-change ease-state-change ${
                                        active
                                            ? "border-primary bg-primary-tint text-primary"
                                            : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
                                    } ${isAll ? "font-label text-label-lg" : "font-mono text-mono-md"}`}
                                >
                                    {isAll ? "All" : value}
                                </button>
                            );
                        })}
                    </div>

                </div>
            </section>

            {/* Requests List Section */}
            <section aria-labelledby="requests-list-heading" className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
                <h2 id="requests-list-heading" className="sr-only">Pending blood donation requests list</h2>

                {loading ? (
                    /* Loading state (shown when refreshing or switching filter) */
                    <div role="status" aria-live="polite" className="flex flex-col gap-6">
                        <div className="flex items-center gap-2 text-on-surface-variant">
                            <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                            <span className="font-body text-body-md">Loading pending donation requests...</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-6 flex flex-col gap-4">
                                <div className="flex items-center justify-between">
                                    <div className="h-7 w-12 rounded-full bg-surface-container" />
                                    <div className="h-6 w-20 rounded-full bg-surface-container-low" />
                                </div>
                                <div className="h-5 w-40 rounded bg-surface-container" />
                                <div className="flex flex-col gap-2">
                                    <div className="h-4 w-52 rounded bg-surface-container-low" />
                                    <div className="h-4 w-36 rounded bg-surface-container-low" />
                                    <div className="h-4 w-44 rounded bg-surface-container-low" />
                                </div>
                                <div className="h-11 w-full rounded bg-surface-container" />
                            </div>
                            <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-6 flex flex-col gap-4">
                                <div className="flex items-center justify-between">
                                    <div className="h-7 w-12 rounded-full bg-surface-container" />
                                    <div className="h-6 w-20 rounded-full bg-surface-container-low" />
                                </div>
                                <div className="h-5 w-36 rounded bg-surface-container" />
                                <div className="flex flex-col gap-2">
                                    <div className="h-4 w-48 rounded bg-surface-container-low" />
                                    <div className="h-4 w-32 rounded bg-surface-container-low" />
                                    <div className="h-4 w-40 rounded bg-surface-container-low" />
                                </div>
                                <div className="h-11 w-full rounded bg-surface-container" />
                            </div>
                            <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-6 flex flex-col gap-4">
                                <div className="flex items-center justify-between">
                                    <div className="h-7 w-12 rounded-full bg-surface-container" />
                                    <div className="h-6 w-20 rounded-full bg-surface-container-low" />
                                </div>
                                <div className="h-5 w-44 rounded bg-surface-container" />
                                <div className="flex flex-col gap-2">
                                    <div className="h-4 w-56 rounded bg-surface-container-low" />
                                    <div className="h-4 w-36 rounded bg-surface-container-low" />
                                    <div className="h-4 w-44 rounded bg-surface-container-low" />
                                </div>
                                <div className="h-11 w-full rounded bg-surface-container" />
                            </div>
                        </div>
                    </div>
                ) : error ? (
                    /* Error state */
                    <div role="alert" className="max-w-2xl mx-auto rounded-lg border border-outline-variant bg-surface-container-lowest px-6 py-14 sm:py-16 text-center flex flex-col items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
                            <AlertCircle className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1.5 max-w-md">
                            <h3 className="font-title text-title-lg text-on-surface">
                                Could not load donation requests
                            </h3>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                {error}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={refresh}
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <RefreshCw className="w-4 h-4" aria-hidden="true" />
                            <span>Try again</span>
                        </button>
                    </div>
                ) : requests.length === 0 ? (
                    /* Empty state (filtered blood group has 0 pending requests) */
                    <div className="max-w-2xl mx-auto rounded-lg border border-outline-variant bg-surface-container-lowest px-6 py-14 sm:py-16 text-center flex flex-col items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                            <Droplet className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1.5 max-w-md">
                            <h3 className="font-title text-title-lg text-on-surface">
                                No pending requests found
                            </h3>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                There are currently no pending donation requests
                                matching this blood group. Check all requests or
                                search registered donors.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
                            <button
                                type="button"
                                onClick={showAll}
                                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <span>Show all requests</span>
                            </button>
                            <Link
                                href="/search"
                                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <span>Search donors</span>
                            </Link>
                        </div>
                    </div>
                ) : (
                    /* Pending requests grid */
                    <div className="flex flex-col gap-6">
                        <div className="flex items-center justify-between">
                            <p className="font-title text-title-md text-on-surface tabular-nums">
                                {total} pending{" "}
                                {total === 1 ? "request" : "requests"}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                            {requests.map((req) => (
                                <article
                                    key={req._id}
                                    className="h-full rounded-md border border-outline-variant bg-surface-container-lowest p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors duration-state-change ease-state-change hover:border-primary/40"
                                >
                                    <div className="flex flex-col gap-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-primary-tint text-primary font-mono text-mono-md">
                                                {req.bloodGroup}
                                            </span>
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                                Pending
                                            </span>
                                        </div>

                                        <h3 className="font-title text-title-lg text-on-surface">
                                            {req.recipientName}
                                        </h3>

                                        <ul className="flex flex-col gap-2 text-on-surface-variant">
                                            <li className="flex items-start gap-2">
                                                <Building2 className="w-4 h-4 shrink-0 mt-0.5 text-on-surface-variant" aria-hidden="true" />
                                                <span className="font-body text-body-md">{req.hospital}</span>
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-on-surface-variant" aria-hidden="true" />
                                                <span className="font-body text-body-md">{req.upazila}, {req.district}</span>
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <Calendar className="w-4 h-4 shrink-0 mt-0.5 text-on-surface-variant" aria-hidden="true" />
                                                <span className="font-body text-body-md tabular-nums">{formatDateTime(req.donationDate)}</span>
                                            </li>
                                        </ul>
                                    </div>

                                    <Link
                                        href={`/donation-requests/${req._id}`}
                                        className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                    >
                                        <span>View details</span>
                                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                                    </Link>
                                </article>
                            ))}
                        </div>
                    </div>
                )}
            </section>

            {/* Floating DropBuddy AI Blood Donation Chatbot */}
            <Chatbot />
        </>
    );
}
