# DropBuddy — Authentication and Authorization

| Item | Value |
| --- | --- |
| Document | Authentication architecture (Option A), JWT/JWKS integration, RBAC and account status rules |
| Project | DropBuddy — blood donation platform |
| Architecture reference | [NS-Sheam/parcel-pro](https://github.com/NS-Sheam/parcel-pro) (`web/lib/auth.ts`, `api/src/middlewares/authenticate.ts`) |
| Status | **APPROVED (Option A) — Stage 2 decisions frozen (22 December 2026)**; implemented in Next.js (`client/src/app/lib/auth.ts`, `auth-client.ts`) and Express (`authenticate` JWKS middleware) |
| Verified against | Better Auth 1.7.x docs (`/docs/plugins/jwt`, `/docs/adapters/mongo`, `/docs/integrations/next`) and the ParcelPro implementation, 21 December 2026 |
| Companion documents | `docs/requirements.md`, `docs/backend-architecture.md`, `docs/frontend-architecture.md`, `docs/database-design.md`, `docs/open-questions.md` |

> This document records the **approved** authentication decision and the precise integration details. Registration, login and sessions are handled by Better Auth inside Next.js; Express verifies Better Auth-issued JWTs via JWKS and reads the user's role and status from MongoDB on every request. The earlier proposal to mount Better Auth directly on Express is **removed**.

---

## 1. The approved decision (APPROVED — Option A)

| # | Decision |
| --- | --- |
| 1 | Better Auth runs **inside the Next.js application** (`client/`), mounted at `/api/auth/[...all]`. |
| 2 | Next.js handles **registration, login and session management** (httpOnly session cookie). |
| 3 | Better Auth's **JWT capability** is configured (JWT plugin + `jwtClient()` on the client). |
| 4 | The client sends **`Authorization: Bearer <token>`** to the Express API. |
| 5 | Express verifies JWT **signatures via Better Auth's JWKS endpoint using `jose`**. |
| 6 | Express retrieves the **current user's role and account status from MongoDB** before authorization. |
| 7 | **Public registration always creates a donor** (BR-01). |
| 8 | **Admin accounts are created manually** (BR-02). |

Consequences: Express never sees passwords, never issues or stores sessions, and never manages auth collections. There is no Express-side Better Auth instance, no shared auth secret for API calls, and no auth routes under `/api/v1`.

---

## 2. Components

```text
client/ (Next.js)                          server/ (Express)
─────────────────                          ─────────────────
app/lib/auth.ts                            middlewares/authenticate.ts
  betterAuth({                               jose.createRemoteJWKSet(
    database: mongo adapter,                   BETTER_AUTH_JWKS_URL)
    plugins: [jwt({                          + jwtVerify(issuer, audience)
      sessionCookieCache: true                 → User.findById(payload.sub)
    })],                                       → req.user
    session.cookieCache: {                 middlewares/authorizeRoles.ts
      enabled: true, strategy: 'jwt',        deny-by-default role guard
      maxAge: 7 * 24 * 60 * 60
    },
    user.additionalFields:
      role, status, district, upazila,
      bloodGroup
  })
app/api/auth/[...all]/route.ts
  toNextJsHandler(auth)
app/lib/auth-client.ts
  createAuthClient({
    plugins: [
      inferAdditionalFields<typeof auth>(),
      jwtClient()
    ]
  })
  getAuthJwtToken() → authClient.token()
lib/api.ts
  attaches Authorization: Bearer <jwt>
```

---

## 3. Better Auth configuration in Next.js (APPROVED — implemented)

Configuration follows the ParcelPro reference (`web/lib/auth.ts`) and Better Auth 1.7.x; the option names below were verified against the installed package (see `V-1`…`V-3` in `docs/open-questions.md`).

### 3.1 Server config (`client/src/app/lib/auth.ts`)

```ts
import { betterAuth } from "better-auth";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";

const client = new MongoClient(process.env.MONGODB_URI as string);
const db = client.db("dropbuddyDB");

export const auth = betterAuth({
  emailAndPassword: {
    enabled: true,
    // Sign-up never creates a session — the user is sent to /login to sign in.
    autoSignIn: false,
  },

  user: {
    additionalFields: {
      role: {
        type: ["donor", "volunteer", "admin"],
        input: false,
        defaultValue: "donor",
      },
      // Server-controlled (BR-01): registrations are always `active`;
      // `blocked` only via the admin block/unblock endpoint.
      status: {
        type: "string",
        input: false,
        defaultValue: "active",
      },
      district: {
        type: "string",
        input: true,
        required: true,
      },
      upazila: {
        type: "string",
        input: true,
        required: true,
      },
      // Lowercase enum values (AP-18); required at sign-up.
      bloodGroup: {
        type: "string",
        input: true,
        required: true,
      },
    },
  },

  plugins: [
    jwt({ sessionCookieCache: true }),
  ],
  session: {
    cookieCache: {
      enabled: true,
      strategy: "jwt",
      maxAge: 7 * 24 * 60 * 60, // 7 days
    },
  },

  database: mongodbAdapter(db, {
    client,
    // usePlural: true → Better Auth stores users in the shared `users`
    // collection the Express backend reads (V-1).
    usePlural: true,
  }),
});
```

**Verification point V-1 — MongoDB adapter import (resolved).** The installed Better Auth 1.7.x uses the separate `@better-auth/mongo-adapter` package; `client/src/app/lib/auth.ts` imports `mongodbAdapter` from there and calls `mongodbAdapter(db, { client, usePlural: true })` against the shared `dropbuddyDB` database. Note that `bearer()` and `nextCookies()` are not used in `client/src/app/lib/auth.ts`; the client obtains a JWKS-verifiable JWT explicitly via `authClient.token()` (`getAuthJwtToken()`).

### 3.2 Next.js route handler (APPROVED pattern — implemented)

`client/src/app/api/auth/[...all]/route.ts`:

```ts
import { auth } from "@/app/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { POST, GET } = toNextJsHandler(auth);
```

### 3.3 Client (`client/src/app/lib/auth-client.ts` — implemented)

```ts
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";
import { auth } from "./auth";

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_BASE_URL as string,
  plugins: [inferAdditionalFields<typeof auth>(), jwtClient()],
});

export async function getAuthJwtToken(): Promise<string | null> {
  const { data, error } = await authClient.token();   // issues a JWKS-verifiable JWT
  return error || !data?.token ? null : data.token;
}
```

`lib/api.ts` calls `getAuthJwtToken()` and sets `Authorization: Bearer <token>` on every Express request.

---

## 4. JWT verification in Express (APPROVED mechanism — ParcelPro pattern)

`server/src/middlewares/authenticate.ts`:

1. Extract `Authorization: Bearer <token>`; missing → `401 AUTH_UNAUTHORIZED`.
2. Lazily import `jose`; cache `createRemoteJWKSet(new URL(env.BETTER_AUTH_JWKS_URL))`.
3. `jwtVerify(token, keyResolver, { issuer, audience })` where issuer/audience = `env.BETTER_AUTH_URL`.
   Signature failure / expired → `401`.
4. **Live MongoDB read:** `User.findById(payload.sub)` — a missing user → `401` (deleted account).
5. Attach `req.user = { id, name, email, image, role, status }` and call `next()`.

Notes (from ParcelPro, apply here):

- JWKS is fetched once and cached; if Next.js is not running, JWKS is unreachable and every protected endpoint fails closed with `401` — expected in dev when only the API is up.
- Default JWT lifetime with the JWT plugin is **15 minutes**; sessions (cookie) live longer. A token expiring mid-use simply requires the client to call `authClient.token()` again — `lib/api.ts` handles re-fetch per request, so no refresh-token machinery is needed.
- **No role or status is trusted from the token.** The JWT proves identity; role/status always come from step 4.

### 4.1 Status handling — deliberate deviation from the reference

ParcelPro rejects any non-`ACTIVE` session inside `authenticate` (ParcelPro's uppercase convention — DropBuddy's stored values are lowercase per `AP-18`). **DropBuddy must not:** BR-06 says blocked donors can still confirm requests. Therefore:

| Check | Where enforced |
| --- | --- |
| Valid signature + unexpired | `authenticate` |
| User exists | `authenticate` |
| Role allowed for this endpoint | `authorizeRoles` |
| **`blocked` users cannot create requests (BR-06)** | **request-creation service/route only** |
| `blocked` users CAN confirm, edit own profile, manage own requests, contribute | not blocked anywhere else |

`status: 'blocked'` therefore does **not** cause a 401/403 at the middleware level. The block is enforced at the specific business action. (If a global "suspended" behavior is ever needed for another rule, it is a new rule requiring approval — do not copy the reference's blanket rejection.)

---

## 5. Session, role and status freshness (APPROVED behavior)

| Mechanism | Guarantee |
| --- | --- |
| JWT | Identity only, ≤15 minutes |
| `authenticate` live user read | Role/status are current **on every API request** — a promotion or block takes effect on the next request |
| `session.cookieCache` enabled (`strategy: 'jwt'`, `maxAge: 7 * 24 * 60 * 60`) | Next.js caches the session in a signed JWT cookie for up to 7 days (`jwt({ sessionCookieCache: true })`) |
| `requireRole()` layouts | Read the live user from MongoDB, not a cached payload |

Admin actions (promote, block) therefore propagate immediately to Express authorization (via the live MongoDB read in `authenticate`); only the Next.js cookie-cached session UI could lag until the session is refreshed.

---

## 6. Registration and admin creation (APPROVED)

### 6.1 Public registration → always donor (BR-01)

- Only Better Auth's `sign-up` endpoint is exposed (via `app/api/auth/[...all]`).
- `role` and `status` are declared as `additionalFields` with `input: false` and server-side defaults (`donor`, `active`) — **the payload can never set them** (ParcelPro `CONF` pattern).
- `district`, `upazila`, and `bloodGroup` (lowercase enum per `AP-18`) are declared as `additionalFields` with `input: true` and `required: true`, so Better Auth requires them in the sign-up payload and stores them on the shared `users` collection.
- Any attempt to pass `role` in the sign-up body is ignored by Better Auth's schema handling.

### 6.2 Admin creation → manual (BR-02)

No public or API path creates an admin. **APPROVED bootstrap (`AP-23`, Option A — ParcelPro pattern):**

- **One-time server script:** `server/src/scripts/promote-admin.ts`, run with the command **`bun run promote-admin`** (the `promote-admin` entry is added to `server/package.json` when the script is implemented).
- It **promotes an existing registered user to `admin` using their email address**. It does **not** create accounts, does **not** expose a public admin-creation endpoint, and does **not** accept arbitrary role assignments (BR-02).
- **After bootstrap, all later promotions and demotions** go through `PATCH /admin/users/:id/role` (admin-only, BR-03) — the script is never used as routine role management.

The script is approved for **future backend implementation** and does not exist yet (`Q-DEC-16` resolved → `AP-23`). If Better Auth's CLI is ever considered instead, it requires a new decision — do not add it silently.

---

## 7. Authorization model (RBAC)

### 7.1 Server enforcement

```text
authenticate → authorizeRoles(...allowedRoles) → validateRequest → controller → service
```

- `authorizeRoles` is deny-by-default: no `req.user` → 401; role not in the allow-list → 403.
- Route-level declarations follow the ParcelPro style (`router.use(authenticate, authorizeRoles('admin'))` for admin routers) with **lowercase role values (`AP-18`)** — the style is borrowed, ParcelPro's uppercase enum convention is not.
- Ownership checks happen in services (inject `requesterId: req.user.id`; foreign access → 404).

### 7.2 Permission matrix (confirmation & ownership rules **APPROVED** — `AP-08`/`Q-DEC-01` and `AP-24`; all rows finalized — no pending items)

| Capability | Guest | donor | volunteer | admin |
| --- | --- | --- | --- | --- |
| View landing, available requests, funding page | ✅ | ✅ | ✅ | ✅ |
| Register (always donor) | ✅ | — | — | — |
| Login / session / JWT | ❌ | ✅ | ✅ | ✅ |
| Edit own profile (incl. image URL) | ❌ | ✅ | ✅ | ✅ |
| Create donation request | ❌ | ✅ **unless blocked** (BR-06) | ✅ | ❌ **cannot create** (`AP-24`) |
| Edit / delete **own** request | ❌ | ✅ | ❌ (BR-04) | ✅ (AP-08) |
| Edit / delete **others'** request | ❌ | ❌ | ❌ (BR-04) | ✅ (AP-08) |
| **Confirm** an available `pending` request — **never one's own** (AP-08) | ❌ | ✅ **even if blocked** (BR-06) | ✅ | ✅ |
| Cancel **own** request while `pending` only (AP-08) | ❌ | ✅ | ✅ | ✅ |
| Transition `inprogress → done/canceled` | ❌ | ❌ (owner cannot cancel directly — AP-08) | ✅ (BR-04) | ✅ |
| View all requests (oversight) | ❌ | ❌ | ✅ (AP-08) | ✅ |
| List / search users, promote role (BR-03), block/unblock | ❌ | ❌ | ❌ (BR-04) | ✅ |
| View all payment records | ❌ | own only | own only | ✅ |
| Contribute to funding (BR-11) | ❌ — view ✅, contribution requires login (`AP-24`) | ✅ | ✅ | ✅ |
| Chatbot | ❌ — requires login (`AP-24`) | ✅ | ✅ | ✅ |

**Approved rules for the request rows (`AP-08`, formerly `Q-DEC-01`):**

1. **Donor, volunteer and admin** may confirm an available request **created by another user**; **no user may confirm their own request**, regardless of role.
2. **Blocked donors may still confirm** other users' available requests (BR-06) — `blocked` is checked only at request creation.
3. The first successful confirmation **atomically reserves** the request (`pending → inprogress`) and **every subsequent confirmation attempt is rejected** with `409 REQUEST_ALREADY_TAKEN` (BR-07…BR-09 — the atomic conditional update is unchanged).
4. A request **owner may cancel their own request only while it is `pending`**; once `inprogress`, the owner cannot cancel directly — volunteers/admins perform the transition (BR-10).
5. **Volunteers** may view all requests and manage statuses but **cannot edit or delete** requests (BR-04).
6. **Admins have full request management**: confirmation, editing, deletion, cancellation and status changes.

**Resolved (`AP-24`, formerly `Q-DEC-17`):** **admins may NOT create** requests (oversight/management only per `AP-08`); **guests may view** the funding page but **may NOT contribute** (`payments.userId` stays non-null); the **chatbot requires login** (backend rejects unauthenticated requests; no public chatbot access).

### 7.3 Client-side guards (UX only)

`proxy.ts` (cookie presence) + `requireRole()` layouts (live role read) mirror the server matrix for navigation. **They are not security boundaries** — the Express checks in §7.1 are authoritative.

---

## 8. Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | Vercel frontend (server-only) | Better Auth signing secret |
| `BETTER_AUTH_URL` | Vercel frontend (server-only) + Express backend | Better Auth `baseURL` and JWT `iss`/`aud` — **must equal the exact deployed Vercel frontend origin on both services** |
| `BETTER_AUTH_JWKS_URL` | Express backend | Remote JWKS endpoint for `jose`; defaults to `<BETTER_AUTH_URL>/api/auth/jwks`, which **must be publicly reachable over HTTPS** |
| `NEXT_PUBLIC_BASE_URL` | Vercel frontend (public) | Browser-side Better Auth client `baseURL` (`auth-client.ts`); must equal the Vercel frontend origin |
| `NEXT_PUBLIC_API_BASE_URL` | Vercel frontend (public) | Deployed Express backend HTTPS origin (`lib/api.ts`); mandatory in production, dev default `http://localhost:8080` |
| `MONGODB_URI` | Vercel frontend (server-only) | Native `MongoClient` for Better Auth + `mongodbAdapter` (shared `users` collection) |

**Production origin alignment:** `NEXT_PUBLIC_BASE_URL`, Vercel `BETTER_AUTH_URL`, and Express `BETTER_AUTH_URL` must contain the same exact frontend origin. Express `CORS_ORIGINS` must list that origin and `BETTER_AUTH_JWKS_URL` must resolve to a public HTTPS JWKS response at `<BETTER_AUTH_URL>/api/auth/jwks`. Explicit `trustedOrigins` are configured on Better Auth from the configured origins (no wildcards). See `client/.env.example` and `server/.env.example`.

---

## 9. Explicitly removed proposal

❌ ~~Mount Better Auth directly on Express (`/api/auth` handled by the Express app).~~ — **Removed per the approved Option A.** Express has no Better Auth dependency for serving auth endpoints; it depends only on `jose` for verification. Any old plan text suggesting Express-hosted Better Auth, a shared `BETTER_AUTH_SECRET` for API verification, or session-cookie forwarding to Express is superseded by this document.

*End of authentication document.*
