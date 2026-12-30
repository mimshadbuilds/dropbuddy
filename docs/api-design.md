# DropBuddy — REST API Design Standards

| Item | Value |
| --- | --- |
| Document | API conventions: base path, envelopes, status codes, pagination, middleware order |
| Project | DropBuddy — blood donation platform |
| Base path | `/api/v1` (APPROVED — `AP-11`) |
| Architecture reference | [NS-Sheam/parcel-pro](https://github.com/NS-Sheam/parcel-pro) (`docs/api-design.md`) |
| Status | **APPROVED — Stage 2 decisions frozen (22 December 2026)**; §7.1–§7.5 endpoints implemented, `POST /chat` (§7.6) pending |
| Companion documents | `docs/backend-architecture.md`, `docs/authentication.md`, `docs/database-design.md`, `docs/external-services.md`, `docs/open-questions.md` |

> This document defines the cross-cutting API conventions. Endpoint contracts follow in §7. The Express app mounts `/api/v1` with the §7.1–§7.5 modules (`/health`, `/auth`, `/requests`, `/payments`, `/admin/users`); `POST /chat` (§7.6) has no server endpoint yet. `/locations/*` and `/donors/search` are also mounted (used by the client forms/search clone) but their contracts are not formalised below. Auth endpoints live in Next.js under `/api/auth/*` and are **not** part of this API surface (`docs/authentication.md`).

---

## 1. Base structure, formats and units

| Concern | Standard | Notes |
| --- | --- | --- |
| Base URL | `/api/v1` | ParcelPro standard (APPROVED — `AP-11`) |
| Request/response format | `application/json; charset=utf-8` | **Exception:** SSLCommerz gateway callbacks arrive as `application/x-www-form-urlencoded` — the existing `express.urlencoded({ extended: true })` in `app.ts` is required |
| Timestamps | ISO-8601 UTC strings | Stored as UTC dates |
| Money | Integer **poisha** (`1 BDT = 100 poisha`) | Fields suffixed `Poisha` or documented as minor units; never floats (PROPOSED — `docs/database-design.md` §1.5) |
| Identifiers | MongoDB ObjectId hex strings (24 chars) | In URLs as `:id` |
| Enum values | Lowercase as per assignment (`pending`, `inprogress`, `donor`…) | **APPROVED — `AP-18`** (uppercase ParcelPro convention not used) |

---

## 2. Response envelopes

### 2.1 Success

```json
{ "success": true, "message": "Resource retrieved", "data": { } }
```

Paginated lists add `pagination`:

```json
{
  "success": true,
  "message": "Requests retrieved",
  "data": [ ],
  "pagination": { "page": 1, "limit": 20, "total": 57, "totalPages": 3 }
}
```

### 2.2 Error

```json
{
  "success": false,
  "message": "Human-readable summary",
  "error": {
    "code": "STABLE_MACHINE_CODE",
    "requestId": "…",
    "details": [ { "field": "email", "message": "already taken" } ]
  }
}
```

- `code` is a stable machine-readable identifier from `constants/errorCodes.ts` (ParcelPro pattern); clients switch on `code`, not on `message`.
- `details` appears only for validation failures.
- `requestId` appears when the optional `requestId` middleware is enabled (hand-written middleware; still unapproved — no package involved).

> **Note (reference inconsistency, resolved — `AP-10`):** ParcelPro's docs specify `meta` while its `sendPaginated` code emits `pagination`. DropBuddy uses the **`pagination`** key (the reference's implemented behavior); the client's `apiRequestPaginated` unwraps `pagination` from the envelope.

---

## 3. HTTP status codes

| Code | Meaning | DropBuddy examples |
| --- | --- | --- |
| `200 OK` | Success | Reads, updates, confirmations |
| `201 Created` | Resource created | New donation request, new payment record |
| `400 Bad Request` | Malformed request / validation failure | Schema violations, bad ObjectId |
| `401 Unauthorized` | Missing/invalid/expired JWT, unknown user | `authenticate` failures |
| `403 Forbidden` | Authenticated but not permitted | Wrong role; **blocked donor creating a request (BR-06)** |
| `404 Not Found` | Missing **or out-of-scope** resource | Foreign request accessed by owner-less user (non-enumerating, ParcelPro convention) |
| `409 Conflict` | State/uniqueness conflict | `REQUEST_ALREADY_TAKEN` (lost reservation), `INVALID_TRANSITION`, duplicate email |
| `422 Unprocessable` | Domain-rule violation | Business precondition fails while the document is valid |
| `502 Bad Gateway` | Upstream failure | SSLCommerz/Gemini unreachable or rejecting |
| `500 Internal` | Unexpected error | Message masked in production |

