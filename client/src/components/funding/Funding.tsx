"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import {
    Ambulance,
    ArrowRight,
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

type FundingRecord = {
    id: string;
    initials: string;
    name: string;
    email: string;
    purpose: string;
    amount: number;
    date: string;
    method: string;
    status: string;
};

const INITIAL_RECORDS: FundingRecord[] = [
    { id: "fund-1", initials: "FK", name: "Dr. Farhana Kabir", email: "farhana.kabir@dropbuddy.org", purpose: "Emergency Logistics", amount: 150, date: "Dec 21, 2026", method: "Stripe • •••• 4242", status: "Verified" },
    { id: "fund-2", initials: "NR", name: "Nadia Rahman", email: "nadia.rahman@dropbuddy.org", purpose: "Hospital Kit Support", amount: 50, date: "Dec 19, 2026", method: "Stripe • •••• 1881", status: "Verified" },
    { id: "fund-3", initials: "TA", name: "Tariq Ahmed", email: "tariq.ahmed@dropbuddy.org", purpose: "Donor Outreach", amount: 200, date: "Dec 17, 2026", method: "Stripe • •••• 9012", status: "Verified" },
    { id: "fund-4", initials: "IC", name: "Imran Chowdhury", email: "imran.c@dropbuddy.org", purpose: "Emergency Logistics", amount: 75, date: "Dec 14, 2026", method: "Stripe • •••• 3319", status: "Verified" },
    { id: "fund-5", initials: "SA", name: "Sadia Afrin", email: "sadia.afrin@dropbuddy.org", purpose: "General Fund", amount: 40, date: "Dec 11, 2026", method: "Stripe • •••• 7740", status: "Verified" },
    { id: "fund-6", initials: "RI", name: "Rafiqul Islam", email: "rafiqul.islam@dropbuddy.org", purpose: "Hospital Kit Support", amount: 100, date: "Dec 08, 2026", method: "Stripe • •••• 5504", status: "Verified" },
    { id: "fund-7", initials: "NR", name: "Nadia Rahman", email: "nadia.rahman@dropbuddy.org", purpose: "Emergency Logistics", amount: 75, date: "Dec 03, 2026", method: "Stripe • •••• 1881", status: "Verified" },
    { id: "fund-8", initials: "NJ", name: "Nusrat Jahan", email: "nusrat.j@dropbuddy.org", purpose: "Donor Outreach", amount: 60, date: "Nov 29, 2026", method: "Stripe • •••• 6120", status: "Verified" },
];

const PRESET_AMOUNTS = [10, 25, 50, 100];
const PURPOSES = ["Emergency Logistics", "Hospital Kit Support", "Donor Outreach", "General Fund"];
const PAGE_SIZE = 5;

const presetInactive =
    "min-h-10 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low font-title text-body-md text-on-surface tabular-nums";
const presetActive =
    "min-h-10 rounded border border-primary bg-primary-tint font-title text-body-md text-primary tabular-nums";

