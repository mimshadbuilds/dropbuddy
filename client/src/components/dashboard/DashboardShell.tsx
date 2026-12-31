"use client";

import { type ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
    ArrowRight,
    Bell,
    ChevronRight,
    Droplets,
    Home,
    LayoutGrid,
    LogOut,
    PlusCircle,
    User,
    Users,
    Wallet,
} from "lucide-react";
import { useSession } from "@/app/lib/auth-client";
import { apiRequest } from "@/lib/api";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarRail,
    SidebarTrigger,
    useSidebar,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Chatbot } from "@/components/home/Chatbot";

const WORKSPACE_LINKS = [
    { label: "Overview", href: "/dashboard", icon: LayoutGrid },
    { label: "My Requests", href: "/dashboard/my-donation-requests", icon: Droplets },
    { label: "Create Requests", href: "/dashboard/create-donation-request", icon: PlusCircle },
    { label: "Funding", href: "/dashboard/funding", icon: Wallet },
];

const VOLUNTEER_WORKSPACE_LINKS = [
    { label: "Overview", href: "/dashboard/volunteer", icon: LayoutGrid },
    { label: "All Blood Requests", href: "/dashboard/volunteer/all-blood-requests", icon: Droplets },
];

const ADMIN_WORKSPACE_LINKS = [
    { label: "Overview", href: "/dashboard/admin", icon: LayoutGrid },
    { label: "All Users", href: "/dashboard/admin/all-users", icon: Users },
    { label: "All Blood Requests", href: "/dashboard/admin/all-blood-requests", icon: Droplets },
    { label: "Create Requests", href: "/dashboard/create-donation-request", icon: PlusCircle },
    { label: "Funding", href: "/dashboard/funding", icon: Wallet },
];

const QUICK_LINKS = [
    { label: "Homepage", href: "/", icon: Home },
    { label: "Update Profile", href: "/dashboard/profile", icon: User },
];

const HEADER_TABS = [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Funding", href: "/dashboard/funding" },
    { label: "Profile", href: "/dashboard/profile" },
];

// Topbar breadcrumb: "Workspace > <page>" on every dashboard route (reference header).
const CRUMBS: Record<string, string> = {
    "/dashboard": "Overview",
    "/dashboard/volunteer": "Overview",
    "/dashboard/admin": "Overview",
    "/dashboard/my-donation-requests": "My Requests",
    "/dashboard/create-donation-request": "Create Requests",
    "/dashboard/funding": "Funding",
    "/dashboard/profile": "Profile",
    "/dashboard/admin/all-users": "All Users",
    "/dashboard/admin/all-blood-requests": "All Blood Requests",
    "/dashboard/volunteer/all-blood-requests": "All Blood Requests",
};