---

## 4. Standard error codes (PROPOSED initial set)

| Code | HTTP | Meaning |
| --- | --- | --- |
| `AUTH_UNAUTHORIZED` | 401 | No/invalid/expired token |
| `FORBIDDEN` | 403 | Role not allowed |
| `ACCOUNT_BLOCKED` | 403 | Blocked user attempted request creation (BR-06) |
| `NOT_FOUND` | 404 | Missing or out-of-scope resource |
| `VALIDATION_ERROR` | 400 | Boundary validation failed |
| `DUPLICATE_RESOURCE` | 409 | Unique index conflict |
| `INVALID_TRANSITION` | 409 | Illegal status transition (BR-10) |
| `REQUEST_ALREADY_TAKEN` | 409 | Reservation lost (BR-07/BR-08) |
| `OWNERSHIP_VIOLATION` | 404/403 | Non-owner access to own-only resource (surfaced as 404 by default) |
| `PAYMENT_GATEWAY_ERROR` | 502 | Gateway call failed |
| `RATE_LIMITED` | 429 | Only if rate limiting is approved — **not approved**: `express-rate-limit` is excluded by `AP-14` |
| `INTERNAL_ERROR` | 500 | Fallback |

---

## 5. Pagination, filtering and search

| Concern | Standard |
| --- | --- |
| Query params | `?page=1&limit=20` — `page ≥ 1`, `limit ≤ 100`, defaults `1/10` (ParcelPro `paginationShape`) |
| Pagination block | `pagination: { page, limit, total, totalPages }` (APPROVED — `AP-10`) |
| Sorting | Explicit allow-list (`sort=createdAt:desc` or fixed per endpoint); never raw client input |
| Search | Case-insensitive **escaped literal** match (ParcelPro `searchRegex` escapes regex metacharacters — user input is never a pattern) |
| Filters | Whitelisted fields only (e.g. `status`, `bloodGroup`, `district`) |

---

## 6. Middleware pipeline and security controls

### 6.1 Application order (`app.ts`)

1. `helmet()` — security headers, registered before CORS
2. `cors(corsOptions)` — strict `CORS_ORIGINS` allow-list from env with credentials and explicit methods/headers
3. `app.use('/api/v1/payments/webhook/stripe', express.raw({ type: 'application/json', limit: '100kb' }))` — **route-specific raw-body parser only** for the Stripe webhook, preserving exact bytes for signature verification before the general JSON parser; other routes are unaffected
4. `express.json({ limit: '100kb' })` — general JSON parser
5. `express.urlencoded({ extended: true, limit: '100kb' })` — general URL-encoded parser, preserved for SSLCommerz callbacks
6. Root `GET /` — health response in the approved success envelope
7. `app.use('/api/v1', apiV1Router)` — API router mounted at `/api/v1`
8. `notFoundHandler` — 404 envelope for unmatched paths
9. `globalErrorHandler` — centralized formatter (`docs/backend-architecture.md` §5)

`requestId`, rate limiting (`express-rate-limit` excluded by `AP-14`) and structured logging with secret redaction remain unapproved.

### 6.2 Route-level chain

```text
authenticate → authorizeRoles(...roles) → validateRequest({ params/query/body }) → controller
```

- Controllers stay thin; services hold business logic; `catchAsync` wraps async handlers (Express 5 forwards rejected promises, but the wrapper matches the reference and keeps handlers uniform).
- Validation boundary: request `params/query/body` only; parsed output on `req.validated` using **Zod (`AP-13`)** — ParcelPro approach; schemas live in each feature module (`*.validation.ts`).

---

## 7. Endpoint contracts (APPROVED — implemented except `POST /chat`)

Roles: `A` = any authenticated user (all roles), `D` = donor, `V` = volunteer, `Ad` = admin, `P` = public. No ⚠ items remain — all formerly pending (`Q-DEC-17`) decisions are resolved under `AP-24`. Confirmation/ownership access follows the approved `AP-08` rules.

### 7.1 Health

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | P | Liveness/DB status |

### 7.2 Profile (`/auth`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/auth/me` | A | Current user profile (live read) |
| `PATCH` | `/auth/me` | A | Update own profile (name, phone, bloodGroup, district, `imageUrl`) — image URL must be HTTPS on an approved ImgBB domain (`AP-16`); image files are never uploaded here |

