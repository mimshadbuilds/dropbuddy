# DropBuddy — Frontend Architecture

| Item | Value |
| --- | --- |
| Document | Next.js client structure, routing, guards, component and library organization |
| Project | DropBuddy — blood donation platform |
| Architecture reference | [NS-Sheam/parcel-pro](https://github.com/NS-Sheam/parcel-pro) (`web/`) |
| Status | **APPROVED — Stage 2 decisions frozen (22 December 2026)**; implementation in progress (Stitch page clones, auth/profile, funding/payment wiring done; donation/search/clones awaiting API wiring) |
| Companion documents | `docs/requirements.md`, `docs/system-architecture.md`, `docs/authentication.md`, `docs/api-design.md`, `docs/open-questions.md` |

> This document specifies the target shape of `client/`. §2 is the target layout (some planned files do not exist yet); §4.3 and §5.1 describe what is currently implemented versus what remains a static clone.

---

## 1. Review of the existing frontend scaffold (APPROVED — preserve)

| Item | State | Planned treatment |
| --- | --- | --- |
| `src/app/layout.tsx`, `page.tsx`, `globals.css` | create-next-app defaults | Keep the root layout; replace the template home page with the landing page |
| `next.config.ts` | `cacheComponents`, `partialPrefetching`, `reactCompiler`, Tailwind Turbopack loader | Preserve as-is |
| `tsconfig.json` | `@/* → ./src/*`, strict | Preserve the alias; all new imports use `@/` |
| `packageManager: bun@1.5.0`, `bun.lock` | Bun declared | **Bun is the only package manager** (APPROVED) |
| `AGENTS.md` | Auto-generated Next.js 16 agent block | **Preserved verbatim** — see root `AGENTS.md` |
| `.env.local` | Empty | Receives `NEXT_PUBLIC_*` values per `docs/system-architecture.md` §5.3 |
| shadcn/ui, Lucide, sonner, Framer Motion, auth, API layer, feature folders | Absent | Client UI libraries **APPROVED — `AP-22`** (installed during frontend implementation, not covered by `AP-14`); auth/API/feature folders added during implementation |

---

## 2. Target directory layout (PROPOSED — ParcelPro structure, DropBuddy content)

```text
client/src/
├── proxy.ts                        # PROPOSED — Next 16 optimistic route guard (§4.1); not present yet
├── app/
│   ├── layout.tsx · globals.css    # [existing] root layout + Tailwind v4 theme
│   ├── page.tsx                    # [existing → replace] landing page
│   ├── dashboard/funding/page.tsx  # funding page — PRIVATE (assignment §8) inside the DashboardShell (assignment §4: sidebar, not navbar); wired to POST /api/v1/payments/init (BR-11, AP-15; backend selects active gateway)
│   ├── requests/page.tsx           # public list of available (pending) requests
│   ├── track/…                     # only if request lookup is required — not in requirements; omit by default
│   ├── login/page.tsx
│   ├── register/page.tsx           # always creates a donor (BR-01)
│   ├── unauthorized/page.tsx
│   ├── payment/
│   │   ├── confirmation/page.tsx · pending/page.tsx · success/page.tsx · fail/page.tsx · cancel/page.tsx   # gateway redirect targets; status from GET /payments/verify/:tranId (fail/cancel have no Stitch reference)
│   ├── not-found.tsx               # global 404 — handles unmatched URLs + notFound(); static clone of dropbuddy_404_page_not_found (renders inside the root layout)
│   ├── global-error.tsx            # root error boundary — client component with its own <html>/<body> + font setup + globals.css; static clone of dropbuddy_global_error
│   ├── api/auth/[...all]/route.ts  # toNextJsHandler(auth) — Better Auth handler (APPROVED Option A)
│   └── dashboard/
│       ├── layout.tsx            # hosts DashboardShell + topbar tabs & breadcrumb (one shell for all /dashboard/* routes)
│       ├── page.tsx              # donor overview — canonical donor suite route
│       ├── donor/page.tsx        # 307 redirect → /dashboard (role-symmetric URL, no duplicate page)
│       ├── funding/page.tsx      # funding page (static clone, BR-11)
│       ├── my-donation-requests/page.tsx · create-donation-request/page.tsx · profile/page.tsx   # static clones (donor pages; route files are thin wrappers)
│       ├── volunteer/page.tsx · volunteer/all-blood-requests/page.tsx   # volunteer suite (static clones; flat routes — no role layout yet)
│       ├── admin/page.tsx · admin/all-users/page.tsx · admin/all-blood-requests/page.tsx   # admin suite (static clones; flat routes — no role layout yet)
├── components/
│   ├── ui/                         # shadcn/ui primitives (AP-22 — added selectively, never in bulk)
│   ├── shared/                     # Navbar, Footer, AuthUser (actual location) + MinimalHeader (logo + "Homepage" link — used by not-found & global-error)
│   ├── home/                       # Hero, FeaturedContent — homepage-only sections
│   ├── auth/                       # LoginForm, RegisterForm
│   ├── dashboard/                  # DashboardShell (shared, hosted by app/dashboard/layout.tsx) + role folders
│   │   ├── Profile.tsx             # shared profile design (My Profile page)
│   │   ├── ActionsMenu.tsx         # shared three-dot (⋮) row-actions dropdown (shadcn dropdown-menu / Base UI)
│   │   ├── donor/                  # DonorOverview, MyDonationRequests, CreateDonationRequest, StatusBadge
│   │   ├── volunteer/              # VolunteerDashboard, VolunteerAllBloodRequests
│   │   ├── admin/                  # AdminDashboard · AdminAllUsers · AdminAllBloodRequests
│   │   └── (shared pieces planned: PageHeader, DataTable, Pagination, StatCard, EmptyState, ListFilters, RoleBadge)
│   ├── requests/                   # RequestCard, RequestForm, StatusBadge, ConfirmButton
│   ├── funding/                    # Funding — real /payments/me history + /payments/init → gatewayUrl redirect (backend selects active gateway)
│   ├── payment/                    # PaymentResult (searchParams + /verify/:tranId), PaymentHeader, PaymentConfirmation, PaymentPending, PaymentSuccess, PaymentFail, PaymentCancel, types.ts
│   └── chat/                       # ChatbotWidget
├── lib/
│   ├── auth.ts                     # betterAuth server config (Option A — docs/authentication.md §3)
│   ├── auth-client.ts              # createAuthClient + jwtClient + getAuthJwtToken()
│   ├── api.ts                      # apiRequest / publicApiRequest / apiRequestPaginated + ApiError
│   ├── session.ts                  # getSessionUser() + requireRole() — server-only (§4.2)
│   ├── roles.ts                    # AppRole, AppUserStatus, DASHBOARD_PATHS, type guards
│   ├── mongodb.ts                  # native mongodb client for the Better Auth adapter
│   ├── utils.ts                    # cn() helper
│   ├── format.ts                   # date/number formatting
│   ├── locations.ts                # static district/upazila options for the create-request form only (register + profile fetch the live `GET /api/v1/locations/*`)
│   └── list-query.ts               # list query param parsing shared by list pages
└── types/
    └── api-types.ts                # DTOs mirroring the server envelopes (docs/api-design.md §2)
```

**Conventions (ParcelPro):** no route groups; role-based folders under `app/dashboard/`; each role layout performs the role check; shared UI lives in `components/`, grouped by domain with shadcn primitives in `ui/`.

---

## 3. Role and permission model (summary — full matrix in `docs/authentication.md` §7.2)

| Role | Dashboard root | Created by |
| --- | --- | --- |
| `donor` | `/dashboard/donor` | Public registration, always (BR-01) |
| `volunteer` | `/dashboard/volunteer` | Admin promotion (BR-03) |
| `admin` | `/dashboard/admin` | Manual creation (BR-02) + admin promotion (BR-03) |

- Roles and statuses are lowercase (`donor`, `volunteer`, `admin`; `active`, `blocked`) — **APPROVED (`AP-18`)**; ParcelPro's uppercase enum convention is not used.
- `blocked` affects only request creation (BR-06); the UI may show a notice, but the server is the enforcement point.

---

## 4. Guards and session handling

### 4.1 `proxy.ts` — optimistic client guard (PROPOSED, ParcelPro pattern)

Next 16 uses `proxy.ts` (not `middleware.ts` — see `client/AGENTS.md`). It checks only for the presence of a Better Auth session cookie on `/dashboard/:path*` and redirects to `/login?reason=session-required` otherwise. **This is a UX shortcut, not a security boundary** — the real checks are §4.2 and the Express API.

### 4.2 `lib/session.ts` — server-side role guards (PROPOSED)

- `getSessionUser()`: Better Auth confirms the session, then reads the **live user document** from MongoDB so a stale session never carries an outdated role/status.
- `requireRole('donor'|'volunteer'|'admin')`: used in each dashboard `layout.tsx`; redirects to `/unauthorized` or the role's own dashboard when the check fails. Dashboard layouts that read the live session must not be statically prerendered (ParcelPro sets `export const instant = false` on such layouts — verify against local Next 16 docs at implementation time).

### 4.3 API access (IMPLEMENTED for auth, profile, funding/payments; remaining wiring PROPOSED)

- **Implemented:** `client/src/lib/api.ts` exists — `apiRequest` (Bearer JWT via `getAuthJwtToken()` from `app/lib/auth-client.ts`, `docs/authentication.md` §3.3), `publicApiRequest` (no token), `apiRequestPaginated` (unwraps `pagination`, AP-10); it unwraps the standard envelope and throws a typed `ApiError` carrying `status`, `code`, `details`. A missing token throws "Your session has expired. Please sign in again." with status `401`; network failure throws a generic "Could not reach the server." error. The auth pages (login/register), profile page, funding page and payment result pages use this helper.
- **Payment endpoints wired via `apiRequest`:** `POST /payments/init` (`{ amount: integer poisha, currency: "BDT" }` → `{ gatewayUrl, tranId }`), `GET /payments/me` (own history), `GET /payments/verify/:tranId` (self-scoped status). The backend selects the active gateway on `POST /payments/init` and performs verification via each payment record's stored gateway on `GET /payments/verify/:tranId`; the frontend does not hardcode SSLCommerz or Stripe and simply redirects to `gatewayUrl`. Gateway callbacks (`POST /payments/sslcommerz/*` for SSLCommerz, `POST /payments/webhook/stripe` for Stripe) are server-side; the client never sends a payment status.
- Public endpoints (landing data, available requests, funding view) use `publicApiRequest` without a token.
- `POST /chat` **requires authentication (`AP-24`)** — unauthenticated calls receive `401`; the Gemini key never leaves the server. Contributing to funding likewise requires a token (BR-11, `AP-24`).
- 401 responses trigger a re-auth attempt or redirect to login; 403 renders `/unauthorized`.
- **Profile images (`AP-16`):** the browser uploads the file **directly to ImgBB** (`NEXT_PUBLIC_IMAGEBB_API_KEY` — public, never a secret), validates file type/size client-side, then sends **only the returned HTTPS URL** to `PATCH /auth/me`. Image files never pass through the Express API; the server validates the URL (HTTPS + approved ImgBB domain). Details: `docs/external-services.md` §2.

---

## 5. Data flow for a typical page (PROPOSED)

```mermaid
sequenceDiagram
    participant L as Dashboard layout (server)
    participant P as Page component
    participant A as lib/api.ts
    participant E as Express API

    L->>L: requireRole('donor') → live MongoDB user read
    P->>A: apiRequest("GET /requests/mine?page=1")
    A->>A: authClient.token() → Bearer JWT
    A->>E: Authorization: Bearer <jwt>
    E-->>A: { success, message, data, pagination }
    A-->>P: typed data + pagination block
    P-->>L: render (DataTable / cards)
```

### 5.1 Known gaps — donation/search pages are static clones (PENDING API wiring)

Current state (reference-clone stage, owner decision: *"keep static for now"*) — **not** implemented functionality:

- The donation-requests **list** renders a hardcoded `PENDING_REQUESTS` array; it never calls `GET /api/v1/requests`. Confirmed (`inprogress`) requests therefore do **not** disappear from the page, even though the API already filters to `status: "pending"` (BR-08).
- The donation-requests **details** page (`[id]/page.tsx` → `RequestDetails`) **ignores `params.id`** and always renders the reference's request #1 — every `/donation-requests/:id` URL shows the same content (owner is aware; accepted until wiring).
- The **search donors** page filters a static 12-donor array client-side; it never calls the `donorSearch` module.
- The **funding** page (`/dashboard/funding` → `components/funding/Funding.tsx`) is **wired**: `GET /api/v1/payments/me?page=…&limit=100` (backend max limit, via `apiRequestPaginated`) supplies the signed-in user's own records (poisha → BDT display via `lib/format.ts`); all statuses remain visible in the history table, while **"Your Contributions" sums only `status === "success"` records**. "Showing … of …", the summary card total, and the pagination bar use the backend `pagination` block (no frontend-only pagination). Loading, empty history (`No contributions yet.`), guest view-only (`Sign in to view your contribution history.`) and failed loading (Sonner error toast + error state + Retry button) are distinct — a failed API call is never shown as an empty history. "Total Funds Raised" (`12,480 BDT`) and "Emergency Logistics" (`8,920 BDT`) are labelled **Sample preview** (no totals endpoint exists — no frontend-only platform totals). Guests are **view-only** (Give Fund / Contribute again shows a sign-in toast, no init call). The Give Fund modal converts the BDT amount to integer poisha (`Math.round(amount * 100)`) and calls `POST /api/v1/payments/init` with `{ amount, currency: "BDT" }` via `lib/api.ts`; on `{ gatewayUrl, tranId }` it redirects the browser with `window.location.href = gatewayUrl` — **no success UI on mere initiation**, backend errors surface verbatim through Sonner toasts. The frontend does not hardcode SSLCommerz or Stripe as its gateway: the backend chooses the active gateway, and amounts are displayed in BDT (sent as integer poisha). The modal's "Fund Purpose" select is UI-only (no backend field).
- The **payment result pages** are hosted outside `DashboardShell` (gateway redirect targets): `/payment/confirmation`, `/payment/pending`, `/payment/success`, `/payment/fail`, `/payment/cancel`. Every page wraps `payment/PaymentResult` in `<Suspense>` (Cache Components); it reads `?tranId=` with `useSearchParams()` and calls **authenticated** `GET /api/v1/payments/verify/:tranId` on load and on Refresh Status (which uses the backend's per-record gateway selection). **The route name never determines the displayed status** — only the backend `status` does: `success` → `PaymentSuccess`, `failed` → `PaymentFail`, `canceled` → `PaymentCancel`, `initiated`/`pending` → `PaymentPending` (shared `PaymentHeader`, Stitch layouts preserved, gateway-agnostic wording, real tranId/amount/dates); missing/unverifiable tranId → neutral `StatusNotice` (never claims success/fail/cancel). `PaymentConfirmation` without a tranId renders the reference's review layout with neutral placeholders pointing back to Funding. `fail`/`cancel` are styled consistently with the other result pages (no Stitch reference for them).
- The **my requests** page (`/dashboard/my-donation-requests` → `dashboard/donor/MyDonationRequests`) is a static clone: 7 hardcoded requests, status filter + pagination (5/page) + Done/Cancel/delete operate on local state only (with Sonner toasts, `AP-22`); each row's/card's ACTIONS cell is the shared three-dot (⋮) `ActionsMenu` (Done/Cancel only on In Progress rows, then View / Edit `#edit-` hash link / Delete). It never calls `GET /api/v1/requests`. **Create Request** (`/dashboard/create-donation-request` → `dashboard/donor/CreateDonationRequest`) validates and shows the success banner + toast entirely client-side — no `POST` yet; its district/upazila options are the reference's hardcoded map (the API path `GET /api/v1/locations/*` already exists and is used by `register-form.tsx`).
- The **auth pages** (`components/auth/login-form.tsx` · `register-form.tsx`) are **wired** using the mentorlagbe-client pattern (adapted, no social login — DropBuddy has none). **Login:** inline validation, `signIn.email`, then `Welcome back, <name>!` toast + `router.push(redirectTo())` + `router.refresh()` — `redirectTo()` accepts only a same-site `?redirectTo=` path (`startsWith("/") && !startsWith("//")`), defaulting to `/dashboard`; **no `callbackURL` is passed to better-auth** because its client follows one with a full page load that races `router.push` and kills the toast (verified via CDP). **Register:** districts/upazilas load from `GET /api/v1/locations/*` via `publicApiRequest`, `signUp.email` with lowercase `bloodGroup` (AP-18), then `Welcome, <name>! Your account was created.` toast + immediate `router.push("/login")` + refresh (replacing the earlier 1200 ms success-banner timer). Both keep their Stitch designs verbatim; error toasts surface backend messages with a generic fallback.
- The **profile** page (`/dashboard/profile` → `components/dashboard/Profile.tsx`) is **wired**: it seeds from `GET /api/v1/auth/me` (`lib/api.ts`, Bearer JWT) — real name/email/role/blood group/location — and Save persists **only the changed fields** via `PATCH /api/v1/auth/me` (name; `bloodGroup` lowercase AP-18; district+upazila pair when either changed — a name-only save never re-sends stored location data the API might reject), then shows the reference's success banner + toast (AP-22) and calls `router.refresh()`. Read-only ↔ edit mode, **Email always read-only** (Locked note), Cancel discards edits, Save validates the name (empty → inline error + focus + toast), a `saving` state disables inputs. District/upazila options come from the live `GET /api/v1/locations/*` (dependent upazila fetch, stale responses aborted); backend validation errors surface their first detail message through the toast. Avatar remains a local preview (`FileReader` → data URL, `next/image` `unoptimized`) — the ImgBB upload (AP-16) is not wired yet. The reference's cross-component name/avatar sync (shell sidebar/topbar) is still static.
- The **volunteer overview** (`/dashboard/volunteer` → `dashboard/volunteer/VolunteerDashboard`) is a static clone: welcome banner (Rafiqul Islam), 3 read-only stat cards (1,482 / $12,480 / 638 with pills), Chart.js doughnut (Done 512 / In Progress 29 / Pending 42 / Canceled 55) + activity bar chart with Daily/Weekly/Monthly tabs (Monthly default; chart recreated on tab change), 3 recent updates; "Manage request statuses" links to the volunteer list below.
- The **volunteer all blood requests** page (`/dashboard/volunteer/all-blood-requests` → `dashboard/volunteer/VolunteerAllBloodRequests`) is a static clone: 8 hardcoded requests, status filter pills with counts + results summary, desktop table + stacked mobile cards (`xl` breakpoint, same split as MyDonationRequests), pagination (5/page), no-results state. Rows with multiple actions collapse them into the shared three-dot (⋮) `ActionsMenu` — Pending → View + Mark In Progress; In Progress → View + Mark Done + Cancel — while Done/Canceled rows keep the direct View button (a lone action doesn't justify a menu). Selecting a status change opens a confirmation modal (Cancel/scrim/Escape close); confirming updates **local state** and shows the reference's feedback banner **plus** a Sonner toast (AP-22). `StatusBadge` gained an optional `dot` prop (the volunteer reference pills show a leading status dot). View links to `/donation-requests/:id`.
- The **admin overview** (`/dashboard/admin` → `dashboard/admin/AdminDashboard`) is a static clone: welcome banner (Tariq Ahmed), 3 stat cards (1,482 / $12,480 / $ note "186 contributions this quarter" + pill +14.2% / 638 Active), Chart.js doughnut (same 512/29/42/55 breakdown, "Platform-wide request breakdown") + **Requests & Funding Activity** grouped bar chart (requests red `#C81E1E` + funding teal `#006A63`, Jul–Dec, legend inline in the header, **no timeframe tabs**), and a 4-item Recent Platform Activity list; "View all requests" links to `/dashboard/admin/all-blood-requests`.
- The **admin All Users directory** (`/dashboard/admin/all-users` → `dashboard/admin/AdminAllUsers`) is a static clone: heading + "Back to Overview" link, status filter pills with live counts (All Users 9 / Active 7 / Blocked 2) + "Showing 1–6 of 9 users", desktop table (USER / BLOOD & LOCATION / ROLE / STATUS / ACTIONS) with stacked cards below `xl`, and page-size-6 pagination. Each row's ACTIONS cell holds a single three-dot (⋮) menu via the shared `dashboard/ActionsMenu.tsx` (shadcn `ui/dropdown-menu.tsx`, Base UI) whose items are computed from role/status — Make Volunteer (donor), Make Admin (non-admin), Block (active) / Unblock (blocked); the signed-in admin's row shows a plain "Current Admin" label instead of a menu. Selecting an item closes the menu and runs through the per-action confirmation modal, then updates the local `users` state with **both** the feedback banner and a sonner toast (AP-22). Menu closes on select/Escape/outside click and is fully keyboard-operable with a visible focus ring. Client-side only — no API calls until user management endpoints exist.
- The **admin all blood requests** page (`/dashboard/admin/all-blood-requests` → `dashboard/admin/AdminAllBloodRequests`) is a static clone: heading + "Back to Overview" link, 5 status filter pills with live counts (All 8 / Pending 3 / In Progress 2 / Done 2 / Canceled 1) + results summary, desktop table (**RECIPIENT & LOCATION / REQUESTER / BLOOD / DATE & TIME / STATUS / ACTIONS** — the extra REQUESTER column distinguishes it from the volunteer list) with stacked cards below `xl`, page-size-5 pagination and the no-results state. Each row's/card's ACTIONS cell is the shared three-dot (⋮) `ActionsMenu`: **Done** (In Progress rows only, immediate), **View** (→ `/donation-requests/:id`), **Edit** (modal with recipient/hospital/blood-group/status fields → updates local state) and **Delete** (confirmation modal with the dynamic "Permanently delete the …?" copy → removes the row); picking an item closes the menu. Every operation shows the reference's feedback banner **plus** a Sonner toast (AP-22); both modals close via Cancel/scrim/Escape. Client-side only — this is also the route the admin overview's "View all requests" and the sidebar nav link target.
- The **dashboard shell** is hosted by `app/dashboard/layout.tsx` — one `SidebarProvider` for every `/dashboard/*` route (shadcn `sidebar` + DropBuddy colours, `AP-22`); nav active state, the header tabs (Dashboard/Funding/Profile) and the topbar **breadcrumb `Workspace > <page>`** (reference header; label from `usePathname()` via a small route→label map with a prettified last-segment fallback) derive from `usePathname()` instead of a per-page prop. Suite flavor (brand, user card, workspace links, header pill/avatar) follows the route — donor by default, `pathname.startsWith("/dashboard/volunteer")` → Volunteer Suite (Rafiqul Islam, tertiary colours), `pathname.startsWith("/dashboard/admin")` → Admin Suite (Tariq Ahmed, primary colours) — a **static-clone heuristic** until auth wiring delivers the role from the session. Role gating (`requireRole`) and the planned role-aware `dashboard/{donor|volunteer|admin}/layout.tsx` (§2) arrive with the auth wiring.
- The **404 and global error pages** are static clones of their Stitch references. `app/not-found.tsx` (Server Component, no props — renders inside the root layout and handles both `notFound()` and any unmatched URL with HTTP **404**): shared minimal brand header (`shared/MinimalHeader` — logo + "Homepage" link), 404/NOT FOUND compass pill, "Page Not Found" heading, **Explore Donation Requests** → `/donation-requests` + **Back to Homepage** → `/`, and the "Or jump directly to an available page" 3-link nav (Search Donors → `/search`, Funding → `/dashboard/funding`, Sign In → `/login`). `app/global-error.tsx` (`'use client'` — replaces the root layout when active, so it renders its **own `<html>/<body>`**, duplicates the five `next/font` variable definitions and imports `globals.css`; `metadata` isn't supported there, so the title is a React `<title>`): same header, alert-circle error icon, "Something Went Wrong" heading, **Return to Homepage** → `/` + **Try Again** (calls the `retry()` prop, logging the `error`), and the border-top support note.
- **Page metadata:** every route exports a `metadata` title (`… - dropbuddy`, or `- dropbuddy Auth Portal` on the auth pages); the root layout's create-next-app default was replaced with **"dropbuddy - Blood Donation Platform"**, and the homepage exports its own title **"dropbuddy - Connecting Blood Donors with People in Need"** + description (matching the Stitch references' `dropbuddy — <Page>` title pattern). `global-error.tsx` uses a React `<title>` instead (no `metadata` export there).

When wiring is approved, the details fix is part of it:

1. **List** → `GET /api/v1/requests` (server's pending-only filter gives the disappearing behavior); keep existing loading/empty states.
2. **Details** → `GET /api/v1/requests/:id` on load (**`params.id` must drive the render**; public `404` → "no longer available"), and `POST /api/v1/requests/:id/confirm` with `Authorization: Bearer <jwt>` (`lib/api.ts`, §4.3); handle `409 REQUEST_ALREADY_TAKEN`.
3. **Search** → backend `donorSearch` module exists at **`GET /api/v1/donors/search`** (route + Zod validation inspected: all three criteria `bloodGroup`/`district`/`upazila` required, exact match, guest-accessible). Not yet in `docs/api-design.md` — when wiring, document the contract **from this backend implementation**, never derived from the frontend clone (which currently allows partial filters — a mismatch to resolve then).

---

## 6. UI and styling conventions (PROPOSED)

- **Tailwind CSS v4** with the existing `@theme` tokens in `globals.css`; component classes composed with the `cn()` helper.
- **shadcn/ui** is the component base (**APPROVED — `AP-22`**, ParcelPro standard): components are added **selectively as features need them — never generated in bulk**. Generated for the dashboard shell: `sidebar`, `sheet`, `tooltip`, `separator`, `input`, `skeleton` (plus `button`, `sonner` earlier), and `dropdown-menu` for the shared row-actions ⋮ menu (`components/dashboard/ActionsMenu.tsx`); shadcn's semantic tokens (`--sidebar-*`, `--muted`, `--border`, …) are mapped to DropBuddy design-system colours in `globals.css` (light-only theme).
- **Lucide React** for icons (**APPROVED — `AP-22`**).
- **`sonner` for toasts is MANDATORY (`AP-22`):** **every form submission** shows appropriate **success or failure feedback** through a toast, and **any operation that requires user notification** uses Sonner — no silent submissions.
- **`framer-motion` for section motion (`APPROVED — AP-22`):** homepage sections use one simple pattern — `initial` (opacity 0, y +24) → `whileInView` (once), or `animate` for the above-the-fold hero, with staggered delays for card grids; `MotionConfig reducedMotion="user"` in the root layout disables transform animations for reduced-motion users.
- **`chart.js` for dashboard charts (`APPROVED — AP-22`):** the donor overview doughnut and bar charts use `import Chart from "chart.js/auto"` with the Stitch reference's exact config (colours, cutout, grid, ticks, tooltips); each chart component creates its instance in `useEffect` and destroys it on unmount.
- Status/role badges are centralized components (`StatusBadge`, `RoleBadge`) so enum values live in one place — all lowercase per `AP-18`.
- Forms show server `details[]` field errors from the validation envelope (`docs/api-design.md` §2.2).
- No client-side business-rule enforcement beyond required-field feedback — every rule is re-checked by the server.

---

## 7. Environment variables (IMPLEMENTED — see `client/.env.example`)

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Public | Deployed Express backend HTTPS origin for `lib/api.ts`. Mandatory in production (fails fast on missing/invalid/localhost value); local dev defaults to `http://localhost:8080`. |
| `NEXT_PUBLIC_BASE_URL` | Public | Better Auth client `baseURL` (`app/lib/auth-client.ts`); must equal the deployed Vercel frontend origin. |
| `NEXT_PUBLIC_IMAGEBB_API_KEY` | Public | ImgBB key for direct browser avatar upload — **not a secret** (`AP-16`). |
| `MONGODB_URI` | Server-only | Native `MongoClient` for Better Auth + `mongodbAdapter` (shared `users` collection). |
| `BETTER_AUTH_SECRET` | Server-only | Better Auth signing secret. |
| `BETTER_AUTH_URL` | Server-only | Better Auth `baseURL`; must equal the exact same Vercel origin as `NEXT_PUBLIC_BASE_URL` and the Express `BETTER_AUTH_URL` (JWT `iss`/`aud`). |

Secrets never enter the client bundle. The backend JWKS endpoint must be publicly reachable at `<BETTER_AUTH_URL>/api/auth/jwks`.

*End of frontend architecture document.*
