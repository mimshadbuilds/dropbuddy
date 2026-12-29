import Link from "next/link";
import { ArrowLeft, ArrowRight, CreditCard, HeartHandshake, Lock, ShieldCheck } from "lucide-react";
import { PaymentHeader } from "./PaymentHeader";

export function PaymentConfirmation() {
    return (
        <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body antialiased">
            <PaymentHeader icon={Lock} label="Encrypted Checkout" />

            {/* Centered Payment Confirmation Card */}
            <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
                <section
                    aria-labelledby="payment-confirm-heading"
                    className="w-full max-w-xl bg-surface-container-lowest border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-6"
                >
                    {/* Heading & Step Indicator */}
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="px-3 py-1 rounded-full bg-primary-tint text-primary font-label text-label-sm inline-flex items-center gap-1.5">
                                <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Step 1 of 2 • Review</span>
                            </span>
                            <span className="font-mono text-mono-md text-on-surface-variant">TXN-DB-2026-84910</span>
                        </div>

                        <h1
                            id="payment-confirm-heading"
                            className="font-headline text-headline-lg text-on-surface text-balance pt-1"
                        >
                            Confirm Your Funding
                        </h1>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty">
                            Please review your contribution summary below before continuing to the Stripe payment gateway.
                        </p>
                    </div>

                    {/* Highlighted Funding Amount */}
                    <div className="rounded-md bg-surface-container-low border border-outline-variant p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                            <span className="font-label text-label-sm text-on-surface-variant">Funding Amount</span>
                            <span className="font-display text-headline-lg text-on-surface tabular-nums">$25.00 USD</span>
                        </div>
                        <div className="flex items-center gap-2 self-start sm:self-center px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant">
                            <HeartHandshake className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                            <span className="font-label text-label-sm text-on-surface">Emergency Logistics</span>
                        </div>
                    </div>

                    {/* Payment Summary Details */}
                    <div className="rounded-md border border-outline-variant p-4 sm:p-5 flex flex-col gap-3">
                        <h2 className="font-title text-title-md text-on-surface pb-2.5 border-b border-outline-variant">
                            Payment Summary
                        </h2>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="flex flex-col gap-0.5">
                                <dt className="font-label text-label-sm text-on-surface-variant">Contributor</dt>
                                <dd className="font-body text-body-md text-on-surface">Nadia Rahman</dd>
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <dt className="font-label text-label-sm text-on-surface-variant">Receipt Email</dt>
                                <dd className="font-body text-body-md text-on-surface truncate">nadia.rahman@dropbuddy.org</dd>
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <dt className="font-label text-label-sm text-on-surface-variant">Transaction Reference</dt>
                                <dd className="font-mono text-mono-md text-on-surface break-all">TXN-DB-2026-84910</dd>
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <dt className="font-label text-label-sm text-on-surface-variant">Payment Gateway</dt>
                                <dd className="font-body text-body-md text-on-surface">Stripe Checkout</dd>
                            </div>
                        </dl>
                    </div>

                    {/* Gateway Redirect Confirmation Notice */}
                    <div
                        role="note"
                        aria-label="Payment gateway notice"
                        className="rounded-md bg-surface-container-low border border-outline-variant p-4 flex items-start gap-3"
                    >
                        <ShieldCheck className="w-5 h-5 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="flex flex-col gap-1">
                            <p className="font-title text-label-lg text-on-surface">Proceeding to Stripe Checkout</p>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                Clicking &ldquo;Proceed to Payment&rdquo; will redirect you to Stripe&rsquo;s secure checkout page to
                                authorize your card, Apple Pay, or Google Pay payment. DropBuddy does not store card details.
                            </p>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                        <Link
                            href="/dashboard/funding"
                            className="min-h-11 px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Back to Funding</span>
                        </Link>

                        <Link
                            href="/payment/pending"
                            className="min-h-11 px-6 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <span>Proceed to Payment</span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                        </Link>
                    </div>
                </section>
            </main>
        </div>
    );
}
