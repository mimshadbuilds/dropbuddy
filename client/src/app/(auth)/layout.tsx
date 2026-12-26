import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
    return (
        <div className="h-dvh flex flex-col overflow-hidden">
            {/* Dedicated auth portal header */}
            <header className="sticky top-0 z-20 w-full bg-surface-container-lowest border-b border-outline-variant">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
                    {/* Left: back to homepage */}
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] px-2 -ml-2 rounded text-on-surface-variant hover:text-on-surface font-label text-label-lg shrink-0 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">Back to homepage</span>
                        <span className="sm:hidden">Home</span>
                    </Link>

                    {/* Center: brand + auth portal badge */}
                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href="/"
                            aria-label="dropbuddy home"
                            className="inline-flex items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                            <Image
                                src="/logo.svg"
                                alt="dropbuddy logo"
                                width={32}
                                height={32}
                                className="w-7 h-7 sm:w-8 sm:h-8 rounded shrink-0"
                            />
                            <span className="font-headline text-title-md sm:text-title-lg tracking-tight leading-none">
                                <span className="text-on-surface">drop</span>
                                <span className="text-on-surface-variant">buddy</span>
                            </span>
                        </Link>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary-tint text-primary font-label text-label-sm shrink-0">
                            Auth Portal
                        </span>
                    </div>

                    {/* Right: support link */}
                    <Link
                        href="/#contact"
                        className="inline-flex items-center justify-end min-h-[44px] px-2 -mr-2 rounded text-on-surface-variant hover:text-on-surface font-label text-label-lg shrink-0 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        <span className="hidden sm:inline">Need help?</span>
                        <span className="sm:hidden">Help</span>
                    </Link>
                </div>
            </header>

            {/* Scrollable, vertically centered content area */}
            <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-4">
                <div className="min-h-full flex flex-col">
                    {/* min-h-full keeps vertical centering for short content, but
                        lets the wrapper grow past the viewport so the top of a
                        tall card stays reachable (no clipped/cropped heading). */}
                    <div className="flex flex-1 flex-col items-center justify-center">
                        {children}
                    </div>

                    {/* Minimal legal footer — end of the scrollable flow */}
                    <footer className="w-full max-w-7xl mx-auto px-4 pb-2 mt-5 text-center shrink-0">
                        <p className="font-body text-body-md text-on-surface-variant mt-2">
                            © 2026 dropbuddy. All rights reserved.
                        </p>
                    </footer>
                </div>
            </main>
        </div>
    );
}
