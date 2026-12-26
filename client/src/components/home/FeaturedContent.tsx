"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Search, HeartHandshake, UserPlus, ArrowRight } from "lucide-react";

const FEATURE_CARDS = [
    {
        href: "/search",
        icon: Search,
        title: "Find blood donors",
        text: "Search verified donors by blood group, district, and upazila to quickly reach compatible matches near your hospital.",
        cta: "Search donors",
    },
    {
        href: "/donation-requests",
        icon: HeartHandshake,
        title: "Respond to requests",
        text: "Review active pending donation requests with hospital details, date, and blood group, and step in to confirm your donation.",
        cta: "View requests",
    },
    {
        href: "/register",
        icon: UserPlus,
        title: "Become a donor",
        text: "Register with your blood group and location so patients and local coordinators can connect with you when help is needed.",
        cta: "Join as a donor",
    },
];

export function FeaturedContent() {
    return (
        <section
            aria-labelledby="featured-heading"
            className="w-full bg-surface py-16 sm:py-20 border-b border-outline-variant"
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="max-w-2xl"
                >
                    <h2
                        id="featured-heading"
                        className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance"
                    >
                        How DropBuddy connects communities
                    </h2>
                    <p className="font-body text-body-lg text-on-surface-variant text-pretty mt-3">
                        Clear, reliable ways to locate compatible donors, respond
                        to active hospital requests, or offer support as a
                        registered donor.
                    </p>
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch mt-10">
                    {FEATURE_CARDS.map((card, i) => (
                        <motion.article
                            key={card.href}
                            initial={{ opacity: 0, y: 24 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            whileHover={{ y: -4, transition: { duration: 0.15, ease: "easeOut" } }}
                            viewport={{ once: true, amount: 0.25 }}
                            transition={{ duration: 0.5, delay: i * 0.12, ease: "easeOut" }}
                            className="group bg-surface-container-lowest border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-6 h-full transition-[border-color] duration-state-change ease-state-change hover:border-primary"
                        >
                            <div className="flex flex-col gap-4">
                                <div className="w-11 h-11 rounded-md bg-primary-tint text-primary flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change group-hover:bg-primary group-hover:text-on-primary">
                                    <card.icon
                                        className="w-5 h-5"
                                        aria-hidden="true"
                                    />
                                </div>
                                <div className="flex flex-col gap-2">
                                    <h3 className="font-title text-title-lg text-on-surface">
                                        {card.title}
                                    </h3>
                                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                        {card.text}
                                    </p>
                                </div>
                            </div>
                            <footer className="pt-4 border-t border-outline-variant">
                                <Link
                                    href={card.href}
                                    className="inline-flex items-center gap-2 min-h-[44px] font-label text-label-lg text-primary hover:text-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                                >
                                    {card.cta}
                                    <ArrowRight
                                        className="w-4 h-4 transition-transform duration-state-change ease-state-change group-hover:translate-x-1 motion-reduce:transform-none"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </footer>
                        </motion.article>
                    ))}
                </div>
            </div>
        </section>
    );
}
