# DropBuddy — Open Questions and Decision Log

| Item | Value |
| --- | --- |
| Document | Resolved decisions and open architecture questions requiring approval |
| Project | DropBuddy — blood donation platform |
| Source of truth | Assignment requirements; ParcelPro reference for architecture recommendations |
| Status | **`Q-DEC-01`→`AP-08`, `Q-DEC-02`→`AP-09`, `Q-DEC-03`→`AP-10`, `Q-DEC-04`→`AP-11`, `Q-DEC-05`→`AP-12`, `Q-DEC-06`→`AP-15`, `Q-DEC-07`→`AP-13`, `Q-DEC-08`→`AP-14`, `Q-DEC-09`→`AP-16`, `Q-DEC-10`→`AP-17`, `Q-DEC-11`→`AP-18`, `Q-DEC-12`→`AP-19`, `Q-DEC-13`→`AP-20`, `Q-DEC-14`→`AP-21`, `Q-DEC-15`→`AP-22`, `Q-DEC-16`→`AP-23`, `Q-DEC-17`→`AP-24`; **0 items PENDING APPROVAL — all Stage 2 decisions resolved (final consistency audit completed), §2 fully resolved; Stage 2 architecture FROZEN (22 December 2026)** |
| Prepared | 21 December 2026 |
| Companion documents | `docs/requirements.md`, `docs/system-architecture.md`, `docs/backend-architecture.md`, `docs/frontend-architecture.md`, `docs/authentication.md`, `docs/database-design.md`, `docs/api-design.md`, `docs/external-services.md` |

> This document is the single decision log for DropBuddy. §1 records decisions **already approved** — implement them as written. §2 lists every **open decision**: options, practical differences, a recommendation based on the ParcelPro reference and DropBuddy's requirements, and a **PENDING APPROVAL** marker. **Nothing in §2 may be implemented until explicitly approved.** **Status now: no open decisions remain — every item `Q-DEC-01`…`Q-DEC-17` is resolved as `AP-08`…`AP-24`; the §2 stubs are kept for history.**

---

## 1. Resolved decisions (APPROVED)

