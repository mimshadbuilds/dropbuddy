import Link from "next/link";
import { Check, CheckCircle2, HeartHandshake, LayoutDashboard, ShieldCheck, Wallet } from "lucide-react";
import { PaymentHeader } from "./PaymentHeader";
import type { PaymentSummary } from "./types";
import { formatBDT, formatDateTime } from "@/lib/format";

export function PaymentSuccess({ record }: { record: PaymentSummary }) {
    return (
        <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body antialiased">
            <PaymentHeader icon={ShieldCheck} label="Payment Verified" tone="success" />

            {/* Centered Payment Success Card */}
            <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
                <section
                    aria-labelledby="payment-success-heading"
                    className="w-full max-w-xl bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden flex flex-col"
                >
                    {/* Subtle Success Accent Strip */}
                    <div className="h-1.5 w-full bg-success" aria-hidden="true" />

                    <div className="p-6 sm:p-8 flex flex-col gap-6">
                        {/* Success Icon, Badge & Heading */}
                        <div className="flex flex-col items-center text-center gap-3">
                            <div className="w-16 h-16 rounded-full bg-success-container text-on-success-container flex items-center justify-center border border-success/20">
                                <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                            </div>

                            <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm inline-flex items-center gap-1.5">
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Verified Contribution</span>
                            </span>

                            <h1 id="payment-success-heading" className="font-headline text-headline-lg text-on-surface text-balance">
                                Payment Successful
                            </h1>

                            <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-md">
                                Thank you for supporting DropBuddy. Your funding contribution has been confirmed and will help
                                coordinate urgent blood logistics.
                            </p>
                        </div>

                        {/* Highlighted Paid Amount */}
                        <div className="rounded-md bg-surface-container-low border border-outline-variant p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex flex-col gap-0.5">
                                <span className="font-label text-label-sm text-on-surface-variant">Paid Amount</span>
                                <span className="font-display text-headline-lg text-on-surface tabular-nums">{formatBDT(record.amount)}</span>
                            </div>
                            <div className="inline-flex items-center gap-2 self-start sm:self-center px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant">
                                <HeartHandshake className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                                <span className="font-label text-label-sm text-on-surface">Funding Contribution</span>
                            </div>
                        </div>

                        {/* Transaction Receipt Details */}
                        <div className="rounded-md border border-outline-variant p-4 sm:p-5 flex flex-col gap-3">
                            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-outline-variant">
                                <h2 className="font-title text-title-md text-on-surface">Receipt Summary</h2>
                                <span className="font-label text-label-sm text-success">Confirmed</span>
                            </div>

                            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Transaction Reference</dt>
                                    <dd className="font-mono text-mono-md text-on-surface break-all">{record.tranId}</dd>
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Completed At</dt>
                                    <dd className="font-body text-body-md text-on-surface">{formatDateTime(record.updatedAt)}</dd>
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Payment Method</dt>
                                    <dd className="font-body text-body-md text-on-surface capitalize">{record.gateway}</dd>
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Status</dt>
                                    <dd className="font-body text-body-md text-on-surface capitalize">{record.status}</dd>
                                </div>
                            </dl>
                        </div>

                        {/* Primary & Secondary Actions */}
                        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                            <Link
                                href="/dashboard/funding"
                                className="min-h-11 px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Visit Funding Page</span>
                            </Link>

                            <Link
                                href="/dashboard"
                                className="min-h-11 px-6 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Return to Dashboard</span>
                            </Link>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
