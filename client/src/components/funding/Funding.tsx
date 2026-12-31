"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
    ArrowRight,
    Ambulance,
    Check,
    ChevronLeft,
    ChevronRight,
    CreditCard,
    HeartHandshake,
    Lock,
    ShieldCheck,
    Wallet,
    X,
} from "lucide-react";
import { useSession } from "../../app/lib/auth-client";
import { apiRequest, apiRequestPaginated, type Pagination } from "@/lib/api";
import { formatBDT, formatDateTime } from "@/lib/format";

// Payment summary as returned by GET /api/v1/payments/me and
// GET /api/v1/payments/verify/:tranId (amount is integer poisha).
type PaymentSummary = {
    id: string;
    userId: string;
    tranId: string;
    amount: number;
    currency: string;
    gateway: string;
    status: string;
    createdAt: string;
    updatedAt: string;
};

type FundingRecord = {
    id: string;
    name: string;
    email: string;
    tranId: string;
    amount: number;
    date: string;
    status: string;
};

// Static samples: no platform totals endpoint exists yet
// (backend is source of truth — no frontend-only platform totals).
const SAMPLE_TOTAL = 12480;
const SAMPLE_EMERGENCY = 8920;
const PRESET_AMOUNTS = [10, 25, 50, 100];
const PURPOSES = ["Emergency Logistics", "Hospital Kit Support", "Donor Outreach", "General Fund"];
const PAGE_SIZE = 100; // backend pagination max limit

const EMPTY_PAGINATION: Pagination = { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 };

type HistoryState = {
    key: string | null;
    status: "ready" | "error";
    records: FundingRecord[];
    pagination: Pagination;
};

const presetInactive =
    "min-h-[40px] rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low font-title text-body-md text-on-surface tabular-nums";
const presetActive =
    "min-h-[40px] rounded border border-primary bg-primary-tint font-title text-body-md text-primary tabular-nums";

