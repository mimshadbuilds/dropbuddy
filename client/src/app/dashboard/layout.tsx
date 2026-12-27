import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

// Hosts the shared dashboard shell (sidebar + header) once for every
// /dashboard/* route so sidebar state survives navigation. Role-aware
// gating (requireRole) lands with the auth wiring — docs/frontend-architecture.md §5.1.
export default function DashboardLayout({ children }: { children: ReactNode }) {
    return <DashboardShell>{children}</DashboardShell>;
}
