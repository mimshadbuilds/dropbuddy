"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { Geist, Geist_Mono, Alata, Instrument_Sans, Source_Code_Pro } from "next/font/google";
import { AlertCircle, Home, RotateCw } from "lucide-react";
import { MinimalHeader } from "@/components/shared/MinimalHeader";
import "./globals.css";

// global-error replaces the root layout, so it must supply its own fonts
// (same variables as app/layout.tsx for the --font-* chain in globals.css).
const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

const alata = Alata({
    variable: "--font-alata",
    subsets: ["latin"],
    weight: "400",
});

const instrumentSans = Instrument_Sans({
    variable: "--font-instrument-sans",
    subsets: ["latin"],
    weight: ["400", "600"],
});

const sourceCodePro = Source_Code_Pro({
    variable: "--font-source-code-pro",
    subsets: ["latin"],
    weight: "600",
});

export default function GlobalError({
    error,
    retry,
}: {
    error: unknown;
    retry: () => void;
}) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        // global-error must include html and body tags
        <html
            lang="en"
            className={`${geistSans.variable} ${geistMono.variable} ${alata.variable} ${instrumentSans.variable} ${sourceCodePro.variable} h-full antialiased`}
        >
            <body className="min-h-full flex flex-col bg-surface text-on-surface font-body antialiased">
                {/* metadata export is not supported in global-error — use React <title> */}
                <title>dropbuddy — Something Went Wrong</title>

                <MinimalHeader />

                {/* Centered Global Error Card */}
                <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
                    <section
                        aria-labelledby="global-error-heading"
                        className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-lg p-6 sm:p-10 flex flex-col items-center text-center gap-6"
                    >
                        {/* Simple Error Icon */}
                        <div className="w-16 h-16 rounded-full bg-error-container text-on-error-container flex items-center justify-center border border-error/15">
                            <AlertCircle className="w-8 h-8" aria-hidden="true" />
                        </div>

                        {/* Friendly Heading & User-Friendly Explanation */}
                        <div className="flex flex-col items-center gap-2.5">
                            <h1
                                id="global-error-heading"
                                className="font-headline text-headline-lg text-on-surface text-balance"
                            >
                                Something Went Wrong
                            </h1>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-md">
                                We ran into an unexpected issue while loading this page. Your account and information are
                                safe&mdash;please try again or return to the homepage.
                            </p>
                        </div>

                        {/* Actions */}
                        <div className="w-full flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                            <Link
                                href="/"
                                className="min-h-11 px-5 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Return to Homepage</span>
                            </Link>

                            <button
                                type="button"
                                onClick={() => retry()}
                                className="min-h-11 px-6 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Try Again</span>
                            </button>
                        </div>

                        {/* Calm Support Note */}
                        <p className="font-body text-body-md text-on-surface-variant pt-2 border-t border-outline-variant w-full">
                            If this problem continues, please contact DropBuddy support for assistance.
                        </p>
                    </section>
                </main>
            </body>
        </html>
    );
}