export function Funding() {
    const { data: session } = useSession();
    const user = session?.user;

    const [history, setHistory] = useState<HistoryState>({
        key: null,
        status: "ready",
        records: [],
        pagination: EMPTY_PAGINATION,
    });
    const [page, setPage] = useState(1);
    const [retry, setRetry] = useState(0);
    const [raised] = useState(SAMPLE_TOTAL);
    const [banner, setBanner] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [amount, setAmount] = useState(25);
    const [preset, setPreset] = useState(25);
    const [purpose, setPurpose] = useState(PURPOSES[0]);
    const [submitting, setSubmitting] = useState(false);
    const giveFundBtnRef = useRef<HTMLButtonElement>(null);
    const closeModalBtnRef = useRef<HTMLButtonElement>(null);

    function closeModal() {
        if (submitting) return;
        setModalOpen(false);
        giveFundBtnRef.current?.focus();
    }

    // Move focus into the dialog on open; Escape closes and returns focus to trigger.
    useEffect(() => {
        if (!modalOpen) return;
        closeModalBtnRef.current?.focus();
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && !submitting) {
                setModalOpen(false);
                giveFundBtnRef.current?.focus();
            }
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [modalOpen, submitting]);

    const key = user ? `${user.id}:${page}:${retry}` : null;
    const historyStatus = key === null ? "guest" : history.key === key ? history.status : "loading";
    const records = history.key === key ? history.records : [];
    const pagination = history.key === key ? history.pagination : EMPTY_PAGINATION;

    // Backend-paginated own history. Guests are view-only: no fetch, no records.
    useEffect(() => {
        if (!key || !user) return;
        let cancelled = false;
        apiRequestPaginated<PaymentSummary>(`/api/v1/payments/me?page=${page}&limit=${PAGE_SIZE}`)
            .then(({ data, pagination: info }) => {
                if (cancelled) return;
                setHistory({
                    key,
                    status: "ready",
                    records: data.map((p) => ({
                        id: p.id,
                        name: user.name,
                        email: user.email,
                        tranId: p.tranId,
                        amount: p.amount,
                        date: formatDateTime(p.createdAt).split(" • ")[0],
                        status: p.status,
                    })),
                    pagination: info,
                });
            })
            .catch((error) => {
                if (cancelled) return;
                toast.error(error instanceof Error ? error.message : "Could not load payment history.");
                setHistory((prev) => ({
                    ...prev,
                    key,
                    status: "error",
                    records: [],
                    pagination: EMPTY_PAGINATION,
                }));
            });
        return () => {
            cancelled = true;
        };
    }, [key, page, user]);

    // Only successful contributions count toward "Your Contributions";
    // the history table still shows every status.
    const yours = records
        .filter((r) => r.status === "success")
        .reduce((sum, r) => sum + r.amount, 0);

    const currentPage = pagination.page;
    const totalPages = pagination.totalPages;
    const startIdx = (currentPage - 1) * PAGE_SIZE;

    function openModal() {
        if (!user) {
            toast.error("Please sign in to contribute.");
            return;
        }
        setModalOpen(true);
    }

    function submitFund(event: FormEvent) {
        event.preventDefault();
        if (submitting) return;
        const poisha = Math.round((amount || 25) * 100);
        if (!Number.isInteger(poisha) || poisha < 1) {
            toast.error("Please choose a valid amount (minimum 1 BDT).");
            return;
        }

        setSubmitting(true);
        (async () => {
            try {
                // POST /api/v1/payments/init — amount is integer poisha, currency BDT.
                // Identity comes from the JWT; the response only has the gateway
                // session. The browser then redirects to the gateway URL.
                const payment = await apiRequest<{ gatewayUrl: string; tranId: string }>(
                    "/api/v1/payments/init",
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ amount: poisha, currency: "BDT" }),
                    },
                );
                window.location.href = payment.gatewayUrl;
            } catch (error) {
                toast.error(error instanceof Error ? error.message : "Could not start the payment.");
            } finally {
                setSubmitting(false);
            }
        })();
    }

    return (
        <>
            {/* Page Heading & Give Fund CTA */}
            <section aria-label="Funding page heading" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg text-on-surface text-balance">Funding &amp; Contributions</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Support urgent blood transport, cold-chain kits, and donor outreach through verified contributions.
                    </p>
                </div>

                <button
                    ref={giveFundBtnRef}
                    type="button"
                    onClick={openModal}
                    className="min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg inline-flex items-center gap-2 shrink-0 transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-primary"
                >
                    <HeartHandshake className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Give Fund</span>
                </button>
            </section>

            {/* Payment Confirmation Banner */}
            {banner && (
                <div className="rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-3 flex items-center justify-between gap-3" role="status" aria-live="polite">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                            <Check className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <p className="font-body text-body-md text-on-surface text-pretty">{banner}</p>
                    </div>
                    <button
                        type="button"
                        aria-label="Dismiss notification"
                        onClick={() => setBanner("")}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus:ring-primary"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>
            )}

            {/* Relevant Funding Information (3 Summary Cards) */}
            <section aria-label="Funding summary" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                            <p className="font-label text-label-lg text-on-surface-variant">Total Funds Raised</p>
                            <p className="font-display text-headline-lg text-on-surface tabular-nums">{raised.toLocaleString()} BDT</p>
                        </div>
                        <div className="w-11 h-11 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                            <Wallet className="w-5 h-5" aria-hidden="true" />
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                        <span className="font-body text-label-sm text-on-surface-variant truncate">
                            {pagination.total} contributions in your history
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap shrink-0">Sample preview</span>
                    </div>
                </article>

                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                            <p className="font-label text-label-lg text-on-surface-variant">Emergency Logistics</p>
                            <p className="font-display text-headline-lg text-on-surface tabular-nums">{SAMPLE_EMERGENCY.toLocaleString()} BDT</p>
                        </div>
                        <div className="w-11 h-11 rounded-md bg-primary-tint text-primary flex items-center justify-center shrink-0">
                            <Ambulance className="w-5 h-5" aria-hidden="true" />
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                        <span className="font-body text-label-sm text-on-surface-variant truncate">Cold-chain &amp; kits</span>
                        <span className="font-label text-label-sm text-on-surface-variant tabular-nums whitespace-nowrap shrink-0">Sample preview · 71% allocated</span>
                    </div>
                </article>

                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                            <p className="font-label text-label-lg text-on-surface-variant">
                                {pagination.totalPages > 1 ? "Your Contributions (this page)" : "Your Contributions"}
                            </p>
                            <p className="font-display text-headline-lg text-on-surface tabular-nums">{formatBDT(yours)}</p>
                        </div>
                        <div className="w-11 h-11 rounded-md bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                        <span className="font-body text-label-sm text-on-surface-variant truncate">Processed via Secure Checkout</span>
                        <button type="button" onClick={openModal} className="font-label text-label-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus:ring-primary rounded-sm">
                            Contribute again
                        </button>
                    </div>
                </article>
            </section>

            {/* Funding Records Section */}
            <section aria-label="Funding records" className="flex flex-col gap-4 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                        <h2 className="font-title text-title-lg text-on-surface">Your Payment History</h2>
                        <p className="font-body text-body-md text-on-surface-variant">History of your contributions supporting DropBuddy operations.</p>
                    </div>
                    <p className="font-body text-body-md text-on-surface-variant tabular-nums shrink-0">
                        {historyStatus === "ready"
                            ? `Showing ${pagination.total === 0 ? 0 : startIdx + 1}–${startIdx + records.length} of ${pagination.total} contributions`
                            : historyStatus === "loading"
                                ? "Loading payment history…"
                                : historyStatus === "error"
                                    ? "Payment history unavailable"
                                    : "Sign in to view your contribution history"}
                    </p>
                </div>

                <div className="flex flex-col gap-4 min-w-0">
                    {historyStatus !== "ready" || records.length === 0 ? (
                        <div
                            role={historyStatus === "error" ? "alert" : "status"}
                            className="bg-surface-container-lowest border border-outline-variant rounded-lg px-5 py-8 flex flex-col items-center gap-3 text-center"
                        >
                            <p className="font-body text-body-md text-on-surface-variant">
                                {historyStatus === "loading" && "Loading payment history…"}
                                {historyStatus === "error" && "Could not load payment history. Please try again."}
                                {historyStatus === "guest" && "Sign in to view your contribution history."}
                                {historyStatus === "ready" && "No contributions yet."}
                            </p>
                            {historyStatus === "error" && (
                                <button
                                    type="button"
                                    onClick={() => setRetry((value) => value + 1)}
                                    className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    Retry
                                </button>
                            )}
                        </div>
                    ) : (
                    <>
                    {/* Desktop Table */}
                    <div className="hidden xl:block bg-surface-container-lowest border border-outline-variant rounded-lg overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-surface-container-low border-b border-outline-variant">
                                    <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Contributor</th>
                                    <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Tran Id</th>
                                    <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Amount</th>
                                    <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Funding Date</th>
                                    <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider text-right">Payment Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant">
                                {records.map((item) => (
                                    <tr key={item.id} className="hover:bg-surface-container-low/50 transition-colors duration-state-change ease-state-change">
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-9 h-9 rounded-full bg-primary-tint text-primary flex items-center justify-center font-title text-label-sm shrink-0">{item.name.charAt(0)}</div>
                                                <div className="min-w-0">
                                                    <p className="font-title text-body-md text-on-surface truncate">{item.name}</p>
                                                    <p className="font-body text-label-sm text-on-surface-variant truncate">{item.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4">
                                            <span className="font-mono text-mono-md text-on-surface break-all">{item.tranId}</span>
                                        </td>
                                        <td className="px-4 py-4">
                                            <span className="font-mono text-mono-md text-on-surface tabular-nums font-semibold">{formatBDT(item.amount)}</span>
                                        </td>
                                        <td className="px-4 py-4">
                                            <span className="font-body text-body-md text-on-surface-variant whitespace-nowrap">{item.date}</span>
                                        </td>
                                        <td className="px-5 py-4 text-right">
                                            <span className="font-body text-label-sm text-on-surface-variant whitespace-nowrap">{item.status}</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile & Tablet Stacked Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:hidden">
                        {records.map((item) => (
                            <article key={item.id} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-9 h-9 rounded-full bg-primary-tint text-primary flex items-center justify-center font-title text-label-sm shrink-0">{item.name.charAt(0)}</div>
                                        <div className="min-w-0">
                                            <h3 className="font-title text-title-md text-on-surface truncate">{item.name}</h3>
                                            <p className="font-body text-label-sm text-on-surface-variant truncate">{item.email}</p>
                                        </div>
                                    </div>
                                    <span className="font-mono text-mono-md text-on-surface tabular-nums font-semibold shrink-0">{formatBDT(item.amount)}</span>
                                </div>

                                <div className="pt-3 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-body text-label-sm text-on-surface-variant">{item.date} • {item.tranId}</span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">{item.status}</span>
                                </div>
                            </article>
                        ))}
                    </div>
                    </>
                    )}
                </div>

                {/* Pagination Bar — driven by backend pagination */}
                {historyStatus === "ready" && pagination.total > 0 && (
                <nav aria-label="Pagination" className="bg-surface-container-lowest border border-outline-variant rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <p className="font-body text-body-md text-on-surface-variant tabular-nums">Page {currentPage} of {totalPages}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <button
                            type="button"
                            disabled={currentPage <= 1}
                            onClick={() => setPage(currentPage - 1)}
                            className="min-h-[38px] px-3 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus:ring-primary"
                        >
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                            <span>Prev</span>
                        </button>
                        {Array.from({ length: totalPages }, (_, index) => index + 1).map((p) => (
                            <button
                                key={p}
                                type="button"
                                aria-current={p === currentPage ? "page" : undefined}
                                onClick={() => setPage(p)}
                                className={`min-h-[38px] min-w-[38px] px-3 py-1.5 rounded border font-label text-label-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus:ring-primary ${
                                    p === currentPage
                                        ? "bg-primary text-on-primary border-primary"
                                        : "bg-surface-container-lowest text-on-surface border-outline-variant hover:bg-surface-container-low"
                                }`}
                            >
                                {p}
                            </button>
                        ))}
                        <button
                            type="button"
                            disabled={currentPage >= totalPages}
                            onClick={() => setPage(currentPage + 1)}
                            className="min-h-[38px] px-3 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus:ring-primary"
                        >
                            <span>Next</span>
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>
                </nav>
                )}
            </section>

            {/* Give Fund Modal */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="give-fund-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={closeModal} />
                    <div className="relative z-10 w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-primary-tint text-primary flex items-center justify-center shrink-0">
                                    <CreditCard className="w-5 h-5" aria-hidden="true" />
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    <h3 id="give-fund-modal-title" className="font-title text-title-lg text-on-surface">Give Fund</h3>
                                    <p className="font-body text-body-md text-on-surface-variant">Choose an amount to continue to Secure Checkout.</p>
                                </div>
                            </div>
                            <button
                                ref={closeModalBtnRef}
                                type="button"
                                disabled={submitting}
                                aria-label="Close funding dialog"
                                onClick={closeModal}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus:ring-primary disabled:opacity-60"
                            >
                                <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>

                        <form onSubmit={submitFund} className="flex flex-col gap-4">
                            {/* Preset Amounts */}
                            <div className="flex flex-col gap-2">
                                <span className="font-label text-label-sm text-on-surface-variant">Select Amount (BDT)</span>
                                <div className="grid grid-cols-4 gap-2">
                                    {PRESET_AMOUNTS.map((value) => (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => {
                                                setAmount(value);
                                                setPreset(value);
                                            }}
                                            className={preset === value ? presetActive : presetInactive}
                                        >
                                            {value}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Custom Amount & Purpose */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Custom Amount (BDT)</span>
                                    <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        required
                                        value={amount}
                                        onChange={(event) => {
                                            const next = Number(event.target.value);
                                            setAmount(next);
                                            setPreset(PRESET_AMOUNTS.includes(next) ? next : 0);
                                        }}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary"
                                    />
                                </label>
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Fund Purpose</span>
                                    <select
                                        value={purpose}
                                        onChange={(event) => setPurpose(event.target.value)}
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                                    >
                                        {PURPOSES.map((option) => (
                                            <option key={option} value={option}>
                                                {option}
                                            </option>
                                        ))}
                                    </select>
                                    <span className="font-body text-label-sm text-on-surface-variant">
                                        For reference only — not saved with the payment.
                                    </span>
                                </label>
                            </div>

                            {/* Payment Provider Security Summary */}
                            <div className="p-3.5 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Lock className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                                    <div className="min-w-0">
                                        <p className="font-title text-label-lg text-on-surface">Secure Checkout</p>
                                        <p className="font-body text-label-sm text-on-surface-variant">Card, Apple Pay, or Google Pay • Encrypted</p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant font-mono text-mono-md text-on-surface shrink-0">Secure</span>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-1">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={closeModal}
                                    className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg focus-visible:outline-none focus-visible:ring-2 focus:ring-primary disabled:opacity-60"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="min-h-[40px] px-5 py-2 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus:ring-primary disabled:opacity-60"
                                >
                                    <span>Continue to Checkout</span>
                                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
