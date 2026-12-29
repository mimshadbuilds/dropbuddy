import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Compass, Droplet, HeartHandshake, Home, LogIn, Search } from "lucide-react";
import { MinimalHeader } from "@/components/shared/MinimalHeader";

export const metadata: Metadata = {
    title: "dropbuddy — Page Not Found (404)",
};

const QUICK_LINKS = [
    { href: "/search", label: "Search Donors", icon: Search },
    { href: "/dashboard/funding", label: "Funding", icon: HeartHandshake },
    { href: "/login", label: "Sign In", icon: LogIn },
];

export default function NotFound() {
    return (
        <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body antialiased">
            <MinimalHeader />

            {/* Centered 404 Not Found Card */}
            <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
                <section
                    aria-labelledby="not-found-heading"
                    className="w-full max-w-xl bg-surface-container-lowest border border-outline-variant rounded-lg p-6 sm:p-10 flex flex-col items-center text-center gap-6"
                >
                    {/* Visually Appealing 404 Indicator */}
                    <div className="inline-flex items-center gap-4 px-5 py-3 rounded-full bg-surface-container-low border border-outline-variant">
                        <div className="w-11 h-11 rounded-full bg-primary-tint text-primary flex items-center justify-center shrink-0">
                            <Compass className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="flex items-baseline gap-2 pr-1">
                            <span className="font-display text-headline-lg text-primary tracking-tight tabular-nums leading-none">
                                404
                            </span>
                            <span className="font-label text-label-sm text-on-surface-variant uppercase tracking-wider">
                                Not Found
                            </span>
                        </div>
                    </div>

                    {/* Heading & Explanation */}
                    <div className="flex flex-col items-center gap-2.5">
                        <h1
                            id="not-found-heading"
                            className="font-headline text-headline-lg text-on-surface text-balance"
                        >
                            Page Not Found
                        </h1>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-md">
                            The page you are looking for doesn&rsquo;t exist or may have been moved. You can return to the
                            homepage or explore one of the available pages below.
                        </p>
                    </div>

                    {/* Primary & Secondary Actions */}
                    <div className="w-full flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-center gap-3">
                        <Link
                            href="/donation-requests"
                            className="min-h-11 px-5 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <Droplet className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                            <span>Explore Donation Requests</span>
                        </Link>

                        <Link
                            href="/"
                            className="min-h-11 px-6 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Back to Homepage</span>
                        </Link>
                    </div>

                    {/* Secondary Navigation Links to Available Pages */}
                    <div className="w-full pt-5 border-t border-outline-variant flex flex-col gap-3">
                        <span className="font-label text-label-sm text-on-surface-variant">
                            Or jump directly to an available page
                        </span>

                        <nav
                            aria-label="Available DropBuddy pages"
                            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left"
                        >
                            {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
                                <Link
                                    key={href}
                                    href={href}
                                    className="min-h-11 px-3.5 py-2.5 rounded-md bg-surface-container-low hover:bg-surface-container border border-outline-variant flex items-center justify-between gap-2 text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    <span className="inline-flex items-center gap-2 font-label text-label-sm">
                                        <Icon className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                                        <span>{label}</span>
                                    </span>
                                    <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                                </Link>
                            ))}
                        </nav>
                    </div>
                </section>
            </main>
        </div>
    );
}
