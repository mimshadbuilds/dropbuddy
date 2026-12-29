"use client";

import Link from "next/link";
import { MoreVertical, type LucideIcon } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type ActionItem = {
    label: string;
    icon: LucideIcon;
    /** Internal navigation target — rendered as a Next.js Link. */
    href?: string;
    onClick?: () => void;
    destructive?: boolean;
};

/**
 * Row actions collapse into one three-dot (⋮) menu — the pattern first used
 * on the admin All Users table. Items are computed per row by the caller
 * (conditional on role/status); picking one closes the menu and runs its handler.
 */
export function ActionsMenu({ label, items }: { label: string; items: ActionItem[] }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={label}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
                <MoreVertical className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
                {items.map((item) => {
                    const content = (
                        <>
                            <item.icon className="size-3.5" aria-hidden="true" />
                            <span>{item.label}</span>
                        </>
                    );
                    return item.href ? (
                        <DropdownMenuItem
                            key={item.label}
                            variant={item.destructive ? "destructive" : "default"}
                            render={<Link href={item.href} />}
                            className="cursor-pointer gap-2"
                        >
                            {content}
                        </DropdownMenuItem>
                    ) : (
                        <DropdownMenuItem
                            key={item.label}
                            variant={item.destructive ? "destructive" : "default"}
                            onClick={item.onClick}
                            className="cursor-pointer gap-2"
                        >
                            {content}
                        </DropdownMenuItem>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
