"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
    AlertCircle,
    ArrowLeft,
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Droplet,
    HeartHandshake,
    Loader2,
    MapPin,
    Navigation,
    RefreshCw,
    X,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/app/lib/auth-client";
import { ApiError, apiRequest, publicApiRequest } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Chatbot } from "../home/Chatbot";

interface DonationRequestDetail {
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
    status: "pending" | "inprogress" | "done" | "canceled";
}

const STATUS_LABEL: Record<DonationRequestDetail["status"], string> = {
    pending: "Pending",
    inprogress: "In Progress",
    done: "Done",
    canceled: "Canceled",
};

const STATUS_COLORS: Record<DonationRequestDetail["status"], string> = {
    pending: "bg-warning-container text-on-warning-container",
    inprogress: "bg-secondary-container text-on-secondary-container",
    done: "bg-success-container text-on-success-container",
    canceled: "bg-error-container text-on-error-container",
};

export function RequestDetails() {
    const params = useParams<{ id: string }>();
    const requestId = params?.id ?? "";
    const router = useRouter();
    const { data: session } = useSession();

    const [request, setRequest] = useState<DonationRequestDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [modalOpen, setModalOpen] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [confirmError, setConfirmError] = useState<string | null>(null);
    const [justConfirmed, setJustConfirmed] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const donateBtnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        let cancelled = false;
        if (!requestId) {
            Promise.resolve().then(() => {
                if (cancelled) return;
                setNotFound(true);
                setLoading(false);
            });
            return () => {
                cancelled = true;
            };
        }

        publicApiRequest<DonationRequestDetail>(
            `/api/v1/requests/${encodeURIComponent(requestId)}`,
        )
            .then((data) => {
                if (cancelled) return;
                setRequest(data);
                setNotFound(false);
                setError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                setRequest(null);
                if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
                    setNotFound(true);
                    setError(null);
                } else {
                    setNotFound(false);
                    setError(err instanceof Error ? err.message : "Could not load donation request.");
                }
            })
            .finally(() => {
                if (cancelled) return;
                setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [requestId, refreshKey]);

    function retryFetch() {
        setLoading(true);
        setError(null);
        setNotFound(false);
        setRefreshKey((k) => k + 1);
    }

    function closeModal() {
        if (confirming) return;
        setModalOpen(false);
        setConfirmError(null);
        donateBtnRef.current?.focus();
    }

    function openConfirmModal() {
        if (!session?.user) {
            toast.error("Please sign in to confirm a donation request.");
            router.push(`/login?redirectTo=${encodeURIComponent(`/donation-requests/${requestId}`)}`);
            return;
        }
        setConfirmError(null);
        setModalOpen(true);
    }

    async function confirmDonation() {
        if (!request || confirming) return;
        setConfirming(true);
        setConfirmError(null);

        try {
            const updated = await apiRequest<DonationRequestDetail>(
                `/api/v1/requests/${encodeURIComponent(request._id)}/confirm`,
                { method: "POST" },
            );
            setRequest(updated);
            setJustConfirmed(true);
            setModalOpen(false);
            toast.success("Donation confirmed! Status is now In Progress.");
        } catch (err) {
            if (err instanceof ApiError && (err.code === "REQUEST_ALREADY_TAKEN" || err.status === 409)) {
                toast.error("This request has already been taken by another donor.");
                setModalOpen(false);
                retryFetch();
                return;
            }
            if (err instanceof ApiError && err.status === 401) {
                toast.error("Your session has expired. Please sign in again.");
                setModalOpen(false);
                router.push(`/login?redirectTo=${encodeURIComponent(`/donation-requests/${requestId}`)}`);
                return;
            }
            const message = err instanceof Error ? err.message : "Could not confirm donation request.";
            setConfirmError(message);
            toast.error(message);
        } finally {
            setConfirming(false);
        }
    }

    // Reference behavior: Escape closes the modal.
    useEffect(() => {
        if (!modalOpen) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && !confirming) {
                setModalOpen(false);
                setConfirmError(null);
            }
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [modalOpen, confirming]);

    if (loading) {
        return (
            <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col gap-8">
                <Link
                    href="/donation-requests"
                    className="inline-flex items-center gap-2 min-h-[44px] px-2 -ml-2 w-fit rounded text-on-surface-variant hover:text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Back to donation requests</span>
                </Link>
                <div role="status" aria-live="polite" className="rounded-lg border border-outline-variant bg-surface-container-lowest p-12 flex flex-col items-center justify-center gap-3 text-on-surface-variant">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" aria-hidden="true" />
                    <span className="font-body text-body-md">Loading donation request details...</span>
                </div>
                <Chatbot />
            </div>
        );
    }

    if (notFound || !request) {
        return (
            <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col gap-8">
                <Link
                    href="/donation-requests"
                    className="inline-flex items-center gap-2 min-h-[44px] px-2 -ml-2 w-fit rounded text-on-surface-variant hover:text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Back to donation requests</span>
                </Link>
                <div role={error ? "alert" : "status"} className="max-w-2xl mx-auto w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-6 py-14 sm:py-16 text-center flex flex-col items-center gap-4">
                    <div className={`w-14 h-14 rounded-full flex items-center justify-center ${error ? "bg-error-container text-on-error-container" : "bg-surface-container-low text-on-surface-variant"}`}>
                        {error ? <AlertCircle className="w-6 h-6" aria-hidden="true" /> : <Droplet className="w-6 h-6" aria-hidden="true" />}
                    </div>
                    <div className="flex flex-col gap-1.5 max-w-md">
                        <h1 className="font-title text-title-lg text-on-surface">
                            {error ? "Could not load donation request" : "Donation request not found"}
                        </h1>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty">
                            {error ?? "This request is no longer available—it may have already been confirmed by another donor, completed, or removed."}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
                        {error && (
                            <button
                                type="button"
                                onClick={retryFetch}
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                                <span>Try again</span>
                            </button>
                        )}
                        <Link
                            href="/donation-requests"
                            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <span>Browse pending requests</span>
                        </Link>
                    </div>
                </div>
                <Chatbot />
            </div>
        );
    }

    const isPending = request.status === "pending";
    const statusLabel = STATUS_LABEL[request.status];
    const statusColors = STATUS_COLORS[request.status];

    return (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col gap-8">
            {/* Back Navigation + Page Header */}
            <div className="flex flex-col gap-4">
                <Link
                    href="/donation-requests"
                    className="inline-flex items-center gap-2 min-h-[44px] px-2 -ml-2 w-fit rounded text-on-surface-variant hover:text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Back to donation requests</span>
                </Link>

                <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-outline-variant">
                    <div className="flex flex-col gap-1.5">
                        <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                            Recipient
                        </span>
                        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                            {request.recipientName}
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-tint text-primary font-mono text-title-lg">
                            <Droplet className="w-4 h-4" aria-hidden="true" />
                            {request.bloodGroup}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-label-lg ${statusColors}`}>
                            <Clock className="w-4 h-4" aria-hidden="true" />
                            {statusLabel}
                        </span>
                    </div>
                </div>
            </div>

            {/* Main 2-Column Detail Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">

                {/* Left Column: Hospital, Location, Date & Request Message */}
                <div className="lg:col-span-8 flex flex-col gap-6">

                    {/* Donation Details Card */}
                    <section aria-labelledby="donation-info-heading" className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6 sm:p-8 flex flex-col gap-6">
                        <h2 id="donation-info-heading" className="font-title text-title-lg text-on-surface">
                            Donation details
                        </h2>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <div className="flex items-start gap-3">
                                <span className="w-10 h-10 rounded bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0">
                                    <Building2 className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Hospital name</dt>
                                    <dd className="font-title text-title-md text-on-surface">{request.hospital}</dd>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <span className="w-10 h-10 rounded bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0">
                                    <MapPin className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">District &amp; upazila</dt>
                                    <dd className="font-title text-title-md text-on-surface">{request.upazila}, {request.district}</dd>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <span className="w-10 h-10 rounded bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0">
                                    <Calendar className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Donation date &amp; time</dt>
                                    <dd className="font-title text-title-md text-on-surface tabular-nums">{formatDateTime(request.donationDate)}</dd>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <span className="w-10 h-10 rounded bg-primary-tint text-primary flex items-center justify-center shrink-0">
                                    <Droplet className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Blood group required</dt>
                                    <dd className="font-mono text-title-md text-primary">{request.bloodGroup}</dd>
                                </div>
                            </div>
                        </dl>

                        {/* Full Address */}
                        <div className="pt-5 border-t border-outline-variant flex items-start gap-3">
                            <span className="w-10 h-10 rounded bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0">
                                <Navigation className="w-5 h-5" aria-hidden="true" />
                            </span>
                            <div className="flex flex-col gap-0.5">
                                <span className="font-label text-label-sm text-on-surface-variant">Full hospital address</span>
                                <p className="font-body text-body-lg text-on-surface text-pretty">
                                    {request.address}
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Request Message Card */}
                    <section aria-labelledby="request-message-heading" className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6 sm:p-8 flex flex-col gap-3">
                        <h2 id="request-message-heading" className="font-title text-title-lg text-on-surface">
                            Request message
                        </h2>
                        <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty leading-relaxed">
                            {request.message || "No additional message provided."}
                        </p>
                    </section>

                </div>

                {/* Right Column: Blood Group Emphasis & Donate Action Card */}
                <aside aria-label="Respond to donation request" className="lg:col-span-4 flex flex-col gap-4">
                    <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6 flex flex-col gap-5">

                        {/* Blood Group Highlight */}
                        <div className="rounded-md bg-primary-tint p-4 flex items-center justify-between gap-4">
                            <div className="flex flex-col gap-0.5">
                                <span className="font-label text-label-sm uppercase tracking-wider text-primary">
                                    Blood group
                                </span>
                                <span className="font-body text-body-md text-on-surface">
                                    Whole blood unit
                                </span>
                            </div>
                            <span className="font-mono text-headline-lg-mobile md:text-headline-lg text-primary leading-none">
                                {request.bloodGroup}
                            </span>
                        </div>

                        {/* Current Status Summary */}
                        <div className="flex items-center justify-between py-3 border-y border-outline-variant">
                            <span className="font-label text-label-lg text-on-surface-variant">
                                Current status
                            </span>
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm ${statusColors}`}>
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                {statusLabel}
                            </span>
                        </div>

                        {/* Success Confirmation Banner */}
                        {justConfirmed && (
                            <div role="status" className="rounded border border-success/30 bg-success-container px-4 py-3 text-on-success-container flex items-start gap-2.5">
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-success" aria-hidden="true" />
                                <span className="font-body text-body-md">
                                    Thank you! Your donation commitment is confirmed
                                    and the status is now In Progress.
                                </span>
                            </div>
                        )}

                        {/* Primary Donate Action */}
                        <button
                            ref={donateBtnRef}
                            type="button"
                            disabled={!isPending}
                            onClick={openConfirmModal}
                            className={
                                !isPending
                                    ? "inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-3 rounded bg-surface-container text-on-surface-variant opacity-70 cursor-not-allowed font-label text-label-lg"
                                    : "inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-3 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98]"
                            }
                        >
                            <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                            <span>{isPending ? "Donate blood" : `Status: ${statusLabel}`}</span>
                        </button>

                        <p className="font-body text-body-md text-on-surface-variant text-pretty">
                            Confirming will mark this request as In Progress and
                            share your donor availability with the requester.
                        </p>

                    </div>
                </aside>

            </div>

            {/* Confirmation Modal */}
            {modalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="donate-modal-title"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) closeModal();
                    }}
                    className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
                >
                    <div className="w-full max-w-md rounded-lg bg-surface-container-lowest border border-outline-variant p-6 sm:p-7 flex flex-col gap-5">

                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <span className="w-10 h-10 rounded-full bg-primary-tint text-primary flex items-center justify-center shrink-0">
                                    <HeartHandshake className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div>
                                    <h2 id="donate-modal-title" className="font-title text-title-lg text-on-surface">
                                        Confirm blood donation
                                    </h2>
                                    <p className="font-body text-body-md text-on-surface-variant">
                                        Review your donor details before confirming.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close confirmation dialog"
                                autoFocus
                                onClick={closeModal}
                                className="inline-flex items-center justify-center w-11 h-11 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <X className="w-5 h-5" aria-hidden="true" />
                            </button>
                        </div>

                        {/* Read-only Donor & Request Summary */}
                        <div className="rounded-md border border-outline-variant bg-surface p-4 flex flex-col gap-3">
                            <div className="flex flex-col gap-0.5">
                                <span className="font-label text-label-sm text-on-surface-variant">Donor name</span>
                                <span className="font-title text-title-md text-on-surface">{session?.user?.name ?? "Signed-in Donor"}</span>
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <span className="font-label text-label-sm text-on-surface-variant">Donor email</span>
                                <span className="font-body text-body-md text-on-surface">{session?.user?.email ?? "—"}</span>
                            </div>
                            <div className="pt-2.5 border-t border-outline-variant flex items-center justify-between gap-2">
                                <span className="font-body text-body-md text-on-surface-variant">
                                    {request.recipientName} · {request.hospital}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-primary-tint text-primary font-mono text-mono-md">
                                    {request.bloodGroup}
                                </span>
                            </div>
                        </div>

                        {confirmError && (
                            <p role="alert" className="font-body text-body-md text-error">
                                {confirmError}
                            </p>
                        )}

                        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={confirming}
                                onClick={closeModal}
                                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                            >
                                <span>Cancel</span>
                            </button>
                            <button
                                type="button"
                                disabled={confirming}
                                onClick={confirmDonation}
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                            >
                                {confirming ? (
                                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <Check className="w-4 h-4" aria-hidden="true" />
                                )}
                                <span>{confirming ? "Confirming..." : "Confirm donation"}</span>
                            </button>
                        </div>

                    </div>
                </div>
            )}

            {/* Floating DropBuddy AI Blood Donation Chatbot */}
            <Chatbot />
        </div>
    );
}
