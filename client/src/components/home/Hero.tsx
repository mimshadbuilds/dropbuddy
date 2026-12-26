"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Droplet, Search, ShieldCheck, MapPin } from "lucide-react";

export function Hero() {
    return (
        <section
            aria-labelledby="hero-heading"
            className="relative w-full min-h-[580px] lg:min-h-[680px] flex items-center overflow-hidden bg-surface-container-lowest border-b border-outline-variant"
        >
            {/* Full-bleed background image with overlay */}
            <div className="absolute inset-0 z-0">
                <Image
                    src="/hero.png"
                    alt="A volunteer blood donor smiling with a nurse in a bright modern blood donation center"
                    fill
                    priority
                    sizes="100vw"
                    className="object-cover object-right lg:object-center"
                />
                <div className="absolute inset-0 bg-surface-container-lowest/85 lg:bg-transparent lg:bg-gradient-to-r lg:from-surface-container-lowest lg:via-surface-container-lowest/90 lg:to-surface-container-lowest/10" />
            </div>

            {/* Hero content */}
            <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
                <div className="max-w-xl flex flex-col gap-6">
                    <motion.h1
                        id="hero-heading"
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
                        className="font-display text-display-lg-mobile md:text-display-lg text-on-surface text-balance"
                    >
                        Connecting blood donors with people in urgent need.
                    </motion.h1>
                    <motion.p
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.25, ease: "easeOut" }}
                        className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty"
                    >
                        DropBuddy helps you find verified blood donors by blood
                        group and location, or respond to local hospital requests
                        when every minute counts.
                    </motion.p>

                    <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.4, ease: "easeOut" }}
                        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2"
                    >
                        <Link
                            href="/register"
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        >
                            <Droplet className="w-4 h-4" aria-hidden="true" />
                            Join as a donor
                        </Link>
                        <Link
                            href="/search"
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        >
                            <Search className="w-4 h-4" aria-hidden="true" />
                            Search donors
                        </Link>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.55, ease: "easeOut" }}
                        className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-on-surface-variant"
                    >
                        <span className="inline-flex items-center gap-2 font-body text-body-md">
                            <ShieldCheck
                                className="w-4 h-4 text-primary shrink-0"
                                aria-hidden="true"
                            />
                            Verified donor profiles
                        </span>
                        <span className="inline-flex items-center gap-2 font-body text-body-md">
                            <MapPin
                                className="w-4 h-4 text-primary shrink-0"
                                aria-hidden="true"
                            />
                            District &amp; upazila search
                        </span>
                    </motion.div>
                </div>
            </div>
        </section>
    );
}
