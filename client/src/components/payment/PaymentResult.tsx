"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Loader2, Lock, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { PaymentCancel } from "./PaymentCancel";
import { PaymentConfirmation } from "./PaymentConfirmation";
import { PaymentFail } from "./PaymentFail";
import { PaymentHeader } from "./PaymentHeader";
import { PaymentPending } from "./PaymentPending";
import { PaymentSuccess } from "./PaymentSuccess";
import type { PaymentSummary } from "./types";

const fetchPayment = (tranId: string) =>
    apiRequest<PaymentSummary>(`/api/v1/payments/verify/${encodeURIComponent(tranId)}`);

const verifyErrorMessage = (error: unknown) =>
    error instanceof Error ? error.message : "Could not verify the payment.";

// Shared result controller for /payment/confirmation|pending|success|fail|cancel.
// The route URL only provides `tranId`; the displayed status ALWAYS comes from
// GET /api/v1/payments/verify/:tranId — never from the client or the route name.
export function PaymentResult({
    expected,
}: {
    expected: "confirmation" | "pending" | "success" | "fail" | "cancel";
}) {
    const tranId = useSearchParams().get("tranId");
    const [record, setRecord] = useState<PaymentSummary | null>(null);
    const [loading, setLoading] = useState(Boolean(tranId));
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!tranId) return;
        let cancelled = false;
        fetchPayment(tranId)
            .then((data) => {
                if (cancelled) return;
                setRecord(data);
                setError(null);
                setLoading(false);
            })
            .catch((err) => {
                if (cancelled) return;
                setRecord(null);
                setError(verifyErrorMessage(err));
                setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [tranId]);

    // On-demand re-validation (Refresh Status) calls the same authenticated endpoint.
    const refresh = useCallback(() => {
        if (!tranId) return;
        setLoading(true);
        fetchPayment(tranId)
            .then((data) => {
                setRecord(data);
                setError(null);
            })
            .catch((err) => {
                setRecord(null);
                setError(verifyErrorMessage(err));
            })
            .finally(() => setLoading(false));
    }, [tranId]);

    if (!tranId) {
        if (expected === "confirmation") return <PaymentConfirmation />;
        return (
            <StatusNotice
                title="No transaction reference"
                message="This page needs a ?tranId= parameter from a contribution session."
                tranId={null}
            />
        );
    }

    if (record) {
        switch (record.status) {
            case "success":
                return <PaymentSuccess record={record} />;
            case "failed":
                return <PaymentFail record={record} />;
            case "canceled":
                return <PaymentCancel record={record} />;
            default:
                return <PaymentPending record={record} onRefresh={refresh} />;
        }
    }

    if (loading) {
        return (
            <StatusNotice
                title="Verifying payment"
                message="Checking your contribution status with the server…"
                tranId={tranId}
                spinner
            />
        );
    }

    return (
        <StatusNotice
            title="Could not verify payment"
            message={error ?? "The payment status is not available right now."}
            tranId={tranId}
            onRefresh={refresh}
        />
    );
}

function StatusNotice({
    title,
    message,
    tranId,
    spinner = false,
    onRefresh,
}: {
    title: string;
    message: string;
    tranId: string | null;
    spinner?: boolean;
    onRefresh?: () => void;
}) {
    return (
        <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body antialiased">
            <PaymentHeader icon={Lock} label="Payment Status" />

            <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
                <section className="w-full max-w-xl bg-surface-container-lowest border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-5">
                    <div className="flex flex-col items-center text-center gap-3">
                        <div className="w-16 h-16 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                            {spinner ? (
                                <Loader2 className="w-8 h-8 animate-spin" aria-hidden="true" />
                            ) : (
                                <AlertCircle className="w-8 h-8" aria-hidden="true" />
                            )}
                        </div>
                        <h1 className="font-headline text-headline-lg text-on-surface text-balance">{title}</h1>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-md" role="status" aria-live="polite">
                            {message}
                        </p>
                        {tranId && (
                            <p className="font-mono text-mono-md text-on-surface break-all">{tranId}</p>
                        )}
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                        <Link
                            href="/dashboard/funding"
                            className="min-h-11 px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Return to Funding</span>
                        </Link>
                        {onRefresh && (
                            <button
                                type="button"
                                onClick={onRefresh}
                                className="min-h-11 px-5 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Refresh Status</span>
                            </button>
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
}
