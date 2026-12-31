# DropBuddy — System Architecture

| Item | Value |
| --- | --- |
| Document | System architecture, technology stack, client/server split, environments |
| Project | DropBuddy — blood donation platform |
| Architecture reference | [NS-Sheam/parcel-pro](https://github.com/NS-Sheam/parcel-pro) |
| Status | **APPROVED — Stage 2 decisions frozen (22 December 2026)**; core stack, client/server split and Better Auth Option A implemented; `POST /chat`, ImageBB upload and several UI API wirings pending |
| Companion documents | `docs/requirements.md`, `docs/backend-architecture.md`, `docs/frontend-architecture.md`, `docs/authentication.md`, `docs/database-design.md`, `docs/api-design.md`, `docs/external-services.md`, `docs/open-questions.md` |

> This document defines the overall shape of the system: the approved stack, how the two applications divide responsibility, how a request flows through them, environment configuration, and development/deployment considerations. The core architecture is implemented; see `docs/frontend-architecture.md` §5.1 for current client state, `docs/backend-architecture.md` §1–§3 for the server, and `docs/requirements.md` §5 for the historical Stage 2 baseline.

---

## 1. Approved technology stack (APPROVED)

| Layer | Choice | Notes |
| --- | --- | --- |
| Frontend framework | **Next.js App Router** (installed: `16.5.3`) | React `19.3.1`, TypeScript |
| Styling | **Tailwind CSS v4** (installed: `4.3.3`) | Turbopack loader already configured in `next.config.ts` |
| UI kit | **shadcn/ui** | **APPROVED — `AP-22`** (installed during frontend implementation; added selectively, never in bulk); client-side, not covered by `AP-14` |
| Icons | **Lucide React** | **APPROVED — `AP-22`** (installed during frontend implementation); client-side |
| Toasts | **sonner** | **APPROVED — `AP-22`, MANDATORY** — form submissions (success/failure) and any user notification; installed during frontend implementation |
| Motion | **framer-motion** | **APPROVED — `AP-22`** (added 26 December 2026) — homepage section entrance/scroll animations; client-side, not covered by `AP-14` |
| Charts | **chart.js** | **APPROVED — `AP-22`** (added 27 December 2026) — dashboard doughnut/bar charts; client-side, not covered by `AP-14` |
| Backend | **Express 5 + TypeScript** (installed: `5.3.0`) | Approved dependencies per `AP-14` **installed**: `mongoose`, `zod`, `helmet`, `jose`, `mongodb`; `@google/genai` **installed** per `AP-17` (chat endpoint pending); existing `express`/`cors`/`dotenv` and dev tooling retained |
| Runtime & package manager | **Bun** (declared `bun@1.5.0`) | **All install/run commands use Bun. npm, yarn and pnpm are forbidden.** |
| Database | **MongoDB** | Mongoose ODM on the Express side (**APPROVED — AP-09**); Better Auth keeps the native driver (AP-01) |
| Authentication | **Better Auth** (inside Next.js) + **JWT verification on Express via `jose`/JWKS** | **APPROVED — Option A**, see `docs/authentication.md` |
| Image hosting | **ImageBB** | Client uploads directly; backend validates the URL only — **APPROVED — `AP-16`** |
| Payments | **SSLCommerz** primary; **Stripe** fallback only if SSLCommerz proves infeasible; common payment-provider interface | **APPROVED — `AP-15`**; flow in `docs/external-services.md` |
| AI | **Gemini API** via official **`@google/genai`** SDK; key server-side only (never `NEXT_PUBLIC_`) | **APPROVED — `AP-17`** (Programming Hero reference); flow in `docs/external-services.md` §5 |

**Reference alignment:** folder structure, module layout, middleware chain, response envelopes, error codes, validation and payment patterns follow ParcelPro where they fit DropBuddy. Courier-specific requirements, collections and rules are **not** carried over.

---

## 2. High-level architecture

```mermaid
flowchart LR
    subgraph Browser
        U[User]
    end

    subgraph Client["client/ — Next.js 16 (Bun)"]
        P[Pages: public / auth / dashboards]
        PX[proxy.ts — optimistic route guard]
        AC[authClient — Better Auth React client]
        API[lib/api.ts — fetch wrapper + Bearer JWT]
        BA[app/api/auth/[...all] — Better Auth handler]
    end

    subgraph Server["server/ — Express 5 (Bun)"]
        MW[authenticate → authorizeRoles → validateRequest]
        MOD[modules: auth · user · donation-request · payment · chat]
        SVC[services: sslcommerz · gemini]
    end

    subgraph Data
        M[(MongoDB<br/>users · sessions · accounts · verifications · jwks<br/>donation_requests · payments)]
    end

    subgraph External
        IB[ImageBB]
        SC[SSLCommerz / Stripe]
        G[Gemini API]
    end

    U --> P
    P --> PX
    AC -->|sign-in / session cookies| BA
    P -->|session cookie| BA
    API -->|Authorization: Bearer JWT| MW
    MW --> MOD
    MOD --> M
    BA --> M
    MOD --> SVC
    SVC --> SC
    SVC --> G
    U -->|direct upload| IB
```

**Key properties:**

1. **One identity owner.** Better Auth runs only inside Next.js. Express never hashes passwords or manages sessions; it verifies JWTs and reads the live user document (`docs/authentication.md`).
2. **One database.** Better Auth collections and application collections live in the same MongoDB database; Express uses Mongoose, Better Auth uses the native MongoDB driver (**APPROVED — AP-09**; Mongoose usage follows the beginner-friendly guidelines in AP-09).
3. **Server is the authority.** Every business rule (BR-01…BR-11) is enforced in Express. Client-side guards are convenience only.
4. **Fixed collection set (`AP-19`).** Only `users`, the Better Auth collections, `donation_requests` and `payments` exist — no speculative collections (blogs, notifications, chat history, audit logs…); additions require a written change request and explicit approval.

---

## 3. Client / server responsibilities

| Concern | Owner |
| --- | --- |
| Rendering, routing, layouts, forms, UI state | Client |
| Registration, login, logout, session cookies, issuing JWTs | Client (Better Auth in Next.js) |
| `proxy.ts` optimistic redirects; `requireRole()` layout guards | Client (UX only — never the security boundary) |
| **JWT verification, role/status checks, all business rules** | **Server (authoritative)** |
| MongoDB persistence and validation | Server |
| Secret keys (Better Auth secret, SSLCommerz, Stripe, Gemini) | Server. The **ImageBB key is public** (`NEXT_PUBLIC_…`) — never treat it as a secret (`AP-16`). **`GEMINI_API_KEY` is server-side only — never a `NEXT_PUBLIC_` variable (`AP-17`)** |
| Payment gateway calls and server-side payment verification | Server |
| Token storage and `Authorization: Bearer` attachment | Client (`lib/api.ts`) |

---

## 4. Request lifecycle (authenticated API call)

```mermaid
sequenceDiagram
    participant C as Client (lib/api.ts)
    participant N as Next.js (Better Auth)
    participant E as Express API
    participant M as MongoDB

    C->>N: authClient.token() → 15-minute JWT
    C->>E: GET/POST /api/v1/... Authorization: Bearer <jwt>
    E->>E: jose: createRemoteJWKSet(BETTER_AUTH_JWKS_URL) + jwtVerify(iss/aud)
    E->>M: User.findById(payload.sub) — live read
    E->>E: attach req.user (id, role, status) → authorizeRoles(...) → validateRequest
    E->>M: service logic (atomic updates where required)
    E-->>C: { success, message, data, pagination? } or error envelope
```

Details and configuration: `docs/authentication.md`.

---

## 5. Environment configuration

### 5.1 Organization

| Where | Contents | Rule |
| --- | --- | --- |
| `server/.env` | Server secrets and config | Never committed; `server/.env.example` not added yet |
| `client/.env.local` | Next.js server-side auth vars + `NEXT_PUBLIC_*` values | Only `NEXT_PUBLIC_*` values reach the browser bundle; server-side vars (`BETTER_AUTH_SECRET`, `MONGODB_URI`) stay in Next.js server code |
| `docs/open-questions.md` | Tracks which variables are still undecided | |

### 5.2 Server variables (IMPLEMENTED in `src/config/env.ts` — fail-fast validation)

| Variable | Purpose |
| --- | --- |
| `PORT`, `NODE_ENV` | Scaffold defaults (`PORT` default `5000`; `8080` in current `server/.env`) |
| `DATABASE_URL` | MongoDB Atlas connection string (required) |
| `CORS_ORIGINS` | Comma-separated allow-list (default `http://localhost:3000` in dev) |
| `BETTER_AUTH_URL` | Next.js origin; JWT issuer/audience (dev default `http://localhost:3000`) |
| `BETTER_AUTH_JWKS_URL` | `<BETTER_AUTH_URL>/api/auth/jwks` (derived by default) |
| `WEB_URL` | Frontend origin for payment result redirects (defaults to `BETTER_AUTH_URL`) |
| `SSLCOMMERZ_IS_SANDBOX`, `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SUCCESS_URL`, `SSLCOMMERZ_FAIL_URL`, `SSLCOMMERZ_CANCEL_URL`, `SSLCOMMERZ_IPN_URL` | Payment gateway (see `docs/external-services.md`); optional at startup, store ID/password currently empty |
| `GEMINI_API_KEY` | Chatbot (server-side only — **never `NEXT_PUBLIC_`**, `AP-17`); not configured yet |

`STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` configure the implemented Stripe hosted Checkout (temporary active provider when both are set; optional at startup, SSLCommerz otherwise — `AP-15` policy unchanged). `src/config/env.ts` uses the fail-fast ParcelPro style (parse, collect issues, `process.exit(1)` on invalid configuration).

### 5.3 Client variables (IMPLEMENTED — see `client/.env.example`)

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_BASE_URL` | Better Auth client base URL (`client/src/app/lib/auth-client.ts`); must equal the deployed Vercel frontend origin |
| `NEXT_PUBLIC_API_BASE_URL` | Express backend HTTPS origin for `client/src/lib/api.ts`; **mandatory in production** (dev defaults to `http://localhost:8080`) |
| `NEXT_PUBLIC_IMAGEBB_API_KEY` | Public ImgBB key for direct browser avatar upload — **not a secret** (`AP-16`) |
| `MONGODB_URI`, `BETTER_AUTH_SECRET` | Next.js server-side auth config (`client/src/app/lib/auth.ts`) — never sent to the browser |
| `BETTER_AUTH_URL` | Next.js server-side Better Auth `baseURL`; must match the exact Vercel origin and the Express `BETTER_AUTH_URL` (JWT `iss`/`aud`) |

---

## 6. Development workflow (APPROVED — active)

```bash
# one-time
bun install                 # in client/ and in server/ — Bun only

# development (two terminals)
bun run dev                 # client/ → next dev → http://localhost:3000
bun run dev                 # server/ → nodemon + tsx → http://localhost:5000 by default (8080 in current server/.env)  (AP-12)

# quality
bun run typecheck           # server/ → tsc --noEmit  (script name per existing package.json)
bun run lint                # client/ → eslint
```

- **Package manager/runtime:** Bun everywhere. No `npm`, `yarn` or `pnpm` commands, and no lockfiles other than `bun.lock`.
- **Server scripts (APPROVED — `AP-12`):** the existing scripts are kept **unchanged** — `dev` = nodemon + tsx, `build` = tsc, `start` = Node on compiled JavaScript, `typecheck` = `tsc --noEmit` — all executed via `bun run`. Bun as the package manager itself is **APPROVED** (AP-02); working tooling is not replaced unnecessarily (the Bun-native runner alternative was declined).
- **Next.js 16 caution:** this Next version has breaking changes (`middleware.ts` → `proxy.ts`, typed route props, `cacheComponents`). The local docs in `client/node_modules/next/dist/docs/` are the source of truth when writing client code — see `client/AGENTS.md`.

---

## 7. Deployment considerations (PROPOSED)

| Topic | Approach |
| --- | --- |
| Client hosting | Any Next.js-compatible host (e.g. Vercel). Build: `bun run build`. |
| Server hosting | Any Node/Bun host (Render, Railway, VPS). Build: `bun run build`; start: `bun run start` → Node on compiled JS (`AP-12`). |
| Database | MongoDB Atlas (or self-hosted). Replica set recommended (enables MongoDB transactions; the atomic reservation design does not require them — see `docs/backend-architecture.md` §6.2). |
| CORS | Production `CORS_ORIGINS` must list the deployed client origin exactly. |
| Better Auth | `BETTER_AUTH_URL` must equal the deployed client origin — it is the JWT `iss`/`aud`; the JWKS endpoint `<BETTER_AUTH_URL>/api/auth/jwks` must be publicly reachable. |
| Payment callbacks | SSLCommerz success/fail/cancel/IPN URLs must be public HTTPS URLs registered with the store; sandbox vs live pending in `docs/external-services.md`. |
| Secrets | All keys in host environment variables; never in the repo. |
| HTTPS | Required in production for both apps and for secure cookies. |

---

## 8. Relationship to the reference repository

| Aspect | ParcelPro | DropBuddy |
| --- | --- | --- |
| Monorepo layout | `web/` + `api/` + `docs/` | `client/` + `server/` + `docs/` (existing layout preserved) |
| Docs | `docs/*.md` with header tables and status labels | Same convention, DropBuddy content |
| Backend | Express 5 modules + middleware chain | Same conventions, DropBuddy modules |
| Frontend | Next App Router, role-folder dashboards, `proxy.ts` | Same conventions, DropBuddy roles |
| Auth | Better Auth in Next + JWKS JWT to Express | **Same (approved Option A)** |
| Domain | Courier (parcels, branches, COD) | Blood donation (requests, funding) — **no courier content carried over** |

*End of system architecture document.*