function crumbLabel(pathname: string) {
    if (CRUMBS[pathname]) return CRUMBS[pathname];
    const last = pathname.split("/").filter(Boolean).pop() ?? "";
    const text = last.replace(/-/g, " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
}

// The reference marks the active nav item with bg-primary-tint / text-primary.
const ACTIVE_CLASS = "data-active:bg-primary-tint! data-active:text-primary!";

type PublicUser = {
    name: string;
    email: string;
    role: string;
    bloodGroup: string | null;
    district: string | null;
    upazila: string | null;
};

type ShellUser = {
    loading: boolean;
    name: string;
    email: string;
    role: string | null;
    bloodGroup: string | null;
};

function getInitials(name: string) {
    const parts = name.trim().split(/\s+/);
    if (!parts[0]) return "U";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatRole(role: string) {
    return role.charAt(0).toUpperCase() + role.slice(1);
}

function homeForRole(role: string): string {
    if (role === "admin") return "/dashboard/admin";
    if (role === "volunteer") return "/dashboard/volunteer";
    return "/dashboard";
}

function isRouteAuthorized(pathname: string, role: string): boolean {
    if (pathname === "/dashboard/admin" || pathname.startsWith("/dashboard/admin/")) {
        return role === "admin";
    }
    if (pathname === "/dashboard/volunteer" || pathname.startsWith("/dashboard/volunteer/")) {
        return role === "volunteer";
    }
    if (pathname === "/dashboard" || pathname === "/dashboard/donor" || pathname.startsWith("/dashboard/donor/")) {
        return role === "donor";
    }
    return true;
}

type DashboardShellProps = {
    children: ReactNode;
};

export function DashboardShell({ children }: DashboardShellProps) {
    const pathname = usePathname();
    const router = useRouter();
    const [chatOpen, setChatOpen] = useState(false);
    const { data: session, isPending } = useSession();
    const sessionUserId = session?.user?.id ?? null;
    const [profileState, setProfileState] = useState<{
        userId: string;
        profile: PublicUser | null;
    } | null>(null);

    useEffect(() => {
        if (!sessionUserId) return;
        let cancelled = false;
        apiRequest<PublicUser>("/api/v1/auth/me")
            .then((data) => {
                if (!cancelled) {
                    setProfileState({ userId: sessionUserId, profile: data });
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setProfileState({ userId: sessionUserId, profile: null });
                }
            });
        return () => {
            cancelled = true;
        };
    }, [sessionUserId]);

    const profileLoaded = sessionUserId !== null && profileState?.userId === sessionUserId;
    const profile = profileLoaded ? profileState.profile : null;
    const user: ShellUser = {
        loading: isPending || (sessionUserId !== null && !profileLoaded),
        name: profile?.name ?? session?.user?.name ?? "",
        email: profile?.email ?? session?.user?.email ?? "",
        role: profile?.role ? profile.role.toLowerCase() : null,
        bloodGroup: profile?.bloodGroup ? profile.bloodGroup.toUpperCase() : null,
    };

    const isRoleRestrictedRoute =
        pathname === "/dashboard" ||
        pathname === "/dashboard/donor" ||
        pathname.startsWith("/dashboard/donor/") ||
        pathname === "/dashboard/volunteer" ||
        pathname.startsWith("/dashboard/volunteer/") ||
        pathname === "/dashboard/admin" ||
        pathname.startsWith("/dashboard/admin/");
    const isUnauthorized =
        !user.loading && user.role !== null && !isRouteAuthorized(pathname, user.role);
    const redirectTarget = isUnauthorized && user.role ? homeForRole(user.role) : null;

    useEffect(() => {
        if (redirectTarget && redirectTarget !== pathname) {
            router.replace(redirectTarget);
        }
    }, [redirectTarget, pathname, router]);

    const blockContent = (isRoleRestrictedRoute && user.loading) || isUnauthorized;

    function askAssistant() {
        setChatOpen(true);
    }

    return (
        <TooltipProvider>
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-primary focus:text-on-primary focus:font-label focus:text-label-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
                Skip to main content
            </a>
            <SidebarProvider>
                <DashboardSidebar user={user} onAskAssistant={askAssistant} />
                <SidebarInset>
                    <DashboardHeader user={user} />
                    <div id="main-content" tabIndex={-1} className="flex-1 min-w-0 p-4 sm:p-8 flex flex-col gap-6 max-w-6xl w-full mx-auto focus:outline-none">
                        {blockContent ? (
                            <div
                                role="status"
                                aria-live="polite"
                                className="flex-1 flex items-center justify-center py-16 font-body text-body-md text-on-surface-variant"
                            >
                                {isUnauthorized ? "Redirecting to your dashboard..." : "Loading dashboard..."}
                            </div>
                        ) : (
                            children
                        )}
                    </div>
                    <Chatbot open={chatOpen} onOpenChange={setChatOpen} launcher="circle" />
                </SidebarInset>
            </SidebarProvider>
        </TooltipProvider>
    );
}

function DashboardSidebar({ user, onAskAssistant }: { user: ShellUser; onAskAssistant: () => void }) {
    const pathname = usePathname();
    const { setOpenMobile } = useSidebar();

    const isVolunteer = user.role === "volunteer";
    const isAdmin = user.role === "admin";
    const suiteLabel = isAdmin
        ? "Admin Suite"
        : isVolunteer
          ? "Volunteer Suite"
          : user.role === "donor"
            ? "Donor Suite"
            : "Dashboard";
    const displayName = user.loading ? "Loading..." : user.name || "Account";
    const initials = user.loading ? "—" : getInitials(user.name);
    const roleText = user.loading ? "Loading" : user.role ? formatRole(user.role) : "Member";

    function closeMobile() {
        setOpenMobile(false);
    }

    function navLinks(links: typeof WORKSPACE_LINKS) {
        return (
            <SidebarMenu>
                {links.map(({ label, href, icon: Icon }) => {
                    const active = pathname === href;
                    return (
                        <SidebarMenuItem key={label}>
                            <SidebarMenuButton
                                tooltip={label}
                                isActive={active}
                                aria-current={active ? "page" : undefined}
                                className={ACTIVE_CLASS}
                                render={<Link href={href} onClick={closeMobile} />}
                            >
                                <Icon />
                                <span>{label}</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        );
    }

    return (
        <Sidebar collapsible="icon">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            tooltip="dropbuddy"
                            render={<Link href="/" onClick={closeMobile} />}
                        >
                            <Image
                                src="/logo.svg"
                                alt="dropbuddy logo"
                                width={32}
                                height={32}
                                className="size-8 shrink-0"
                            />
                            <div className="grid flex-1 text-left leading-tight">
                                <span className="truncate font-display text-title-lg tracking-tight">
                                    <span className="text-on-surface">drop</span>
                                    <span className="text-on-surface-variant">buddy</span>
                                </span>
                                <span className="truncate font-body text-label-sm text-on-surface-variant">
                                    {suiteLabel}
                                </span>
                            </div>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>

                <div className="group-data-[collapsible=icon]:hidden">
                    <div className="p-2.5 rounded-md bg-surface-container-low border border-outline-variant flex items-center gap-3">
                        <div className="relative shrink-0">
                            <div
                                className={`w-9 h-9 rounded-full flex items-center justify-center font-title text-label-lg ${
                                    isVolunteer ? "bg-tertiary-container text-on-tertiary-container" : "bg-primary-container text-on-primary"
                                }`}
                            >
                                {initials}
                            </div>
                            <span
                                className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-success border-2 border-surface-container-lowest"
                                title={user.role ? `Active ${user.role}` : "Signed in"}
                            />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="font-title text-body-md text-on-surface truncate">
                                {displayName}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                                <span className={`font-label text-label-sm ${isVolunteer ? "text-tertiary" : "text-primary"}`}>
                                    {roleText}
                                </span>
                                {!user.loading && user.bloodGroup && (
                                    <>
                                        <span className="text-outline" aria-hidden="true">•</span>
                                        <span className="font-mono text-mono-md text-on-surface-variant">{user.bloodGroup}</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </SidebarHeader>

            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupLabel>Workspace</SidebarGroupLabel>
                    <SidebarGroupContent>
                        {isAdmin ? (
                            navLinks(ADMIN_WORKSPACE_LINKS)
                        ) : isVolunteer ? (
                            navLinks(VOLUNTEER_WORKSPACE_LINKS)
                        ) : user.role === "donor" ? (
                            navLinks(WORKSPACE_LINKS)
                        ) : (
                            <p className="px-3 py-2 font-body text-label-sm text-on-surface-variant group-data-[collapsible=icon]:hidden">
                                {user.loading
                                    ? "Loading workspace..."
                                    : "Navigation unavailable"}
                            </p>
                        )}
                    </SidebarGroupContent>
                </SidebarGroup>

                <SidebarGroup>
                    <SidebarGroupLabel>Quick Links</SidebarGroupLabel>
                    <SidebarGroupContent>{navLinks(QUICK_LINKS)}</SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>

            <SidebarFooter>
                <div className="group-data-[collapsible=icon]:hidden">
                    <div className="p-4 rounded-md bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                        <p className="font-title text-title-md text-on-surface">Need a hand?</p>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty">
                            Our team is here to help you make a difference.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                closeMobile();
                                onAskAssistant();
                            }}
                            className="pt-1 font-label text-label-lg text-primary hover:underline inline-flex items-center gap-1.5 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                        >
                            <span>Ask our assistant</span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                        </button>
                    </div>
                </div>

                <div className="border-t border-sidebar-border pt-2">
                    <Link
                        href="/login"
                        onClick={closeMobile}
                        className="min-h-[40px] px-3 py-2 rounded-sm flex items-center gap-3 font-label text-label-lg text-error hover:bg-error-container hover:text-on-error-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                    >
                        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="group-data-[collapsible=icon]:hidden">Sign Out</span>
                    </Link>
                </div>
            </SidebarFooter>

            <SidebarRail />
        </Sidebar>
    );
}

function DashboardHeader({ user }: { user: ShellUser }) {
    const pathname = usePathname();
    const isVolunteer = user.role === "volunteer";
    const initials = user.loading ? "—" : getInitials(user.name);
    const avatarTitle = user.loading
        ? "Loading account..."
        : [
              user.name || "Account",
              user.role ? formatRole(user.role) : null,
              user.bloodGroup,
          ]
              .filter(Boolean)
              .join(" · ");

    return (
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-surface-container-lowest border-b border-outline-variant flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
                <SidebarTrigger className="-ml-2 min-h-11 min-w-11 sm:min-h-8 sm:min-w-8" />
                <Separator orientation="vertical" className="data-vertical:h-4 data-vertical:self-auto" />
                <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0">
                    <span className="hidden sm:inline font-body text-body-md text-on-surface-variant">Workspace</span>
                    <ChevronRight className="hidden sm:inline-block w-3.5 h-3.5 text-outline shrink-0" aria-hidden="true" />
                    <span className="font-title text-body-md text-on-surface truncate">{crumbLabel(pathname)}</span>
                </nav>
            </div>

            <div className="flex items-center gap-3 shrink-0">
                <nav aria-label="Dashboard tabs" className="hidden md:flex items-center gap-1">
                    {HEADER_TABS.map(({ label, href }) => {
                        const active = pathname === href;
                        return (
                            <Link
                                key={label}
                                href={href}
                                aria-current={active ? "page" : undefined}
                                className={`px-3 py-1.5 rounded-md font-title text-body-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                    active
                                        ? "bg-primary-tint text-primary"
                                        : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                                }`}
                            >
                                {label}
                            </Link>
                        );
                    })}
                </nav>

                <button
                    type="button"
                    aria-label="Notifications"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <Bell className="w-4 h-4" aria-hidden="true" />
                </button>

                {!user.loading && user.role && (
                    <span
                        className={`px-2.5 py-1 rounded-full font-label text-label-sm uppercase tracking-wide ${
                            isVolunteer ? "bg-tertiary-container text-on-tertiary-container" : "bg-primary-tint text-primary"
                        }`}
                    >
                        {formatRole(user.role)}
                    </span>
                )}

                <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-title text-label-sm shrink-0 ${
                        isVolunteer ? "bg-tertiary-container text-on-tertiary-container" : "bg-primary-container text-on-primary"
                    }`}
                    title={avatarTitle}
                >
                    {initials}
                </div>
            </div>
        </header>
    );
}