| ID | Decision |
| --- | --- |
| **AP-01** | **Authentication = Option A.** Better Auth runs inside Next.js; Next handles registration/login/session; Better Auth JWT capability configured; client sends `Authorization: Bearer <token>` to Express; Express verifies signatures via Better Auth JWKS using `jose`; Express reads the current user's role and status from MongoDB before authorization; public registration always creates a donor; admin accounts created manually. Full spec: `docs/authentication.md`. The earlier proposal to mount Better Auth directly on Express is **removed**. |
| **AP-02** | **Bun is the runtime and package manager** for both `client/` and `server/`. No npm/yarn/pnpm; only `bun.lock`. |
| **AP-03** | **ParcelPro (`NS-Sheam/parcel-pro`) is the primary architecture and coding reference**, adapted to DropBuddy; courier-specific content is not carried over. |
| **AP-04** | **Assignment requirements are the source of truth for business rules** (BR-01…BR-11 in `docs/requirements.md` §3). Where the reference conflicts with a business rule, the business rule wins (e.g. `blocked` vs `SUSPENDED` semantics — `docs/authentication.md` §4.1). |
| **AP-05** | **Existing client/server separation is preserved** (`client/` + `server/`), along with the existing scaffold files and the `NodeNext` explicit-`.js`-extension import convention. |
| **AP-06** | **Status labels** for all documentation: **APPROVED** / **PROPOSED** / **PENDING APPROVAL**. |
| **AP-07** | **`docs/` is the documentation source of truth**; documents must stay mutually consistent and must never describe proposed functionality as implemented. |
| **AP-08** | **Confirmation and ownership rules (formerly `Q-DEC-01`).** (1) Donor, volunteer and admin may confirm an available request **created by another user**. (2) **No user may confirm their own request**, regardless of role (the atomic guard keeps `requesterId: { $ne: user.id }`). (3) **Blocked donors may still confirm** other users' available requests (BR-06). (4) The first successful confirmation **atomically reserves** the request: `pending → inprogress` (BR-07…BR-09 — unchanged). (5) **Subsequent confirmation attempts are rejected** (`409 REQUEST_ALREADY_TAKEN`). (6) A request **owner may cancel their own request only while it is `pending`**. (7) Once `inprogress`, **the owner cannot cancel directly** — the transition then goes through volunteers/admins. (8) **Volunteers** may view all requests and manage statuses but **cannot edit or delete** requests (BR-04). (9) **Admins have full request management**: confirmation, editing, deletion, cancellation and status changes. Enforced per `docs/authentication.md` §7.2, `docs/api-design.md` §7.3 and `docs/backend-architecture.md` §6. |
| **AP-09** | **MongoDB ODM = Mongoose for the Express backend (formerly `Q-DEC-02`).** All application database access uses Mongoose; the native MongoDB driver remains limited to Better Auth's adapter (unchanged — AP-01). Development guidelines: keep Mongoose usage **beginner-friendly and easy to understand**; follow the existing ParcelPro-inspired **feature-module architecture**, with database operations organized inside the module that owns the collection; use **simple schemas and models**; **prefer standard CRUD methods** (`find`, `findById`, `create`, `findByIdAndUpdate`, …) before introducing advanced patterns; **explain unfamiliar Mongoose concepts** when implementing them; **avoid unnecessary abstractions, plugins and complicated patterns**; **preserve atomic database operations** for business rules such as donation-request reservation (`findOneAndUpdate` — BR-07…BR-09, `docs/backend-architecture.md` §6.2). Mongoose is for the Express backend only. Installation is approved under `AP-14` (not yet installed). |
| **AP-10** | **Pagination metadata key = `pagination` (formerly `Q-DEC-03`).** Paginated list responses use `{ success, message, data, pagination: { page, limit, total, totalPages } }` — the same key and block ParcelPro's `sendPaginated` implementation emits. The **error response structure is unchanged** (`{ success: false, message, error: { code, requestId?, details? } }`). The `pagination` object contains exactly the four approved fields; no `meta` key is used. Applied in `docs/api-design.md` §2 and §5. |
| **AP-11** | **API base path = `/api/v1` (formerly `Q-DEC-04`).** Express routes are registered under `/api/v1` (`app.use('/api/v1', router)`), and every endpoint example and route-registration guidance in the documentation uses this base path. Better Auth endpoints remain outside it at `/api/auth/*` (AP-01); gateway callback paths (`/api/v1/payments/sslcommerz/*`) sit under it. |
| **AP-12** | **Server scripts kept unchanged (formerly `Q-DEC-05`).** The existing `server/package.json` scripts stay exactly as scaffolded: `dev` = **nodemon + tsx**, `build` = **TypeScript compiler (`tsc`)**, `start` = **Node.js running the compiled JavaScript** (`node dist/server.js`), `typecheck` = **TypeScript check without output (`tsc --noEmit`)**. All scripts are executed via `bun run`; **Bun remains the mandatory package manager** (AP-02). Working tooling is not replaced unnecessarily — the Bun-native runner alternative (`bun --watch` / `bun build --target=bun`) is declined. |
| **AP-13** | **Backend request validation = Zod, following ParcelPro (formerly `Q-DEC-07`).** Validation uses zod schemas behind the `validateRequest({ params, query, body })` middleware with parsed output on `req.validated` — the ParcelPro approach (module `*.validation.ts` schemas plus a zod adapter/validator). **Schemas stay inside their respective feature modules** (`modules/<name>/*.validation.ts`). Zod concepts are introduced **gradually during implementation**, explained as they appear (consistent with the AP-09 guidance). The `zod` package itself is approved under `AP-14`. |
| **AP-14** | **Backend dependency approval (formerly `Q-DEC-08`), checked against ParcelPro's actual `api/package.json`.** *Approved to install (not yet installed):* **`mongoose`** (AP-09), **`zod`** (AP-13), **`helmet`** (HTTP security headers), **`jose`** (JWT verification, AP-01). *Already in the DropBuddy scaffold — retained, never re-added:* **`express`, `cors`, `dotenv`**. *Existing dev tooling — preserved:* **`nodemon`, `tsx`, TypeScript** (and their type packages). *Excluded:* **`express-rate-limit` is NOT approved** (it is not in ParcelPro's checked backend `package.json`); any additional dependency requires separate justification and approval; packages already present in DropBuddy's `package.json` must not be duplicated. *Not covered:* client-side packages — see the `Q-DEC-08` stub in §2. |
| **AP-15** | **Payment providers (formerly `Q-DEC-06`).** (1) **SSLCommerz is the primary payment provider.** (2) **Stripe is only a fallback**, to be integrated **if and only if the SSLCommerz integration proves infeasible** — it is not built up front (no Stripe endpoints, env vars or SDK until the fallback is triggered). (3) Business logic depends on a **common payment-provider interface** (create payment/session, server-side verification, gateway-result normalization) so providers are interchangeable and no gateway-specific SDK or payload shape leaks into services or controllers. The old wiring question (Express webhook vs Next-hosted Stripe checkout) is therefore **deferred**: it is decided only if the fallback is triggered, must implement the common interface, and remains subject to approval at that point. |
| **AP-16** | **ImageBB upload strategy (formerly `Q-DEC-09`), following the ParcelPro reference (`CONF-API-07`).** (1) The **Next.js frontend uploads profile images directly to ImgBB** using its API key. (2) ImgBB returns an **image URL** after a successful upload. (3) The frontend submits **only that URL** to the Express API when creating or updating a user profile (`PATCH /api/v1/auth/me`). (4) The **backend validates** that the URL uses **HTTPS** and belongs to an **approved ImgBB domain** before saving it. (5) The **backend never receives, processes or forwards image files** — no upload endpoint, no multipart parsing, no upload infrastructure or dependencies. **Security:** the frontend ImgBB API key is **publicly discoverable — never treat it as a secret**; file type and size are validated on the **frontend**; the returned URL is validated on the **backend**. |
| **AP-17** | **Gemini integration style (formerly `Q-DEC-10`), following the Programming Hero reference repository `ProgrammingHero1/railway-express-tickets-part7-pagination`.** The approved SDK is the official Google GenAI SDK **`@google/genai`** (not raw `fetch`, not the older `@google/generative-ai` package). **Adapted separation of responsibilities** (railway-specific chatbot logic/features are NOT copied): **(1) Gemini integration/service** — SDK initialization (`GoogleGenAI` with the environment API key) and API communication (`ai.interactions.create()`); **(2) chat feature service** — DropBuddy prompts and application logic; **(3) controller** — request handling and response; **(4) route** — endpoint registration. Reference files: `api/src/modules/chat/gemini.ts`, `api/src/modules/chat/chat.service.ts`, `api/package.json` (includes `@google/genai`). **`GEMINI_API_KEY` stays server-side in the backend environment — never exposed through a `NEXT_PUBLIC_` variable.** Installation approved here (approval only — not installed); this is the separate justification `AP-14` requires for an additional dependency. |
| **AP-18** | **Enum/status casing (formerly `Q-DEC-11`) — Option A: lowercase values.** Approved values: **roles** `donor`, `volunteer`, `admin`; **user statuses** `active`, `blocked`; **donation request statuses** `pending`, `inprogress`, `done`, `canceled` (the last four verbatim from the assignment, BR-10). Applies to backend schemas/constants (`constants/roles.ts`-style modules), database stored values, API request/response payloads and query params, and frontend role/status handling (badges, guards). **Rationale: the assignment is the business-rule source of truth (`AP-04`) — ParcelPro's `SCREAMING_SNAKE_CASE` convention is NOT copied where it conflicts with this decision.** |
| **AP-19** | **Scope: extra collections/features beyond the assignment (formerly `Q-DEC-12`) — Option A.** Only the approved collection groups may exist: **`users`**, the **Better Auth-managed collections** (`sessions`, `accounts`, `verifications`, `jwks`), **`donation_requests`** and **`payments`**. **No speculative collections or features** — blogs, notifications, chat history, audit logs, donor-search maps and similar extras are excluded. Any additional feature or collection enters only via a **written change request and explicit approval before implementation**. **Clarification — unresolved requirement ambiguity:** the assignment mentions admin *"content management"* but defines no functionality; this decision does **not** approve a CMS or any content-management collections and nothing may be built for it — revisit only if the assignment source or an explicit clarification defines the feature. Homepage sections such as Featured and Contact Us remain required UI elements where specified and do **not** automatically require new database collections. |
| **AP-20** | **Repository layout (formerly `Q-DEC-13`) — Option A: one root Git repository.** DropBuddy uses the **root `.git` for the entire project** — `client/` and `server/` are versioned together in a single repository (one history, simple commits/PRs; the standard layout for this structure). The **nested `client/.git`** (leftover from `create-next-app` init) is **backed up outside the repository, verified, and then removed**. **No submodules and no second repository are created**; client source files are untouched; nothing is committed as part of this decision. |
| **AP-21** | **Leftover scaffold cleanup (formerly `Q-DEC-14`) — Option A: staged cleanup.** Approved **future** actions: (1) **Keep `server/index.ts` for now** — the `bun init` leftover at the **server root** (the original question referred to it as `server/src/index.ts`; the file actually lives at `server/index.ts` — path corrected here per AGENTS.md rule 6) — and remove it **when backend implementation starts**, because `server/src/server.ts` is the actual application entry point; (2) **keep `server/src/modules/example/*` temporarily** as the module-structure reference; (3) **when the first real feature module is implemented, replace the example convention with that real module and remove the example placeholder files together.** **These are approved future cleanup actions — NOT permission to delete files during a documentation update.** No scaffold file may be removed until its stated trigger occurs. |
| **AP-22** | **Client-side UI libraries (formerly `Q-DEC-15`) — Option A, with Sonner mandatory.** Approved client libraries: **`shadcn/ui`** for reusable UI components, **`lucide-react`** for icons, **`sonner`** for toast notifications, and **`framer-motion`** for section entrance/scroll motion (added 26 December 2026 on explicit user request), and **`chart.js`** for dashboard charts (added 27 December 2026 on explicit user request). **Sonner is MANDATORY:** every form submission must provide appropriate **success or failure feedback** through a toast, and **any operation that requires user notification** uses Sonner — no silent submissions. **shadcn/ui components are added selectively as features need them — never generated in bulk.** Installation happens during the approved **frontend implementation stage**, not during documentation; these are **client-side** packages, separate from the backend approval `AP-14`. |
| **AP-23** | **Initial admin bootstrap (formerly `Q-DEC-16`) — Option A: one-time server script.** Script path **`server/src/scripts/promote-admin.ts`**, run with the command **`bun run promote-admin`** (the `promote-admin` entry is added to `server/package.json` when the script is implemented). The script **promotes an existing registered user to `admin` using their email address**. It **must not create accounts, must not expose a public admin-creation endpoint, and must not accept arbitrary role assignments** (BR-02). **All later promotions and demotions** go through the already approved **`PATCH /admin/users/:id/role`** endpoint (BR-03) — the script is never routine role management. Approved for **future backend implementation** — the file is not created now. (ParcelPro pattern: `src/scripts/promote-admin.ts`.) |
| **AP-24** | **Residual scope from `Q-DEC-01` (formerly `Q-DEC-17`) — Option A on all three sub-questions.** **(a) Admin donation request creation: admins CANNOT create donation requests** — admin permissions remain limited to the oversight and management actions already approved under `AP-08` (view all, confirm, edit, delete, cancel, status changes); **no admin request-creation endpoint or permission is added**. **(b) Guest funding contributions: authentication is required to contribute** — guests may **view** the funding page but cannot initiate contributions; **`payments.userId` remains required and non-null**, and every payment record stays associated with an authenticated user. **(c) Chatbot authentication: the Gemini chatbot requires authentication** — unauthenticated requests are **rejected by the backend**; **Gemini API credentials remain server-side**; **no public chatbot access** is introduced. |

