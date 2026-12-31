"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Phone, Mail, Send } from "lucide-react";

export function ContactSection() {
    const [sent, setSent] = useState(false);

    return (
        <section
            id="contact"
            aria-labelledby="contact-heading"
            className="w-full bg-surface-container-lowest py-16 sm:py-20"
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
                    {/* Left column: heading, supporting text, contact card */}
                    <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                        className="lg:col-span-5 flex flex-col gap-6"
                    >
                        <div>
                            <h2
                                id="contact-heading"
                                className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance"
                            >
                                Get in touch with our team
                            </h2>
                            <p className="font-body text-body-lg text-on-surface-variant text-pretty mt-3">
                                Have questions about donor eligibility,
                                coordinating an urgent hospital request, or
                                organizing a local blood drive? Reach out
                                anytime.
                            </p>
                        </div>

                        <div className="bg-surface border border-outline-variant rounded-md p-6 flex flex-col gap-5">
                            <div className="flex items-start gap-4">
                                <div className="w-11 h-11 rounded-md bg-primary-tint text-primary flex items-center justify-center shrink-0">
                                    <Phone
                                        className="w-5 h-5"
                                        aria-hidden="true"
                                    />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <span className="font-label text-label-sm text-on-surface-variant">
                                        Donor helpline
                                    </span>
                                    <a
                                        href="tel:+8801700000000"
                                        className="font-title text-title-md text-on-surface hover:text-primary transition-colors duration-state-change ease-state-change tabular-nums"
                                    >
                                        +880 1700-000000
                                    </a>
                                    <span className="font-body text-body-md text-on-surface-variant">
                                        Daily, 8:00 AM – 10:00 PM
                                    </span>
                                </div>
                            </div>

                            <div className="border-t border-outline-variant pt-5 flex items-start gap-4">
                                <div className="w-11 h-11 rounded-md bg-primary-tint text-primary flex items-center justify-center shrink-0">
                                    <Mail
                                        className="w-5 h-5"
                                        aria-hidden="true"
                                    />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <span className="font-label text-label-sm text-on-surface-variant">
                                        Support email
                                    </span>
                                    <a
                                        href="mailto:support@dropbuddy.org"
                                        className="font-title text-title-md text-on-surface hover:text-primary transition-colors duration-state-change ease-state-change"
                                    >
                                        support@dropbuddy.org
                                    </a>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Right column: contact form */}
                    <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
                        className="lg:col-span-7"
                    >
                        <div className="bg-surface border border-outline-variant rounded-md p-6 sm:p-8">
                            <form
                                className="flex flex-col gap-5"
                                noValidate
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    e.currentTarget.reset();
                                    setSent(true);
                                }}
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <label className="flex flex-col gap-1.5">
                                        <span className="font-label text-label-lg text-on-surface">
                                            Full name
                                        </span>
                                        <input
                                            type="text"
                                            name="name"
                                            required
                                            placeholder="Tariqul Islam"
                                            className="min-h-[44px] w-full rounded border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
                                        />
                                    </label>

                                    <label className="flex flex-col gap-1.5">
                                        <span className="font-label text-label-lg text-on-surface">
                                            Email address
                                        </span>
                                        <input
                                            type="email"
                                            name="email"
                                            required
                                            inputMode="email"
                                            placeholder="you@example.com"
                                            className="min-h-[44px] w-full rounded border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
                                        />
                                    </label>
                                </div>

                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-lg text-on-surface">
                                        Subject
                                    </span>
                                    <input
                                        type="text"
                                        name="subject"
                                        required
                                        placeholder="Urgent request coordination or donor inquiry"
                                        className="min-h-[44px] w-full rounded border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
                                    />
                                </label>

                                <label className="flex flex-col gap-1.5">
                                    <span className="font-label text-label-lg text-on-surface">
                                        Message
                                    </span>
                                    <textarea
                                        name="message"
                                        rows={4}
                                        required
                                        placeholder="Share how we can help..."
                                        className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
                                    />
                                </label>

                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                                    <button
                                        type="submit"
                                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                    >
                                        <Send
                                            className="w-4 h-4"
                                            aria-hidden="true"
                                        />
                                        Send message
                                    </button>
                                    <p
                                        role="status"
                                        className={`${sent ? "" : "hidden "}font-body text-body-md text-success`}
                                    >
                                        Message received. Our support team will
                                        reply shortly.
                                    </p>
                                </div>
                            </form>
                        </div>
                    </motion.div>
                </div>
            </div>
        </section>
    );
}
