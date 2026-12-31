"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, CornerDownLeft } from "lucide-react";
import { Suspense, useState } from "react";
import { useSession } from "../../app/lib/auth-client";
import { AuthUser } from "./AuthUser";

const NAV_LINKS = [
    { href: "/donation-requests", label: "Donation requests" },
    { href: "/search", label: "Search donors" },
    { href: "/dashboard/funding", label: "Funding" },
];

export function Navbar() {
    const [menuOpen, setMenuOpen] = useState(false);
    const { data: session } = useSession();
    const user = session?.user ?? null;

    return (
        <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                <Link href="/"
                    className="inline-flex items-center gap-2.5 text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
                    <Image
                        src="/logo.svg"
                        alt="dropbuddy logo"
                        width={36}
                        height={36}
                        className="w-9 h-9 rounded shrink-0"
                    />
                    <span className="font-title text-title-lg tracking-tight">
                        <span className="text-on-surface">drop</span>
                        <span className="text-on-surface-variant font-normal">buddy</span>
                    </span>
                </Link>

                {/* Desktop Navigation */}
                <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
                    {NAV_LINKS.map((link) => (
                        <NavLink
                            key={link.href}
                            href={link.href}
                            label={link.label}
                            className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            activeClassName="font-label text-label-lg text-primary py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        />
                    ))}
                    {user ? (
                        <AuthUser />
                    ) : (
                        <>
                            <Link
                                href="/login"
                                className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                                Login
                            </Link>
                            <Link
                                href="/register"
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                            >
                                Join as a donor
                                <CornerDownLeft className="w-4 h-4" aria-hidden="true" />
                            </Link>
                        </>
                    )}
                </nav>

                {/* Mobile Menu Toggle */}
                <button
                    id="mobile-menu-toggle"
                    type="button"
                    aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                    aria-expanded={menuOpen}
                    aria-controls="mobile-nav-drawer"
                    onClick={() => setMenuOpen((open) => !open)}
                    className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <Menu className="w-5 h-5" aria-hidden="true" />
                </button>
            </div>

            {/* Mobile Navigation Drawer */}
            <nav
                id="mobile-nav-drawer"
                aria-label="Mobile navigation"
                className={`md:hidden border-t border-outline-variant bg-surface-container-lowest px-4 py-4 flex flex-col gap-2 ${menuOpen ? "" : "hidden"}`}
            >
                {NAV_LINKS.map((link) => (
                    <NavLink
                        key={link.href}
                        href={link.href}
                        label={link.label}
                        className="min-h-[44px] flex items-center px-3 rounded font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        activeClassName="min-h-[44px] flex items-center px-3 rounded font-label text-label-lg text-primary bg-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                ))}
                {user ? (
                    <AuthUser />
                ) : (
                    <>
                        <Link
                            href="/login"
                            className="min-h-[44px] flex items-center px-3 rounded font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Login
                        </Link>
                        <Link
                            href="/register"
                            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg mt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        >
                            Join as a donor
                            <CornerDownLeft className="w-4 h-4" aria-hidden="true" />
                        </Link>
                    </>
                )}
            </nav>
        </header>
    );
}

type NavLinkProps = {
    href: string;
    label: string;
    className: string;
    activeClassName: string;
};

// usePathname() can't resolve while the [id] route shell prerenders, so each
// link keeps its full markup in the shell and resolves after hydration.
function NavLink({ href, label, className, activeClassName }: NavLinkProps) {
    return (
        <Suspense fallback={<Link href={href} className={className}>{label}</Link>}>
            <ActiveNavLink
                href={href}
                label={label}
                className={className}
                activeClassName={activeClassName}
            />
        </Suspense>
    );
}

function ActiveNavLink({ href, label, className, activeClassName }: NavLinkProps) {
    const pathname = usePathname();
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
        <Link
            href={href}
            aria-current={active ? "page" : undefined}
            className={active ? activeClassName : className}>
            {label}
        </Link>
    );
}