---

## 2. Pending approval — open decisions (currently **none** — all resolved; stubs retained for history)

Each item: **Options → practical difference → recommendation → status: PENDING APPROVAL.**

### Q-DEC-01 — Confirmation and ownership rules — **RESOLVED, see §1 `AP-08`**

| | |
| --- | --- |
| **Status** | **APPROVED** — all nine confirmed rules are recorded as **`AP-08`** in §1 and propagated to `docs/requirements.md` §3.2, `docs/authentication.md` §7.2, `docs/backend-architecture.md` §6 and `docs/api-design.md` §7.3. |
| **Not covered by the approval** | Three sub-questions bundled into the original `Q-DEC-01` were **not** part of the finalized rules and were opened as **`Q-DEC-17`** — they are now **resolved under `AP-24`**: admins cannot create requests; guest funding contributions require authentication; the chatbot requires authentication. |

### Q-DEC-02 — ODM: Mongoose vs native MongoDB driver — **RESOLVED, see §1 `AP-09`**

| | |
| --- | --- |
| **Status** | **APPROVED** — **Mongoose** for the Express backend (beginner-friendly usage guidelines recorded as **`AP-09`** in §1); propagated to `docs/system-architecture.md`, `docs/database-design.md`, `docs/backend-architecture.md` and `AGENTS.md`. The Better Auth native-driver integration is unchanged (AP-01). |
| **Note** | Installing the `mongoose` package is approved under **`AP-14`** — approval only; nothing has been installed yet. |

