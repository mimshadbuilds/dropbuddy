"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Clock, Loader2, Lock, RefreshCw } from "lucide-react";
import { PaymentHeader } from "./PaymentHeader";
import type { PaymentSummary } from "./types";
import { formatBDT, formatDateTime } from "@/lib/format";

export function PaymentPending({
    record,
    onRefresh,
}: {
    record: PaymentSummary;
    onRefresh: () => void;
}) {
    const [checked, setChecked] = useState(false);

    return (
        <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body antialiased">
            <PaymentHeader icon={Lock} label="Payment Verification" tone="warning" />

            {/* Centered Payment Pending Status Card */}
            <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
                <section
                    aria-labelledby="payment-pending-heading"
                    className="w-full max-w-xl bg-surface-container-lowest border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-6"
                >
                    {/* Pending Visual Indicator + Heading */}
                    <div className="flex flex-col items-center text-center gap-4">
                        <div
                            role="status"
                            aria-label="Payment verification in progress"
                            className="w-16 h-16 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center"
                        >
                            <Loader2 className="w-8 h-8 animate-spin" aria-hidden="true" />
                        </div>

                        <div className="flex flex-col items-center gap-2">
                            <span className="px-3 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Pending Confirmation</span>
                            </span>

                            <h1 id="payment-pending-heading" className="font-headline text-headline-lg text-on-surface text-balance">
                                Payment Processing
                            </h1>

                            <p className="font-body text-body-md text-on-surface-variant max-w-md text-pretty">
                                We are currently verifying your contribution with the payment gateway. This usually takes a few moments while
                                your bank confirms the authorization.
                            </p>
                        </div>
                    </div>

                    {/* Transaction Reference & Payment Details */}
                    <div className="rounded-md bg-surface-container-low border border-outline-variant p-4 sm:p-5 flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-outline-variant">
                            <span className="font-title text-title-md text-on-surface">Transaction Details</span>
                            <span className="font-mono text-mono-md text-on-surface-variant uppercase">{record.gateway}</span>
                        </div>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="flex flex-col gap-0.5">
                                <dt className="font-label text-label-sm text-on-surface-variant">Transaction Reference</dt>
                                <dd className="font-mono text-mono-md text-on-surface break-all">{record.tranId}</dd>
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <dt className="font-label text-label-sm text-on-surface-variant">Contribution Amount</dt>
                                <dd className="font-mono text-mono-md text-on-surface tabular-nums">{formatBDT(record.amount)}</dd>
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <dt className="font-label text-label-sm text-on-surface-variant">Status</dt>
                                <dd className="font-body text-body-md text-on-surface capitalize">{record.status}</dd>
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <dt className="font-label text-label-sm text-on-surface-variant">Initiated</dt>
                                <dd className="font-body text-body-md text-on-surface">{formatDateTime(record.createdAt)}</dd>
                            </div>
                        </dl>
                    </div>

                    {/* Do-Not-Retry Advisory Banner */}
                    <div
                        role="note"
                        aria-label="Do not retry notice"
                        className="rounded-md bg-warning-container/40 border border-outline-variant p-4 flex items-start gap-3"
                    >
                        <AlertCircle className="w-5 h-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="flex flex-col gap-1">
                            <p className="font-title text-label-lg text-on-surface">Please do not retry</p>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                Your transaction is already in progress. Submitting another payment or refreshing checkout now may
                                result in a duplicate charge.
                            </p>
                        </div>
                    </div>

                    {/* Live Verification Status Note */}
                    <p
                        role="status"
                        aria-live="polite"
                        className={`${checked ? "" : "hidden"} text-center font-body text-label-sm text-on-surface-variant`}
                    >
                        Still awaiting confirmation from the payment gateway. Use Refresh Status to check again.
                    </p>

                    {/* Navigation Actions */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                        <button
                            type="button"
                            onClick={() => {
                                setChecked(true);
                                onRefresh();
                            }}
                            className="min-h-11 px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Refresh Status</span>
                        </button>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                            <Link
                                href="/dashboard"
                                className="min-h-11 px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <span>Go to Dashboard</span>
                            </Link>
                            <Link
                                href="/dashboard/funding"
                                className="min-h-11 px-5 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Return to Funding</span>
                            </Link>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
