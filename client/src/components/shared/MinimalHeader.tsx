import Link from "next/link";
import Image from "next/image";

/**
 * Minimal distraction-free brand header shared by the 404 and global error
 * pages: logo on the left, a "Homepage" link on the right.
 */
export function MinimalHeader() {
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

                <Link
                    href="/"
                    className="font-label text-label-sm text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change rounded-sm px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    Homepage
                </Link>
            </div>
        </header>
    );
}