### Q-DEC-03 — Response envelope: `meta` vs `pagination` key — **RESOLVED, see §1 `AP-10`**

| | |
| --- | --- |
| **Status** | **APPROVED** — use the **`pagination`** key with `{ page, limit, total, totalPages }`; error structure unchanged (`AP-10`). Propagated to `docs/api-design.md`, `docs/backend-architecture.md`, `docs/system-architecture.md` and `docs/frontend-architecture.md`. |

### Q-DEC-04 — API base path `/api/v1` — **RESOLVED, see §1 `AP-11`**

| | |
| --- | --- |
| **Status** | **APPROVED** — `/api/v1` as the Express API base path (`AP-11`), applied consistently in `docs/api-design.md`, `docs/backend-architecture.md` and `docs/system-architecture.md`. |

### Q-DEC-05 — Server dev/prod scripts — **RESOLVED, see §1 `AP-12`**

| | |
| --- | --- |
| **Status** | **APPROVED** — keep the existing scripts unchanged: `dev` = nodemon + tsx, `build` = tsc, `start` = Node on compiled JS, `typecheck` = `tsc --noEmit`, all run via `bun run` (`AP-12`). Propagated to `docs/system-architecture.md` §6–7 and `docs/backend-architecture.md` §8. The Bun-native runner alternative is declined; Bun stays the package manager (AP-02). |

