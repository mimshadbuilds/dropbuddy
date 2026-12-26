"use client";

import type { ComponentProps } from "react";
import { Toaster as Sonner } from "sonner";

type ToasterProps = ComponentProps<typeof Sonner>;

// shadcn/ui sonner wrapper (AP-22). Uses the design-system tokens instead of
// shadcn's default palette; no next-themes (not an approved dependency).
const Toaster = ({ ...props }: ToasterProps) => {
    return (
        <Sonner
            theme="light"
            className="toaster group"
            toastOptions={{
                classNames: {
                    toast: "group toast group-[.toaster]:bg-surface-container-lowest group-[.toaster]:text-on-surface group-[.toaster]:border-outline-variant group-[.toaster]:shadow-lg",
                    description: "group-[.toast-description]:text-on-surface-variant",
                    cancelButton:
                        "group-[.toast]:bg-surface-container group-[.toast]:text-on-surface",
                    actionButton: "group-[.toast]:bg-primary group-[.toast]:text-on-primary",
                },
            }}
            {...props}
        />
    );
};

export { Toaster };