### 7.3 Donation requests (`/requests`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/requests` | P | Available (`pending`) requests, filters + pagination |
| `GET` | `/requests/mine` | A | Own requests (as requester) |
| `GET` | `/requests/confirmed` | A | Requests the user confirmed (own history) |
| `GET` | `/requests/manage` | V, Ad | All requests, status filters (BR-04 oversight) |
| `GET` | `/requests/:id` | `P` for `pending` only; otherwise `A` | Single request. **Guests may retrieve only publicly available (`pending`) requests**; `inprogress`/`done`/`canceled` requests return `404` for guests (non-enumerating — no private details exposed). Authenticated users: owner/privileged else `404` |
| `POST` | `/requests` | D (not blocked), V → `201` | Create request (BR-04, BR-05, BR-06); **admins cannot create** — no `Ad` access, no admin creation endpoint (`AP-24`) |
| `PATCH` | `/requests/:id` | Owner D, Ad (`AP-08`) | Edit request content (BR-04/BR-05) |
| `DELETE` | `/requests/:id` | Owner D, Ad (`AP-08`) | Delete request (BR-04/BR-05) |
| `POST` | `/requests/:id/confirm` | D (incl. blocked), V, Ad — **not the requester** (`AP-08`) | **Atomic reservation** → `inprogress` (BR-07…BR-09); `409` if already taken; confirmation of one's own request is rejected (`AP-08`) |
| `PATCH` | `/requests/:id/status` | V, Ad; **owner** for own request while `pending` (`AP-08`) | Transition to `done`/`canceled` (BR-04, BR-10); owner cancel allowed only from `pending`; `409 INVALID_TRANSITION` otherwise |

### 7.4 Payments (`/payments`) — details in `docs/external-services.md` §3

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/payments/init` | A | Create `initiated` record + active gateway session → `{ gatewayUrl, tranId }` — **authentication required**; guests may view the funding page but cannot contribute (`AP-24`) |
| `GET` | `/payments/me` | A | Own payment history |
| `GET` | `/payments` | Ad | All records (admin) |
| `GET` | `/payments/verify/:tranId` | A | Re-validation / current status (gateway-aware; self-scoped) |
| `POST` | `/payments/sslcommerz/success` \| `fail` \| `cancel` \| `ipn` | Gateway (urlencoded) | Server-side validation, idempotent update, `303` redirect to client result pages |
| `POST` | `/payments/webhook/stripe` | Gateway (signed JSON) | Full URL: `POST /api/v1/payments/webhook/stripe` — Stripe Checkout webhook; exact raw body verified with `STRIPE_WEBHOOK_SECRET`, conditional/idempotent status updates |

**Active gateway selection:** `getActivePaymentGateway()` selects **Stripe** when both `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are configured, otherwise **SSLCommerz**. The chosen gateway is stored per record (`payments.gateway`), and `GET /payments/verify/:tranId` reconciles through that record's gateway. All existing SSLCommerz callbacks and verification remain intact. (`AP-15` policy is unchanged: Stripe is the temporary active provider per owner request; SSLCommerz remains the approved alternative.)

### 7.5 Admin users (`/admin/users`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/admin/users` | Ad | List/search users, filters + pagination |
| `GET` | `/admin/users/:id` | Ad | User detail |
| `PATCH` | `/admin/users/:id/role` | Ad | Promote/demote `donor\|volunteer\|admin` (BR-03) |
| `PATCH` | `/admin/users/:id/status` | Ad | `active\|blocked` (BR-06) |

No endpoint creates an admin (BR-02); bootstrap via the one-time script approved in `AP-23` (`bun run promote-admin`) — later role changes via `PATCH /admin/users/:id/role` (BR-03).

### 7.6 Chat (`/chat`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/chat` | A — **authentication required (`AP-24`)** | Gemini-backed Q&A; **unauthenticated requests rejected by the backend**; no public chatbot access; Gemini credentials server-side; body = message + short history; rate limiting not yet approved (`AP-14` excludes `express-rate-limit`). **Not yet implemented** — the client chatbot is currently a static clone |

### 7.7 Not part of this API

- **Better Auth endpoints** (`/api/auth/sign-up`, `sign-in`, `sign-out`, `token`, `jwks`, …) — served by Next.js (`docs/authentication.md` §3.2).
- ImageBB upload never passes through this API — the client uploads directly to ImgBB and sends only the returned URL (`AP-16`; `docs/external-services.md` §2).

---

## 8. Conventions summary for implementers

- Every response goes through `sendResponse` / `sendPaginated`; no ad-hoc `res.json`.
- Every protected route declares its chain explicitly; no implicit auth.
- Every self-scoped query injects the caller's id; foreign access → 404.
- Every state change is a conditional update with an explicit expected prior state.
- Never leak internal error messages or stack traces in production responses.

*End of API design document.*