### Q-DEC-06 — Payment providers: SSLCommerz primary, Stripe fallback — **RESOLVED, see §1 `AP-15`**

| | |
| --- | --- |
| **Status** | **APPROVED** — SSLCommerz as the primary payment provider; Stripe **only as a fallback if SSLCommerz integration proves infeasible**; a **common payment-provider interface** keeps business logic decoupled from any gateway (`AP-15`). Propagated to `docs/system-architecture.md`, `docs/external-services.md`, `docs/backend-architecture.md`, `docs/api-design.md` and `docs/database-design.md`. |
| **Deferred** | The former options A/B (Express webhook vs Next-hosted Stripe checkout) apply only if the fallback is ever triggered; that wiring must implement the common provider interface and be decided — and approved — at that point. |

### Q-DEC-07 — Request validation approach — **RESOLVED, see §1 `AP-13`**

| | |
| --- | --- |
| **Status** | **APPROVED** — **Zod** following ParcelPro's approach (`validateRequest` + module `*.validation.ts` schemas → `req.validated`); schemas stay inside their feature modules; Zod concepts introduced gradually during implementation (`AP-13`). The `zod` package is approved under `AP-14`. Propagated to `docs/backend-architecture.md` and `docs/api-design.md`. |

### Q-DEC-08 — Backend dependency approval — **RESOLVED, see §1 `AP-14`**

