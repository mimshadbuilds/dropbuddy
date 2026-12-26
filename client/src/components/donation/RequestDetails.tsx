"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Droplet,
    HeartHandshake,
    MapPin,
    Navigation,
    X,
} from "lucide-react";
import { Chatbot } from "../home/Chatbot";

export function RequestDetails() {
    const [modalOpen, setModalOpen] = useState(false);
    const [confirmed, setConfirmed] = useState(false);
    const donateBtnRef = useRef<HTMLButtonElement>(null);

    function closeModal() {
        setModalOpen(false);
        donateBtnRef.current?.focus();
    }

    function confirmDonation() {
        setConfirmed(true);
        setModalOpen(false);
    }

    // Reference behavior: Escape closes the modal.
    useEffect(() => {
        if (!modalOpen) return;
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setModalOpen(false);
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [modalOpen]);

    // Pending vs. confirmed status colors (header + sidebar badges share this).
    const statusColors = confirmed
        ? "bg-secondary-container text-on-secondary-container"
        : "bg-warning-container text-on-warning-container";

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
                            Tahmidul Hasan
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-tint text-primary font-mono text-title-lg">
                            <Droplet className="w-4 h-4" aria-hidden="true" />
                            A+
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-label-lg ${statusColors}`}>
                            <Clock className="w-4 h-4" aria-hidden="true" />
                            {confirmed ? "In Progress" : "Pending"}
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
                                    <dd className="font-title text-title-md text-on-surface">Dhaka Medical College Hospital</dd>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <span className="w-10 h-10 rounded bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0">
                                    <MapPin className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">District &amp; upazila</dt>
                                    <dd className="font-title text-title-md text-on-surface">Shahbagh, Dhaka</dd>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <span className="w-10 h-10 rounded bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0">
                                    <Calendar className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Donation date &amp; time</dt>
                                    <dd className="font-title text-title-md text-on-surface tabular-nums">22 Dec 2026 · 10:30 AM</dd>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <span className="w-10 h-10 rounded bg-primary-tint text-primary flex items-center justify-center shrink-0">
                                    <Droplet className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div className="flex flex-col gap-0.5">
                                    <dt className="font-label text-label-sm text-on-surface-variant">Blood group required</dt>
                                    <dd className="font-mono text-title-md text-primary">A+</dd>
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
                                    Secretariat Road, Ward 4, Dhaka Medical College
                                    Hospital Campus, Shahbagh, Dhaka 1000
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
                            Urgent A+ blood needed for an upcoming surgical
                            procedure at Ward 4, Dhaka Medical College Hospital.
                            Please arrive 30 minutes prior to the scheduled time
                            and check in with the duty nurse at the blood bank
                            desk.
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
                                A+
                            </span>
                        </div>

                        {/* Current Status Summary */}
                        <div className="flex items-center justify-between py-3 border-y border-outline-variant">
                            <span className="font-label text-label-lg text-on-surface-variant">
                                Current status
                            </span>
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm ${statusColors}`}>
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                {confirmed ? "In Progress" : "Pending"}
                            </span>
                        </div>

                        {/* Success Confirmation Banner */}
                        {confirmed && (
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
                            disabled={confirmed}
                            onClick={() => setModalOpen(true)}
                            className={
                                confirmed
                                    ? "inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-3 rounded bg-surface-container text-on-surface-variant opacity-70 cursor-not-allowed font-label text-label-lg"
                                    : "inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-3 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98]"
                            }
                        >
                            <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                            <span>{confirmed ? "Donation confirmed" : "Donate blood"}</span>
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
                                <span className="font-title text-title-md text-on-surface">Nadia Rahman</span>
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <span className="font-label text-label-sm text-on-surface-variant">Donor email</span>
                                <span className="font-body text-body-md text-on-surface">nadia.rahman@dropbuddy.org</span>
                            </div>
                            <div className="pt-2.5 border-t border-outline-variant flex items-center justify-between gap-2">
                                <span className="font-body text-body-md text-on-surface-variant">
                                    Tahmidul Hasan · Dhaka Medical
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-primary-tint text-primary font-mono text-mono-md">
                                    A+
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={closeModal}
                                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <span>Cancel</span>
                            </button>
                            <button
                                type="button"
                                onClick={confirmDonation}
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <Check className="w-4 h-4" aria-hidden="true" />
                                <span>Confirm donation</span>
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
