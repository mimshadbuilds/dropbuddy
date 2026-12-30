# DropBuddy — Database Design

| Item | Value |
| --- | --- |
| Document | MongoDB collection design, relationships and data rules |
| Project | DropBuddy — blood donation platform |
| Source of truth | Assignment requirements (business rules in `docs/requirements.md` §3) |
| Architecture reference | [NS-Sheam/parcel-pro](https://github.com/NS-Sheam/parcel-pro) (`docs/database-design.md`, `api/src/modules/*/ *.model.ts`) |
| Status | **APPROVED — Stage 2 decisions frozen (22 December 2026)**; Mongoose models implemented for `users`, `donation_requests`, `payments` (Better Auth collections managed by the native driver) |
| Companion documents | `docs/requirements.md`, `docs/authentication.md`, `docs/backend-architecture.md`, `docs/api-design.md`, `docs/open-questions.md` |

> This document turns the approved requirements into a concrete MongoDB collection design. It defines only the collections the stated business rules require — no feature collections beyond them (see §6). The models now exist in `server/src/modules/{user,donationRequest,payment}/*.model.ts`; Better Auth manages `sessions`, `accounts`, `verifications` and `jwks` alongside the shared `users` collection (`usePlural: true`).

---

## 1. Design principles

1. **One MongoDB database** shared by Better Auth (Next.js) and the Express application (APPROVED — Option A).
2. **Two access paths:** Express uses Mongoose (**APPROVED — AP-09**); Better Auth uses the native MongoDB driver through its adapter (unchanged, AP-01).
3. **ObjectId references** between application collections; Better Auth collections follow Better Auth's own identifier rules.
4. **Mongoose owns only application fields.** The `users` schema declares app-owned fields with `collection: 'users'` and strict mode; Better Auth writes its own columns (`emailVerified`, `image`, `sessions`, `accounts`, …) without Mongoose validation interfering (see §3.1).
5. **Server-side money as integer minor units** (`amount: number` in poisha, `1 BDT = 100 poisha`) — ParcelPro's integer convention applied to BDT. Never floats (PROPOSED).
6. **Timestamps in UTC** (`createdAt`, `updatedAt` via Mongoose `timestamps: true`).
7. **Status transitions enforced by conditional updates**, not by schema (see `docs/backend-architecture.md` §6.2).
8. **Keep the model small** — a collection exists only because a business rule requires it.
9. **Beginner-friendly Mongoose (AP-09).** Simple schemas and models; prefer standard CRUD methods (`find`, `findById`, `create`, `findByIdAndUpdate`, …) before advanced patterns; organize every query inside the module that owns the collection; explain unfamiliar Mongoose concepts when implementing them; avoid plugins and unnecessary abstractions. Atomic conditional updates (principle 7) are the deliberate exception — they are required by business rules.

---

## 2. Collection set (scope APPROVED — `AP-19`)

| Collection | Owner | Required by |
| --- | --- | --- |
| `users` | Shared (Better Auth + app) | Auth (Option A) + BR-01…BR-06 |
| `sessions` | Better Auth | Session management (Option A) |
| `accounts` | Better Auth | Credential storage (Option A) |
| `verifications` | Better Auth | Auth verification flows (Option A) |
| `jwks` | Better Auth (if the JWT plugin persists keys) | JWT plugin — verify persistence mode at implementation |
| `donation_requests` | Application | BR-04…BR-10 |
| `payments` | Application | Funding page, BR-11 |

**No other collections are implied by the requirements — APPROVED scope (`AP-19`).** This list is exhaustive: blogs, notifications, chats-as-history, audit logs, donor-search maps, etc. are out of scope (`docs/requirements.md` §4.5); adding any requires a **written change request and explicit approval before implementation**.

---

## 3. Collections

### 3.1 `users` (shared)

Application-owned fields (Mongoose schema, `collection: 'users'`, `timestamps: true` — ParcelPro `user.model.ts` pattern):

| Field | Type | Rules |
| --- | --- | --- |
| `_id` | ObjectId | Better Auth's `user.id` maps to this document |
| `name` | string | required, 2–100 chars |
| `email` | string | required, unique index, lowercase |
| `phone` | string \| null | optional |
| `role` | string | enum `donor \| volunteer \| admin`, default `donor` (BR-01) |
| `status` | string | enum `active \| blocked`, default `active` |
| `bloodGroup` | string \| null | profile data — enum values from the assignment (`AP-18` covers casing: lowercase) |
| `district` | string \| null | profile/location data |
| `donationCount` | number | default 0, updated by app logic when a request reaches `done` (PROPOSED) |
| `lastDonationAt` | Date \| null | PROPOSED profile field |
| `blockedAt` | Date \| null | set when an admin blocks (BR-06 audit) |
| `blockedReason` | string \| null | optional admin note |
| `createdAt` / `updatedAt` | Date | Mongoose `timestamps` |

Better Auth-owned fields present on the same documents (written by the adapter, **not** declared app-owned): `emailVerified`, `image`, and any additional columns the adapter creates. ParcelPro declares `emailVerified`/`image` explicitly for app reads — do the same **only after** confirming the adapter's actual field set against the installed Better Auth version (verification point V-1 in `docs/authentication.md`).

**Indexes:** `{ email: 1 }` unique · `{ role: 1, status: 1 }` (admin user lists) · `{ bloodGroup: 1, district: 1 }` (donor search — only if such search is required).

> ✓ **Casing — APPROVED (`AP-18`):** stored field *values* are **lowercase** (`donor`, `active`, `pending`…) exactly as listed here, matching the assignment's wording (`AP-04`). ParcelPro's `SCREAMING_SNAKE_CASE` convention is **not** copied where it conflicts with this decision.

### 3.2 Better Auth collections (`sessions`, `accounts`, `verifications`, `jwks`)

Managed entirely by Better Auth's MongoDB adapter. Application code **reads/writes none of them** (Express reads only `users`). Their internal shape is Better Auth's concern and is not redefined here. Confirm plural/singular naming (`usePlural: true` in the reference) against the adapter in use (V-1).

### 3.3 `donation_requests`

| Field | Type | Rules |
| --- | --- | --- |
| `requesterId` | ObjectId → `users` | required, indexed — donor or volunteer creator |
| `recipientName` | string | required |
| `recipientPhone` | string | required |
| `bloodGroup` | string | required, enum as per `AP-18` (lowercase values) |
| `hospital` | string | required |
| `address` | string | required |
| `donationDate` | Date | required (requested date) |
| `message` | string \| null | optional note |
| `status` | string | enum `pending \| inprogress \| done \| canceled`, default `pending` (BR-10 — **verbatim from the assignment**) |
| `confirmedById` | ObjectId → `users` \| null | set atomically on first confirmation (BR-07) |
| `confirmedAt` | Date \| null | set atomically on confirmation |
| `createdAt` / `updatedAt` | Date | Mongoose `timestamps` |

**Indexes:** `{ status: 1, createdAt: -1 }` (public available-requests list) · `{ requesterId: 1, createdAt: -1 }` (own requests) · `{ confirmedById: 1 }` (confirmation history) · `{ bloodGroup: 1, status: 1 }` (filtering).

**Rules:**
- Availability for confirmation = `status: 'pending'` (BR-07/BR-08).
- Reservation is a single conditional `findOneAndUpdate` (BR-09 — `docs/backend-architecture.md` §6.2); `confirmedById`/`confirmedAt` are written in the same operation.
- Edit/delete: **donor-owners and admins** only (BR-05, `AP-08`) with foreign access returning 404; volunteers never edit/delete (BR-04) — enforced in routes/services, not by schema.
- Cancellation: the owner may cancel their **own** request **only while `pending`**; from `inprogress` only volunteers/admins transition it (`AP-08`).

### 3.4 `payments`

| Field | Type | Rules |
| --- | --- | --- |
| `userId` | ObjectId → `users` | required, **non-null**, indexed — contributor (BR-11); every payment record stays associated with an authenticated user — guest contributions are **not allowed** (`AP-24`) |
| `amount` | number | **integer poisha** (PROPOSED), > 0 |
| `currency` | string | `'BDT'` |
| `tranId` | string | required, **unique index** — server-generated gateway transaction id |
| `gateway` | string | `'sslcommerz'` (primary) \| `'stripe'` (fallback only if SSLCommerz proves infeasible — `AP-15`) |
| `status` | string | `initiated \| pending \| success \| failed \| canceled` (PROPOSED naming) |
| `providerValidationId` | string \| null | SSLCommerz `val_id` / Stripe event id (idempotency) |
| `rawCallback` | object \| null | sanitized gateway response snapshot for audit |
| `createdAt` / `updatedAt` | Date | Mongoose `timestamps` |

**Indexes:**
- `{ tranId: 1 }` unique — server-generated gateway transaction id
- `{ userId: 1, createdAt: -1 }` — own history
- `{ status: 1, createdAt: -1 }` — funding totals, admin lists
- `{ userId: 1 }` unique, partial filter `{ status: "initiated" }` (name: `user_one_initiated`) — at most one `initiated` record per user
- `{ userId: 1 }` unique, partial filter `{ status: "pending" }` (name: `user_one_pending`) — at most one `pending` record per user

The two partial unique indexes are an approved deviation from the base index list (the first three entries above): together with the service logic (reconcile-before-create, post-insert audit, conditional flip in `payment.service.ts`), they enforce the one-unresolved-payment-per-user invariant for `initiated` and `pending` records.

**Rules:** funding totals derive **only** from `status: 'success'` records; status updates from gateway callbacks are conditional and idempotent (a late `fail` can never downgrade a `success`); a later authoritative gateway capture may promote a record that already reached `failed` or `canceled` to `success` — see `docs/external-services.md` §3. No hard deletes.

---

## 4. Entity relationships

```mermaid
erDiagram
    users ||--o{ donation_requests : "requesterId"
    users ||--o{ donation_requests : "confirmedById"
    users ||--o{ payments : "userId"
    users ||--o{ sessions : "belongs to (Better Auth)"
    users ||--o{ accounts : "belongs to (Better Auth)"
    users ||--o{ verifications : "belongs to (Better Auth)"
```

- Referential integrity is **application-enforced** (MongoDB has no FKs): services resolve referenced documents and 404/409 as appropriate.
- Deleting a user is not an assignment requirement; if implemented later it must be an approved design decision (do not cascade silently).

---

## 5. Data rules tied to business rules

| Rule | Data enforcement |
| --- | --- |
| BR-01 registration → donor | `role` default `donor`, `input: false` in Better Auth; Mongoose default `donor` |
| BR-02 admin manual | No write path sets `role: 'admin'` except the bootstrap script (`AP-23` — approved, not yet created) and `PATCH /admin/users/:id/role` |
| BR-06 blocked ≠ confirmed | `status: 'blocked'` checked **only** in the request-creation service; confirmation queries filter on `status: 'pending'`, never on user status |
| BR-07/08/09 reservation | Atomic conditional update on `donation_requests` (§3.3) |
| BR-10 lifecycle | Enum + conditional updates; terminal states have no outgoing transitions |
| BR-11 funding | `payments` scoped per user; totals from `success` only |

---

## 6. Explicitly excluded (do not create without approval)

- Collections for blogs/CMS, notifications, chat message history (the chatbot is stateless per request unless the assignment says otherwise), volunteer applications, appointments, audit logs, refresh tokens (JWT plugin does not need them), and any analytics/rollup collections. **Excluded by approved scope `AP-19`** — none may be added without a written change request and explicit approval. The assignment's undefined admin *"content management"* is an unresolved requirement ambiguity (`AP-19`) — it implies no CMS and no content collections.

*End of database design document.*