| | |
| --- | --- |
| **Status** | **APPROVED (backend scope, checked against ParcelPro's `api/package.json`)** — *approved to install:* `mongoose`, `zod`, `helmet`, `jose`; *retained existing:* `express`, `cors`, `dotenv`; *preserved dev tooling:* `nodemon`, `tsx`, TypeScript (`AP-14`). *Excluded:* `express-rate-limit`; any other package needs separate justification; no duplicates of packages already in DropBuddy's `package.json`. **Approval only — nothing has been installed.** |
| **Not covered** | **Client-side packages are NOT approved by this decision:** `better-auth` and its MongoDB adapter package (required by AP-01, import path per `V-1`) — plus multipart parser and Stripe packages — each needs its own justification and approval when its feature is scheduled. (The Gemini SDK **`@google/genai`** is now approved under `AP-17`; the UI libraries shadcn/ui, `lucide-react`, `sonner`, `framer-motion` and `chart.js` are approved under `AP-22`.) |

### Q-DEC-09 — ImageBB upload path — **RESOLVED, see §1 `AP-16`**

| | |
| --- | --- |
| **Status** | **APPROVED** — client-side direct upload to ImgBB (ParcelPro reference); the frontend sends **only the returned URL** to `PATCH /auth/me`; the backend validates **HTTPS + approved ImgBB domain** and **never handles image files** (`AP-16`). Propagated to `docs/system-architecture.md`, `docs/frontend-architecture.md`, `docs/backend-architecture.md`, `docs/api-design.md` and `docs/external-services.md`. |
| **Not approved** | The server-side proxy alternative (authenticated multipart upload endpoint) from the original options. |

### Q-DEC-10 — Gemini integration style — **RESOLVED, see §1 `AP-17`**

| | |
| --- | --- |
| **Status** | **APPROVED (Option B, updated)** — official Google GenAI SDK **`@google/genai`**, following the Programming Hero reference repository (`ProgrammingHero1/railway-express-tickets-part7-pagination`): `gemini` service for SDK init + API calls, `chat.service` for DropBuddy prompts/app logic, controller for request/response, route for endpoint registration; `GEMINI_API_KEY` server-side only, never `NEXT_PUBLIC_` (`AP-17`). Propagated to `docs/external-services.md`, `docs/backend-architecture.md` and `docs/system-architecture.md`. |
| **Not approved** | The original Option A (raw `fetch` to the REST endpoint) and the older `@google/generative-ai` package named in the original Option B text — the approved package is `@google/genai`. |
| **Not copied** | Railway-specific chatbot logic or features from the reference repository. |

### Q-DEC-11 — Enum/status casing — **RESOLVED, see §1 `AP-18`**

| | |
| --- | --- |
| **Status** | **APPROVED (Option A)** — lowercase values: roles `donor\|volunteer\|admin`, user statuses `active\|blocked`, request statuses `pending\|inprogress\|done\|canceled` (`AP-18`), justified by `AP-04` (assignment wording wins over reference-repository convention). Propagated to `docs/database-design.md`, `docs/api-design.md`, `docs/backend-architecture.md`, `docs/frontend-architecture.md` and `docs/authentication.md`. |
| **Not approved** | Option B — `SCREAMING_SNAKE_CASE` (`DONOR`, `PENDING`, `INPROGRESS`…) from ParcelPro's `constants/roles.ts`; not copied where it conflicts with `AP-18`. |

### Q-DEC-12 — Extra collections / features beyond the assignment — **RESOLVED, see §1 `AP-19`**

| | |
| --- | --- |
| **Status** | **APPROVED (Option A)** — exactly the required collection set (`users`, Better Auth collections, `donation_requests`, `payments`); no speculative collections or features; anything else enters only via a written change request with explicit approval before implementation (`AP-19`). Propagated to `docs/database-design.md`, `docs/requirements.md`, `docs/system-architecture.md` and `docs/external-services.md`. |
| **Ambiguity recorded** | Admin *"content management"* is mentioned by the assignment but **undefined** — logged as an **unresolved requirement ambiguity** (not a feature approval: no CMS, no content collections). Homepage sections (Featured, Contact Us) stay required UI where specified and imply no new collections. |
| **Not approved** | Option B — pre-building likely extras speculatively. |

### Q-DEC-13 — Nested `client/.git` repository — **RESOLVED, see §1 `AP-20`**

| | |
| --- | --- |
| **Status** | **APPROVED (Option A)** — one root Git repository covers `client/` and `server/`; the nested `client/.git` was **backed up outside the repository, verified, then removed**; no submodules, no new repository, no commits made (`AP-20`). Propagated to `docs/requirements.md` §5.3 and `AGENTS.md`. |
| **Not approved** | Option B (keep the nested repo, client versioned separately) and Option C (git submodules). |

### Q-DEC-14 — Leftover scaffold cleanup — **RESOLVED, see §1 `AP-21`**

| | |
| --- | --- |
| **Status** | **APPROVED (Option A, staged)** — keep `server/index.ts` (server root; the question called it `server/src/index.ts` — actual path corrected) until **backend implementation starts**, then remove it (`server/src/server.ts` is the real entry point); keep `server/src/modules/example/*` as the module-structure reference until the **first real feature module** replaces it, then remove the example placeholders together (`AP-21`). Propagated to `docs/backend-architecture.md` §2. |
| **Not approved** | Option B (keep everything permanently) and Option C (delete both now). |
| **Scope note** | Approved **future** cleanup actions only — no file was deleted, moved, renamed or modified by this decision; documentation updates never trigger removal. |

### Q-DEC-15 — Client-side extra libraries — **RESOLVED, see §1 `AP-22`**

| | |
| --- | --- |
| **Status** | **APPROVED (Option A, Sonner mandatory)** — `shadcn/ui` (added **selectively**, never in bulk), `lucide-react`, **`sonner`** for toasts: **mandatory on every form submission (success or failure) and whenever an operation requires user notification**, and `framer-motion` for section motion (added 26 December 2026), and `chart.js` for dashboard charts (added 27 December 2026) (`AP-22`). Propagated to `docs/frontend-architecture.md`, `docs/system-architecture.md` and `docs/requirements.md`. |
| **Not approved** | Option B (hand-rolled components on Tailwind only). |
| **Timing** | Approval only — packages are installed during the approved **frontend implementation stage**, not now; not covered by the backend approval `AP-14`. |

### Q-DEC-16 — Initial admin bootstrap method — **RESOLVED, see §1 `AP-23`**

| | |
| --- | --- |
| **Status** | **APPROVED (Option A)** — one-time server script **`server/src/scripts/promote-admin.ts`**, run as **`bun run promote-admin`**, promoting an existing registered user to `admin` **by email address**; it must not create accounts, expose a public admin-creation endpoint, or accept arbitrary role assignments (BR-02) (`AP-23`). Propagated to `docs/authentication.md` §6.2 and `docs/backend-architecture.md` §6.3. |
| **Not approved** | Option B (manual MongoDB update as the documented procedure) and Option C (Better Auth CLI) as the bootstrap mechanism. |
| **Scope** | Approval only — the script is created during **backend implementation**, not now; **all later role changes** continue through `PATCH /admin/users/:id/role` (BR-03). |

### Q-DEC-17 — Residual scope from `Q-DEC-01` — **RESOLVED, see §1 `AP-24`**

| | |
| --- | --- |
| **Status** | **APPROVED (Option A on all three):** **(a)** admins **cannot create** donation requests — oversight/management only per `AP-08`; no creation endpoint or permission. **(b)** contributing **requires authentication** — guests may view the funding page but not contribute; **`payments.userId` stays required and non-null**; every payment is tied to an authenticated user. **(c)** the chatbot **requires authentication** — the backend rejects unauthenticated requests; Gemini credentials stay server-side; no public chatbot access (`AP-24`). Propagated to `docs/requirements.md`, `docs/authentication.md`, `docs/api-design.md`, `docs/database-design.md`, `docs/external-services.md`, `docs/backend-architecture.md` and `docs/frontend-architecture.md`. |
| **Not approved** | (a) admin request creation; (b) guest contributions (nullable `userId`, anonymous payment records); (c) public chatbot access. |
| **Stage note** | With this decision, **Stage 2 decisions are fully resolved — 0 pending items**, subject to the final consistency audit. |

---

## 3. Verification points (not decisions — factual checks at implementation time)

| ID | Check | Why |
| --- | --- | --- |
| **V-1** | Better Auth MongoDB adapter import: `better-auth/adapters/mongodb` (ParcelPro reference) vs separate `@better-auth/mongo-adapter` package (current Better Auth 1.7.x docs at `/docs/adapters/mongo`) | Determines one import line + one dependency; verify against the **installed** Better Auth version before writing `client/src/lib/auth.ts` (`docs/authentication.md` §3.1). Same `mongodbAdapter(db, { client, usePlural })` shape either way. |
| **V-2** | Next.js 16 conventions (`proxy.ts` vs `middleware.ts`, typed route props, `export const instant = false` on session-reading layouts) | Local docs in `client/node_modules/next/dist/docs/` are authoritative (see `client/AGENTS.md`). |
| **V-3** | JWT plugin defaults (15-minute expiry, JWKS persistence in `jwks` collection vs static key) | Confirm from the installed plugin's docs/source when configuring `jwt()` (`docs/authentication.md` §3.1). |
| **V-4** | SSLCommerz sandbox endpoint/parameter names | Confirm against the gateway's current API docs when writing `config/sslcommerz.ts`. |

---

## 4. How decisions get resolved

1. The project owner reviews an item in §2 and replies with an approval (e.g. `"Q-DEC-17 = A"`). **No items are currently pending — all `Q-DEC-01`…`Q-DEC-17` are resolved (`AP-08`…`AP-24`); the workflow remains for any future decision.**
2. The item moves to §1 with an `AP-xx` ID, and every affected document (`docs/*.md`) is updated in the same change so the set stays consistent (AP-07).
3. Implementation of that item may then begin — in a **small, reviewable change** (root `AGENTS.md`), never bundled with unrelated work.

*End of decision log.*