export function Funding() {
    const [records, setRecords] = useState<FundingRecord[]>(INITIAL_RECORDS);
    const [page, setPage] = useState(1);
    const [raised, setRaised] = useState(12480);
    const [count, setCount] = useState(186);
    const [yours, setYours] = useState(125);
    // The reference shows "N contributions" until the visitor contributes, then "N verified contributions".
    const [verified, setVerified] = useState(false);
    const [banner, setBanner] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [amount, setAmount] = useState(25);
    const [preset, setPreset] = useState(25);
    const [purpose, setPurpose] = useState(PURPOSES[0]);

    const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const pageItems = records.slice(startIdx, startIdx + PAGE_SIZE);

    function openModal() {
        setModalOpen(true);
    }

    function submitFund(event: FormEvent) {
        event.preventDefault();
        const amt = Math.max(1, amount || 25);

        setRaised((value) => value + amt);
        setCount((value) => value + 1);
        setYours((value) => value + amt);
        setVerified(true);
        setRecords((list) => [
            {
                id: `fund-${Date.now()}`,
                initials: "NR",
                name: "Nadia Rahman",
                email: "nadia.rahman@dropbuddy.org",
                purpose,
                amount: amt,
                date: "Dec 22, 2026",
                method: "Stripe • •••• 1881",
                status: "Verified",
            },
            ...list,
        ]);
        setPage(1);
        setModalOpen(false);

        const message = `Stripe Checkout completed — Thank you for your $${amt.toFixed(2)} contribution to ${purpose}.`;
        setBanner(message);
        toast.success(message);
    }

    return (
        <>
            {/* Page Heading & Give Fund CTA */}
            <section aria-label="Funding page heading" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg text-on-surface text-balance">Funding &amp; Contributions</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Support urgent blood transport, cold-chain kits, and donor outreach through verified Stripe contributions.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openModal}
                    className="min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                            <p className="font-display text-headline-lg text-on-surface tabular-nums">${raised.toLocaleString()}</p>
                        </div>
                        <div className="w-11 h-11 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                            <Wallet className="w-5 h-5" aria-hidden="true" />
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                        <span className="font-body text-label-sm text-on-surface-variant truncate">
                            {count} {verified ? "verified contributions" : "contributions"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap shrink-0">Sample preview</span>
                    </div>
                </article>

                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                            <p className="font-label text-label-lg text-on-surface-variant">Emergency Logistics</p>
                            <p className="font-display text-headline-lg text-on-surface tabular-nums">$8,920</p>
                        </div>
                        <div className="w-11 h-11 rounded-md bg-primary-tint text-primary flex items-center justify-center shrink-0">
                            <Ambulance className="w-5 h-5" aria-hidden="true" />
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                        <span className="font-body text-label-sm text-on-surface-variant truncate">Cold-chain &amp; kits</span>
                        <span className="font-label text-label-sm text-on-surface-variant tabular-nums whitespace-nowrap shrink-0">71% allocated</span>
                    </div>
                </article>

                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                            <p className="font-label text-label-lg text-on-surface-variant">Your Contributions</p>
                            <p className="font-display text-headline-lg text-on-surface tabular-nums">${yours.toLocaleString()}</p>
                        </div>
                        <div className="w-11 h-11 rounded-md bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                        <span className="font-body text-label-sm text-on-surface-variant">Processed via Stripe</span>
                        <button type="button" onClick={openModal} className="font-label text-label-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm">
                            Contribute again
                        </button>
                    </div>
                </article>
            </section>

            {/* Funding Records Section */}
            <section aria-label="Funding records" className="flex flex-col gap-4 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                        <h2 className="font-title text-title-lg text-on-surface">Recent Funding Records</h2>
                        <p className="font-body text-body-md text-on-surface-variant">Transparent log of community contributions supporting DropBuddy operations.</p>
                    </div>
                    <p className="font-body text-body-md text-on-surface-variant tabular-nums shrink-0">
                        Showing {startIdx + 1}–{startIdx + pageItems.length} of {records.length} contributions
                    </p>
                </div>

                <div className="flex flex-col gap-4 min-w-0">
                    {/* Desktop Table */}
                    <div className="hidden xl:block bg-surface-container-lowest border border-outline-variant rounded-lg overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-surface-container-low border-b border-outline-variant">
                                    <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Contributor</th>
                                    <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Fund Purpose</th>
                                    <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Amount</th>
                                    <th className="px-4 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider">Funding Date</th>
                                    <th className="px-5 py-3.5 font-label text-label-sm text-on-surface-variant uppercase tracking-wider text-right">Payment Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant">
                                {pageItems.map((item) => (
                                    <tr key={item.id} className="hover:bg-surface-container-low/50 transition-colors duration-state-change ease-state-change">
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-9 h-9 rounded-full bg-primary-tint text-primary flex items-center justify-center font-title text-label-sm shrink-0">{item.initials}</div>
                                                <div className="min-w-0">
                                                    <p className="font-title text-body-md text-on-surface truncate">{item.name}</p>
                                                    <p className="font-body text-label-sm text-on-surface-variant truncate">{item.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4">
                                            <span className="font-body text-body-md text-on-surface">{item.purpose}</span>
                                        </td>
                                        <td className="px-4 py-4">
                                            <span className="font-mono text-mono-md text-on-surface tabular-nums font-semibold">${item.amount.toFixed(2)}</span>
                                        </td>
                                        <td className="px-4 py-4">
                                            <span className="font-body text-body-md text-on-surface-variant whitespace-nowrap">{item.date}</span>
                                        </td>
                                        <td className="px-5 py-4 text-right">
                                            <div className="inline-flex items-center justify-end gap-2">
                                                <span className="font-body text-label-sm text-on-surface-variant whitespace-nowrap">{item.method}</span>
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">{item.status}</span>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile & Tablet Stacked Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:hidden">
                        {pageItems.map((item) => (
                            <article key={item.id} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-9 h-9 rounded-full bg-primary-tint text-primary flex items-center justify-center font-title text-label-sm shrink-0">{item.initials}</div>
                                        <div className="min-w-0">
                                            <h3 className="font-title text-title-md text-on-surface truncate">{item.name}</h3>
                                            <p className="font-body text-label-sm text-on-surface-variant truncate">{item.purpose}</p>
                                        </div>
                                    </div>
                                    <span className="font-mono text-mono-md text-on-surface tabular-nums font-semibold shrink-0">${item.amount.toFixed(2)}</span>
                                </div>

                                <div className="pt-3 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-body text-label-sm text-on-surface-variant">{item.date} • {item.method}</span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">{item.status}</span>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>

                {/* Pagination Bar */}
                <nav aria-label="Pagination" className="bg-surface-container-lowest border border-outline-variant rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <p className="font-body text-body-md text-on-surface-variant tabular-nums">Page {currentPage} of {totalPages}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <button
                            type="button"
                            disabled={currentPage <= 1}
                            onClick={() => setPage(currentPage - 1)}
                            className="min-h-[38px] px-3 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                                className={`min-h-[38px] min-w-[38px] px-3 py-1.5 rounded border font-label text-label-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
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
                            className="min-h-[38px] px-3 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <span>Next</span>
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>
                </nav>
            </section>

            {/* Give Fund Modal */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="give-fund-modal-title">
                    <div className="fixed inset-0 bg-scrim/50" onClick={() => setModalOpen(false)} />
                    <div className="relative z-10 w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-primary-tint text-primary flex items-center justify-center shrink-0">
                                    <CreditCard className="w-5 h-5" aria-hidden="true" />
                                </div>
                                <div className="flex flex-col gap-0.5">
                                    <h3 id="give-fund-modal-title" className="font-title text-title-lg text-on-surface">Give Fund via Stripe</h3>
                                    <p className="font-body text-body-md text-on-surface-variant">Choose an amount to continue to secure Stripe Checkout.</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close funding dialog"
                                onClick={() => setModalOpen(false)}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>

                        <form onSubmit={submitFund} className="flex flex-col gap-4">
                            {/* Preset Amounts */}
                            <div className="flex flex-col gap-2">
                                <span className="font-label text-label-sm text-on-surface-variant">Select Amount (USD)</span>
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
                                            ${value}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Custom Amount & Purpose */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-sm text-on-surface-variant">Custom Amount (USD)</span>
                                    <span className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-mono-md text-on-surface-variant">$</span>
                                        <input
                                            type="number"
                                            min={1}
                                            step={1}
                                            required
                                            value={amount}
                                            onChange={(event) => setAmount(Number(event.target.value))}
                                            className="w-full rounded border border-outline-variant bg-surface-container-lowest pl-7 pr-3 py-2 font-body text-body-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary"
                                        />
                                    </span>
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
                                </label>
                            </div>

                            {/* Payment Provider Security Summary */}
                            <div className="p-3.5 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Lock className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                                    <div className="min-w-0">
                                        <p className="font-title text-label-lg text-on-surface">Stripe Checkout</p>
                                        <p className="font-body text-label-sm text-on-surface-variant">Card, Apple Pay, or Google Pay • Encrypted</p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant font-mono text-mono-md text-on-surface shrink-0">STRIPE</span>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="min-h-10 px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="min-h-10 px-5 py-2 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    <span>Continue to Stripe Checkout</span>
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
