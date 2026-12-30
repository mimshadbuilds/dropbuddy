# DropBuddy — Backend Architecture

| Item | Value |
| --- | --- |
| Document | Express backend structure, modules, middleware, error handling and core business workflows |
| Project | DropBuddy — blood donation platform |
| Base path | `/api/v1` (APPROVED — `AP-11`) |
| Architecture reference | [NS-Sheam/parcel-pro](https://github.com/NS-Sheam/parcel-pro) (`api/`) |
| Status | **APPROVED — Stage 2 decisions frozen (22 December 2026)**; modules in §2–§6 implemented (`POST /chat` pending) |
| Companion documents | `docs/system-architecture.md`, `docs/authentication.md`, `docs/api-design.md`, `docs/database-design.md`, `docs/external-services.md`, `docs/open-questions.md` |

> This document specifies the shape of `server/`, following ParcelPro backend conventions adapted to DropBuddy's business rules. The scaffold conventions are preserved; `AppError.ts`, `catchAsync.ts`, `sendResponse.ts`, `globalErrorHandler.ts` and the `routes/index.ts` registry are implemented, all feature modules below are active, `server/index.ts` was removed (`AP-21`), and `modules/example/*` remains as a convention placeholder.

---

## 1. Review of the original backend scaffold (APPROVED — historical Stage 2 baseline, 21 December 2026)

> The "Current state" column records the 21 December 2026 starter scaffold (`docs/requirements.md` §5.2); the planned treatment has since been carried out as described above and in §2–§5.

| Path | Current state | Planned treatment |
| --- | --- | --- |
| `src/app.ts` | `cors()`, `express.json()`, `express.urlencoded({ extended: true })`, root `GET /` | **Preserve** `urlencoded` (required for SSLCommerz IPN POSTs); add the middleware pipeline of §4; keep root route |
| `src/server.ts` | Listen + graceful shutdown | **Preserve**; add `connectDB()` before listen (ParcelPro pattern) |
| `src/config/env.ts` | Typed `PORT`, `NODE_ENV` | **Extend** with fail-fast parsing (ParcelPro style) |
| `src/routes/index.ts` | Empty | Fill with the `moduleRoutes` registry (§3) |
| `src/errors/AppError.ts`, `src/utils/{catchAsync,sendResponse}.ts`, `src/middlewares/globalErrorHandler.ts` | Empty placeholders | Fill with the ParcelPro implementations (`AppError(statusCode, code, details)`, envelope helpers) |
| `src/modules/example/*` | Empty placeholders | Establishes the module convention; kept until the first real feature module replaces it, then removed together with it (**approved future action — `AP-21`**, not now) |
| `index.ts` (server root) | `bun init` leftover | Kept for now; removed **when backend implementation starts** — `src/server.ts` is the real entry point (**approved future action — `AP-21`**, not now) |
| Imports | Explicit `.js` extensions (`NodeNext` module resolution) | **Keep this convention** in all new files |

---

## 2. Directory layout (design shape; implemented modules noted below)

```text
server/src/
├── app.ts                         # [existing] + pipeline of §4
├── server.ts                      # [existing] + DB bootstrap
├── config/
│   ├── env.ts                     # [existing] fail-fast env parsing
│   ├── db.ts                      # mongoose.connect(DATABASE_URL)
│   └── sslcommerz.ts              # gateway client (init/validate/query) — ParcelPro pattern
├── constants/
│   ├── roles.ts                   # donor | volunteer | admin ; active | blocked — lowercase (AP-18)
│   └── errorCodes.ts              # stable machine-readable error codes
├── middlewares/
│   ├── authenticate.ts            # jose JWKS verification + live user read (docs/authentication.md)
│   ├── authorizeRoles.ts          # deny-by-default role guard
│   ├── validateRequest.ts         # zod boundary validation (AP-13) → req.validated
│   ├── notFoundHandler.ts         # 404 JSON for unmatched routes
│   └── globalErrorHandler.ts      # [existing placeholder] centralized formatter
├── errors/
│   └── AppError.ts                # [existing placeholder] — matches the scaffold at `server/src/errors/AppError.ts`
├── utils/
│   ├── catchAsync.ts              # [existing placeholder]
│   ├── sendResponse.ts            # [existing placeholder]
│   └── pagination.ts              # page/limit parsing, pagination block builder, escaped search
├── types/express.d.ts             # req.user / req.validated augmentation
├── routes/index.ts                # [existing placeholder] moduleRoutes registry
├── scripts/promote-admin.ts       # first-admin bootstrap by email (BR-02) — AP-23, ParcelPro pattern — created during implementation
├── services/                      # external HTTP clients (no Express types)
│   ├── gemini.service.ts          # Gemini integration: @google/genai SDK init + API calls (AP-17)
│   └── (stripe…)                  # deferred — fallback only if SSLCommerz proves infeasible (AP-15)
└── modules/
    ├── auth/           auth.route · auth.controller · auth.service · auth.validation
    ├── user/           user.model · user.interface · user.admin.route · user.admin.service · user.admin.validation
    ├── donation-request/  donation-request.model · .interface · .route · .controller · .service · .validation
    ├── payment/        payment.model · payment.route · payment.admin.route · payment.controller · payment.service (common provider interface — AP-15) · payment.validation
    └── chat/           chat.route (endpoint registration) · chat.controller (request/response) · chat.service (DropBuddy prompts + app logic — AP-17) · chat.validation
```

**Module convention (ParcelPro):** each domain module owns `<name>.{route,controller,service,model,interface,validation}.ts`; admin-only route files are `<name>.admin.route.ts`. Controllers parse/validate and call services; services hold business logic; models hold schemas and indexes; `services/` at top level holds third-party HTTP clients.

**Actual implementation (factual note):** the active modules are `health`, `user` (`user.route.ts` mounted at `/auth` + `user.admin.route.ts` at `/admin/users`), `donationRequest`, `donorSearch`, `location`, `payment` (`payment.route.ts` + `payment.admin.route.ts`) and the `example` placeholder; `config/{env,sslcommerz}.ts`, `middlewares/{authenticate,authorizeRoles,validateRequest,globalErrorHandler}.ts`, `errors/AppError.ts`, `utils/{catchAsync,sendResponse}.ts` and `types/express.d.ts` are implemented. `scripts/promote-admin.ts`, `services/*` and the `chat` module are **not yet implemented**.

---

## 3. Route registration (ParcelPro pattern — implemented)

`src/routes/index.ts` is a registry mounted at `/api/v1`:

```ts
interface ModuleRoute { path: string; route: Router }

const moduleRoutes: ModuleRoute[] = [
  { path: '/health',          route: HealthRoutes },
  { path: '/auth',            route: UserRoutes },          // GET/PATCH /me
  { path: '/requests',        route: DonationRequestRoutes },
  { path: '/admin/users',     route: AdminUserRoutes },
  { path: '/donors',          route: DonorSearchRoutes },
  { path: '/locations',       route: LocationRoutes },
  { path: '/payments',        route: PaymentRoutes },       // includes PaymentAdminRoutes
];
```

`POST /chat` (`ChatRoutes`) is planned — not registered yet (the client chatbot is a static clone).

`app.ts` mounts `app.use('/api/v1', router)` (**APPROVED — `AP-11`**, matches ParcelPro).

---

## 4. Middleware pipeline (PROPOSED — ParcelPro order)

### 4.1 Application level (`app.ts`)

1. `helmet()` — security headers, registered before CORS
2. `cors(corsOptions)` — strict `CORS_ORIGINS` allow-list from validated env (no wildcard; non-browser requests with no `Origin` header allowed; credentials and explicit methods/headers)
3. `app.use('/api/v1/payments/webhook/stripe', express.raw({ type: 'application/json', limit: '100kb' }))` — **route-specific raw-body parser only** for the Stripe webhook, preserving the exact raw JSON bytes for signature verification before the general JSON parser runs; other routes are unaffected
4. `express.json({ limit: '100kb' })` — general JSON body parser
5. `express.urlencoded({ extended: true, limit: '100kb' })` — general URL-encoded body parser, preserved for SSLCommerz callbacks
6. Root `GET /` — health response in the approved success envelope
7. `app.use('/api/v1', apiV1Router)` — API router mounted at `/api/v1`
8. `notFoundHandler` — 404 envelope for unmatched paths
9. `globalErrorHandler` — centralized error formatter

`requestId` (hand-written middleware, no package), rate limiting (**`express-rate-limit` explicitly excluded by `AP-14`**) and structured logging remain **unapproved**.

### 4.2 Route level (standard chain)

```text
authenticate → authorizeRoles(...allowedRoles) → validateRequest({ params/query/body }) → controller
```

- `authenticate`: `jose` `createRemoteJWKSet(BETTER_AUTH_JWKS_URL)` + `jwtVerify` (issuer/audience = `BETTER_AUTH_URL`), then a **live MongoDB user read**; attaches `req.user = { id, name, email, image, role, status }`. Full spec: `docs/authentication.md` §4.
- `authorizeRoles('donor' | 'volunteer' | 'admin')` (lowercase values — `AP-18`): deny-by-default `403` otherwise.
- `validateRequest`: boundary validation storing parsed input on `req.validated` using **Zod (`AP-13`)** — ParcelPro approach: schemas live in each feature module (`modules/<name>/*.validation.ts`); Zod concepts are introduced gradually during implementation.

---

## 5. Error handling and response conventions (PROPOSED — ParcelPro)

- **Success:** `{ success: true, message, data, pagination? }` via `sendResponse` / `sendPaginated` (`pagination` block per `AP-10`).
- **Error:** `{ success: false, message, error: { code, requestId?, details? } }` via `globalErrorHandler`.
- `AppError(statusCode, code, details?)` for operational errors; `catchAsync` forwards rejected promises to Express 5's error handler.
- `globalErrorHandler` normalizes: `AppError` → as-is; Mongoose `ValidationError` → `400 VALIDATION_ERROR`; `CastError` → `400`; Mongo duplicate key `E11000` → `409 DUPLICATE_RESOURCE`; JSON syntax → `400`; anything else → `500` with message masked in production.
- Error codes and status-code table: `docs/api-design.md` §3–4.

---

## 6. Core business workflows

### 6.1 Donation request lifecycle (BR-10 + `AP-08`; enforcement PROPOSED)

```mermaid
stateDiagram-v2
    [*] --> pending: POST /requests (donor not blocked / volunteer)
    pending --> inprogress: POST /requests/:id/confirm — atomic, first winner only, never own request
    pending --> done: PATCH /requests/:id/status (volunteer/admin)
    pending --> canceled: owner cancels own pending OR volunteer/admin status change (AP-08)
    inprogress --> done: PATCH /requests/:id/status (volunteer/admin)
    inprogress --> canceled: PATCH /requests/:id/status (volunteer/admin) — owner cannot cancel directly (AP-08)
    done --> [*]
    canceled --> [*]
```

- Terminal states (`done`, `canceled`) have no outgoing transitions; any attempted transition returns `409 INVALID_TRANSITION`.
- Ownership: edit/delete are owner-only for donors (BR-05) and permitted for admins (`AP-08`); volunteers never edit/delete (BR-04); foreign access returns `404` (non-enumerating, ParcelPro convention).
- Owner cancellation (`AP-08`): the requester may cancel their **own** request **only while `pending`**; from `inprogress` onward only volunteers/admins move it.
- Volunteer restrictions (BR-04, `AP-08`) are enforced in the route/service layer: volunteers reach `POST /requests` and `PATCH /requests/:id/status` only — no `PATCH`/`DELETE` on the resource itself, no user endpoints.

### 6.2 Atomic confirmation / reservation (BR-07…BR-09)

The reservation is a **single conditional update** — never read-then-write:

```
findOneAndUpdate(
  { _id: requestId, status: 'pending', requesterId: { $ne: req.user.id } },   // no self-confirmation (AP-08)
  { $set: { status: 'inprogress', confirmedById: req.user.id, confirmedAt: now } },
  { new: true }
)
```

- Result `null` → re-read → `409 REQUEST_ALREADY_TAKEN` (or `404` if missing) — the request is instantly unavailable to every other donor (**BR-07, BR-08**).
- Because the guard and the write are one operation, concurrent confirmations cannot both succeed (**BR-09**). Works on standalone MongoDB and replica sets alike; no transactions required (same approach as ParcelPro's parcel transitions).
- The `blocked` check for **creating** requests happens in the same service layer but is a separate rule (**BR-06**: blocked users may still confirm).

### 6.3 User administration (BR-01…BR-03, PROPOSED)

| Action | Path | Rule |
| --- | --- | --- |
| Public registration | Better Auth (Next.js) `sign-up` | Always `role: 'donor'`, `status: 'active'` — server-forced defaults, not client input (BR-01) |
| First admin | `bun run promote-admin` (`src/scripts/promote-admin.ts`) | **APPROVED (`AP-23`)** — one-time script promotes an existing registered user to `admin` by email; no account creation, no public admin endpoint, no arbitrary role assignment (BR-02); created during backend implementation; later role changes use `PATCH /admin/users/:id/role` (BR-03) |
| Promote/demote | `PATCH /admin/users/:id/role` | Admin only (BR-03) |
| Block/unblock | `PATCH /admin/users/:id/status` | Admin only; blocks request creation only (BR-06) |

### 6.4 Funding / payments (summary)

Full flow in `docs/external-services.md` §3: create pending `payments` record → active gateway session → gateway redirect → server-side validation/webhook → conditional, idempotent status update. Funding totals derive only from `success` records. **Contributions require an authenticated user (`AP-24`):** `payments.userId` is required and non-null; guests may view the funding page but cannot initiate contributions. **Provider policy per `AP-15`:** SSLCommerz is primary; Stripe only if SSLCommerz proves infeasible; business logic goes through a **common payment-provider interface** so no gateway-specific types leak into services.

**Implementation status (`AP-15` policy unchanged):** Stripe is currently the temporary active payment gateway when both `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are configured; otherwise, the backend selects SSLCommerz. The selected gateway is stored on each payment record (`payments.gateway`), verification (`GET /payments/verify/:tranId`) reconciles through that record's gateway, and the existing SSLCommerz integration remains intact.

---

## 7. Data access rules (PROPOSED)

- Mongoose models declare only **application-owned** fields; Better Auth owns `sessions`, `accounts`, `verifications`, `jwks` and its own columns on `users` (see `docs/database-design.md` §3).
- **Mongoose usage (AP-09):** keep schemas, models and queries simple and beginner-friendly; prefer standard CRUD methods before advanced patterns; keep database operations inside the module that owns the collection (`modules/<name>/`); explain unfamiliar Mongoose concepts at implementation time; avoid plugins and unnecessary abstractions. **Atomic conditional updates are preserved** for business rules such as reservation (§6.2).
- Every self-scoped query injects `{ requesterId: req.user.id }` / `{ userId: req.user.id }`.
- Profile image URLs (`AP-16`): Express stores only a URL string — validated as **HTTPS on an approved ImgBB domain** before saving. The frontend uploads the file directly to ImgBB; **image files never reach the backend** (no upload endpoint, no multipart parsing).
- Money is stored as integer minor units (ParcelPro's integer-poisha convention applied to BDT) — **PROPOSED**; see `docs/database-design.md` §1.5.
- No hard deletes for financial records; request deletion is owner-only per BR-05.

---

## 8. Scripts and dependencies (scripts — `AP-12`; backend dependencies — `AP-14`, `AP-17`; validation — `AP-13`)

| Item | Current | Options / decision | See |
| --- | --- | --- | --- |
| Server dev/prod scripts | `nodemon+tsx` dev / `tsc` build / `node` start / `typecheck` (identical in shape to ParcelPro) | **APPROVED (`AP-12`): keep unchanged** — `dev` = nodemon + tsx, `build` = tsc, `start` = Node on compiled JS, `typecheck` = `tsc --noEmit`; all run via `bun run`. Bun-native runner declined; working tooling is not replaced unnecessarily | `AP-12` |
| Server dependencies | `express`, `cors`, `dotenv` (initial scaffold); **now installed:** `mongoose` (AP-09), `zod` (AP-13), `helmet`, `jose` (AP-01), `mongodb` (Better Auth native driver), **`@google/genai`** (`AP-17`) | **APPROVED (`AP-14`, `AP-17`) and installed.** **Retained existing (never re-added):** `express`, `cors`, `dotenv`. **Dev tooling preserved:** `nodemon`, `tsx`, TypeScript. **Excluded:** `express-rate-limit` (not in ParcelPro's `api/package.json`); any other package needs separate justification; no duplicates of existing packages. Client-side packages not covered | `AP-13`, `AP-14`, `AP-17` |

*End of backend architecture document.*
