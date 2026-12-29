import Link from "next/link";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";

/**
 * Minimal distraction-free brand header shared by the three payment pages:
 * logo on the left, a status pill on the right (tone varies per page).
 */
export function PaymentHeader({
    icon: Icon,
    label,
    tone = "neutral",
}: {
    icon: LucideIcon;
    label: string;
    tone?: "neutral" | "success";
}) {
    return (
        <header className="bg-surface-container-lowest border-b border-outline-variant">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2.5 text-on-surface rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <Image
                        src="/logo.svg"
                        alt="dropbuddy logo"
                        width={32}
                        height={32}
                        className="w-8 h-8 rounded-sm shrink-0"
                    />
                    <span className="font-display text-title-lg tracking-tight">
                        <span className="text-on-surface">drop</span>
                        <span className="text-on-surface-variant">buddy</span>
                    </span>
                </Link>

                <div
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border ${
                        tone === "success"
                            ? "bg-success-container text-on-success-container border-success/20"
                            : "bg-surface-container-low border-outline-variant text-on-surface-variant"
                    }`}
                >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${tone === "success" ? "" : "text-secondary"}`} aria-hidden="true" />
                    <span className="font-label text-label-sm">{label}</span>
                </div>
            </div>
        </header>
    );
}
