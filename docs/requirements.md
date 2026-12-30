# DropBuddy — Project Overview and Requirements

| Item | Value |
| --- | --- |
| Document | Project overview, feature scope and business rules baseline |
| Project | DropBuddy — blood donation platform |
| Source of truth | The approved assignment requirements (business rules in §3) |
| Architecture reference | [NS-Sheam/parcel-pro](https://github.com/NS-Sheam/parcel-pro) (structure and conventions only — no courier-specific content) |
| Prepared | 21 December 2026 |
| Status | **APPROVED — Stage 2 decisions frozen (22 December 2026)** — approved baseline and business rules; implementation in progress |
| Companion documents | `docs/system-architecture.md`, `docs/backend-architecture.md`, `docs/frontend-architecture.md`, `docs/authentication.md`, `docs/database-design.md`, `docs/api-design.md`, `docs/external-services.md`, `docs/open-questions.md` |

> This document records what DropBuddy is and the business rules that govern it. The assignment requirements are the source of truth for business rules; ParcelPro is the source of truth for architecture and documentation conventions only. §5 is the **historical Stage 2 starter-scaffold inventory (21 December 2026)**; current implementation state is in `docs/frontend-architecture.md` §5.1 and `docs/backend-architecture.md` §1–§3.

---

## 1. How to read this document

### 1.1 Status labels (used across all `docs/`)

| Label | Meaning |
| --- | --- |
| **APPROVED** | Explicitly decided (by the assignment requirements or by the project owner). Implement as written. |
| **PROPOSED** | Recommended architecture following the ParcelPro reference and the existing scaffold. Not yet approved; see `docs/open-questions.md`. |
| **PENDING APPROVAL** | An open decision with more than one reasonable option. Must be approved before the related work is implemented. |

### 1.2 Priority labels

- **Must** — required by the assignment.
- **Out of scope** — not part of this project; do not invent it.

---

## 2. Project overview

DropBuddy is a web platform that connects blood donors with people who need blood. Donors create profiles with their blood group and location, browse and confirm available donation requests, and manage their own requests. Volunteers create and coordinate donation requests. Admins manage users and oversee the platform. A funding page lets everyone contribute money, and an AI chatbot answers common questions.

The application is a two-part system:

- **Client** — Next.js (App Router) single-page application: public pages, authentication screens, and three role-based dashboards.
- **Server** — Express 5 REST API: authorization, business rules, MongoDB persistence, and integrations with SSLCommerz (Stripe fallback) and the Gemini API. Profile images are uploaded by the client directly to ImageBB; the server only validates the returned URL (`AP-16`).

Authentication is provided by Better Auth running inside the Next.js application; the Express API verifies Better Auth-issued JWTs (see `docs/authentication.md`, approved as **Option A**).

---

## 3. Business rules (APPROVED — source of truth)

These rules come from the assignment requirements and are binding. Every rule ID is referenced from the design documents.

| ID | Rule |
| --- | --- |
| **BR-01** | Public registration **always creates a donor account**. Privilege fields are never accepted from the client. |
| **BR-02** | **Admin accounts are created manually** — there is no public or self-service path to admin. |
| **BR-03** | Admin can **promote users to volunteer or admin** (and demote back to donor). |
| **BR-04** | Volunteers can **create donation requests** and **manage request statuses**. They **cannot edit or delete requests** and **cannot manage users**. |
| **BR-05** | Donors can **manage their own requests** (create, edit, delete) and **their own profiles**. |
| **BR-06** | **Blocked donors cannot create requests**, but **can still confirm available donation requests**. |
| **BR-07** | The **first successful donor confirmation** reserves a pending request and changes its status to `inprogress`. |
| **BR-08** | A reserved request is **no longer available** for another donor to confirm. |
| **BR-09** | Reservation must be enforced **atomically by the backend** (no read-then-write races). |
| **BR-10** | Normal request lifecycle: `pending → inprogress → done` or `pending → inprogress → canceled`. |
| **BR-11** | **All three roles** (donor, volunteer, admin) can access the funding page and contribute. Guests may **view** the funding page but **cannot contribute** — authentication is required (`AP-24` in `docs/open-questions.md`). |

### 3.1 Derived design consequences (PROPOSED, follow directly from §3)

- Confirmation of a request is a backend endpoint with a single conditional atomic update (`BR-07`–`BR-09`); the client never sets status directly.
- The role and account status used for authorization are read from MongoDB on every request, so a promotion or block takes effect immediately (`docs/authentication.md` §5).
- `blocked` restricts **request creation only** — it must not block authentication or confirmation (`BR-06`). This deliberately differs from the ParcelPro reference, where suspended accounts are rejected outright.

### 3.2 Confirmation and ownership rules (APPROVED — `AP-08`, formerly `Q-DEC-01`)

- Donor, volunteer and admin may confirm an available request **created by another user**; **no user may confirm their own request**, regardless of role.
- Blocked donors may confirm other users' available requests (BR-06); confirmation stays a single atomic backend update (BR-07…BR-09) and later attempts are rejected (`409 REQUEST_ALREADY_TAKEN`).
- A request **owner may cancel their own request only while it is `pending`**; once `inprogress`, the owner cannot cancel directly — volunteers/admins perform the transition (BR-10).
- Volunteers may view all requests and manage statuses but never edit/delete (BR-04); admins have full request management (confirm, edit, delete, cancel, status changes).
- **Resolved (`AP-24`):** admins **cannot create** requests; guest funding contributions **require authentication** (`payments.userId` stays non-null); the chatbot **requires login**.

---

## 4. Feature scope (design baseline)

All features below are **design targets only** — none are implemented.

### 4.1 Public (Must)

| Area | Capability |
| --- | --- |
| Landing page | Project introduction, navigation |
| Authentication | Register (always donor), login, logout, session handling |
| Available requests | Browse/filter donation requests that are available (`pending`) |
| Funding page | View funding information; contributing requires login (`AP-24`, see BR-11) |
| Chatbot | AI assistant answering donation/app questions (Gemini) — **requires login** (`AP-24`); the backend rejects unauthenticated requests |

### 4.2 Donor (Must)

| Area | Capability |
| --- | --- |
| Profile | View/edit own profile, blood group, district, donation history fields, profile image |
| Own requests | Create, edit, delete own donation requests; cancel own while `pending` (AP-08); view their statuses |
| Confirmation | Confirm an available `pending` request created by another user — never their own (AP-08); blocked donors retain this right (BR-06) |
| Funding | Contribute and view own payment history |

### 4.3 Volunteer (Must)

| Area | Capability |
| --- | --- |
| Requests | Create donation requests; manage (transition) statuses of requests; view all requests (AP-08) |
| Restrictions | Cannot edit or delete requests; cannot manage users (BR-04) |
| Profile / funding | Own profile; funding contributions (BR-11) |

### 4.4 Admin (Must)

| Area | Capability |
| --- | --- |
| Users | List/search users; promote to volunteer or admin (BR-03); block/unblock donors |
| Oversight | View all requests and payment records; confirm, edit, delete, cancel and manage request statuses (AP-08) — **admins cannot create requests** (`AP-24`) |
| Funding | Contributions and full payment visibility (BR-11) |

> **Unresolved requirement ambiguity (`AP-19`):** the assignment mentions admin *"content management"* but **does not define its functionality**. This is **not** approval to build a CMS or to add content-management collections; nothing is implemented or documented for it. Revisit only if the assignment source or an explicit clarification defines the feature.
>
> Homepage sections such as **Featured** and **Contact Us** remain required UI elements where the assignment specifies them; they do **not** automatically require new database collections.

### 4.5 Out of scope (do not invent)

Blog/CMS content, notifications (email/SMS/push), volunteer application workflow, donation appointment scheduling, medical eligibility logic, multi-tenant or org features, public third-party API, analytics/BI, data export, mobile apps — **all excluded by approved scope `AP-19`**. If the assignment later requires any of these, they enter as a written change request with explicit approval, not as an implementation default.

---

## 5. Historical Stage 2 repository state (21 December 2026)

The tables below record the **starter scaffold at the end of architecture planning** (not the current state). Current implementation: Express modules and Mongoose models are active (`docs/backend-architecture.md`), the client has all Stitch page clones plus wired auth/profile/funding/payment flows (`docs/frontend-architecture.md` §5.1), and `server/index.ts` was removed under `AP-21`.

### 5.1 `client/` — create-next-app scaffold

| Item | State |
| --- | --- |
| `package.json` | Next `16.5.3`, React `19.3.1`, Tailwind `4.3.3` (`@tailwindcss/turbopack`), `packageManager: bun@1.5.0`; scripts `dev/build/start/lint` |
| `bun.lock` | Present (Bun is the package manager) |
| `next.config.ts` | `cacheComponents`, `partialPrefetching`, `reactCompiler`, Turbopack CSS loader for Tailwind |
| `tsconfig.json` | `@/* → ./src/*` path alias, strict |
| `src/app/` | Default `layout.tsx`, `page.tsx` (template home), `globals.css` (Tailwind v4 `@import` + `@theme`), `favicon.ico` |
| `.env.local` | Exists, **empty** |
| `AGENTS.md` | Auto-generated Next.js agent block (preserve — see root `AGENTS.md`) |
| shadcn/ui, Lucide, sonner, Framer Motion, auth, API layer, feature folders | **Not present** — client UI libraries approved under `AP-22`, installed during frontend implementation |

### 5.2 `server/` — Express 5 scaffold

| Item | State |
| --- | --- |
| `package.json` | `express ^5.3.0`, `cors`, `dotenv`; scripts `dev` (nodemon + tsx), `build` (tsc), `start` (node), `typecheck` |
| `bun.lock` | Present |
| `src/app.ts` | Working: `cors()`, `express.json()`, `express.urlencoded({ extended: true })`, root `GET /` health JSON |
| `src/server.ts` | Working: listens on `env.PORT`, graceful `SIGTERM`/`SIGINT` shutdown |
| `src/config/env.ts` | Typed `dotenv` config for `PORT`, `NODE_ENV` only |
| `src/routes/index.ts` | **Empty file** (intended route-registration point) |
| `src/errors/AppError.ts`, `src/middlewares/globalErrorHandler.ts`, `src/utils/sendResponse.ts`, `src/utils/catchAsync.ts` | **Empty placeholders** — same names as the ParcelPro implementations |
| `src/modules/example/*` | **Empty placeholders** establishing the `*.model / *.service / *.controller / *.route` module convention |
| `index.ts` (server root) | `bun init` leftover (`console.log("Hello via Bun!")`), not the app entry — removed when backend implementation starts (`AP-21`) |
| `.env` | `PORT`, `NODE_ENV` only |
| Database, auth, integrations | **Not present** |

### 5.3 Repository notes

- One root `.git` versions the whole project — `client/` and `server/` in a single repository (**APPROVED — `AP-20`**). The former nested `client/.git` (create-next-app init) was backed up outside the repository, verified, and removed; no submodules.
- No root `package.json` / workspace: `client/` and `server/` are independent Bun projects.

---

## 6. Requirement traceability

| Requirement area | Where designed |
| --- | --- |
| Business rules BR-01…BR-11 | §3 above; enforcement in `docs/backend-architecture.md` §6, `docs/authentication.md` §7–7.2 |
| Authentication (Option A) | `docs/authentication.md` |
| Data model | `docs/database-design.md` |
| API contracts | `docs/api-design.md` |
| External services (ImageBB, SSLCommerz, Stripe, Gemini) | `docs/external-services.md` |
| Open decisions | `docs/open-questions.md` |

*End of requirements document.*
