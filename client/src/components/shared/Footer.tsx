import Link from "next/link";
import Image from "next/image";
import { Globe, MessageCircle, Mail, Share2, Phone, MapPin } from "lucide-react";

const LINK_CLASS =
    "inline-flex items-center min-h-[44px] font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

const SOCIAL_LINK_CLASS =
    "inline-flex items-center justify-center w-11 h-11 rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

const PLATFORM_LINKS = [
    { href: "/donation-requests", label: "Donation requests" },
    { href: "/search", label: "Search donors" },
    { href: "/register", label: "Join as a donor" },
    { href: "/login", label: "Login" },
];

const SUPPORT_LINKS = [
    { href: "#contact", label: "Contact us" },
    { href: "/dashboard/funding", label: "Funding" },
    { href: "/dashboard", label: "Donor dashboard" },
];

const SOCIAL_LINKS = [
    { href: "https://dropbuddy.org", label: "dropbuddy website", icon: Globe },
    { href: "#contact", label: "dropbuddy community chat", icon: MessageCircle },
    { href: "mailto:support@dropbuddy.org", label: "Email dropbuddy", icon: Mail },
    { href: "https://dropbuddy.org/share", label: "Share dropbuddy", icon: Share2 },
];

export function Footer() {
    return (
        <footer className="w-full bg-surface border-t border-outline-variant">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
                    {/* Brand & social column */}
                    <div className="lg:col-span-4 flex flex-col gap-4">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2.5 min-h-[44px] text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded w-fit"
                        >
                            <Image
                                src="/logo.svg"
                                alt="dropbuddy logo"
                                width={36}
                                height={36}
                                className="w-9 h-9 rounded shrink-0"
                            />
                            <span className="font-title text-title-lg tracking-tight">
                                <span className="text-on-surface">drop</span>
                                <span className="text-on-surface-variant font-normal">
                                    buddy
                                </span>
                            </span>
                        </Link>
                        <p className="font-body text-body-md text-on-surface-variant max-w-xs text-pretty">
                            Connecting voluntary blood donors with patients and
                            hospitals across all 64 districts.
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                            {SOCIAL_LINKS.map((item) => (
                                <a
                                    key={item.href}
                                    href={item.href}
                                    aria-label={item.label}
                                    className={SOCIAL_LINK_CLASS}
                                >
                                    <item.icon
                                        className="w-4 h-4"
                                        aria-hidden="true"
                                    />
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* Platform links */}
                    <div className="lg:col-span-3 flex flex-col gap-3">
                        <h3 className="font-label text-label-lg text-on-surface">
                            Platform
                        </h3>
                        <ul className="flex flex-col gap-1">
                            {PLATFORM_LINKS.map((link) => (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        className={LINK_CLASS}
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Support links */}
                    <div className="lg:col-span-2 flex flex-col gap-3">
                        <h3 className="font-label text-label-lg text-on-surface">
                            Support
                        </h3>
                        <ul className="flex flex-col gap-1">
                            {SUPPORT_LINKS.map((link) => (
                                <li key={link.href}>
                                    {link.href.startsWith("/") ? (
                                        <Link
                                            href={link.href}
                                            className={LINK_CLASS}
                                        >
                                            {link.label}
                                        </Link>
                                    ) : (
                                        <a
                                            href={link.href}
                                            className={LINK_CLASS}
                                        >
                                            {link.label}
                                        </a>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Contact details */}
                    <div className="lg:col-span-3 flex flex-col gap-3">
                        <h3 className="font-label text-label-lg text-on-surface">
                            Contact
                        </h3>
                        <ul className="flex flex-col gap-2.5 text-on-surface-variant">
                            <li className="flex items-center gap-2.5 min-h-[44px]">
                                <Phone
                                    className="w-4 h-4 text-primary shrink-0"
                                    aria-hidden="true"
                                />
                                <a
                                    href="tel:+8801700000000"
                                    className="inline-flex items-center min-h-[44px] font-body text-body-md hover:text-on-surface tabular-nums"
                                >
                                    +880 1700-000000
                                </a>
                            </li>
                            <li className="flex items-center gap-2.5 min-h-[44px]">
                                <Mail
                                    className="w-4 h-4 text-primary shrink-0"
                                    aria-hidden="true"
                                />
                                <a
                                    href="mailto:support@dropbuddy.org"
                                    className="inline-flex items-center min-h-[44px] font-body text-body-md hover:text-on-surface"
                                >
                                    support@dropbuddy.org
                                </a>
                            </li>
                            <li className="flex items-center gap-2.5 min-h-[44px]">
                                <MapPin
                                    className="w-4 h-4 text-primary shrink-0"
                                    aria-hidden="true"
                                />
                                <span className="font-body text-body-md">
                                    Dhaka, Bangladesh
                                </span>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Bottom bar */}
                <div className="mt-12 pt-8 border-t border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="font-body text-body-md text-on-surface-variant">
                        © 2026 dropbuddy. All rights reserved.
                    </p>
                    <p className="font-label text-label-sm text-on-surface-variant">
                        Voluntary blood donation platform
                    </p>
                </div>
            </div>
        </footer>
    );
}
