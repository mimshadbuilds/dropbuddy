# DropBuddy — External Service Integrations

| Item | Value |
| --- | --- |
| Document | ImageBB, SSLCommerz, Stripe (fallback) and Gemini integration design |
| Project | DropBuddy — blood donation platform |
| Architecture reference | [NS-Sheam/parcel-pro](https://github.com/NS-Sheam/parcel-pro) (`api/src/config/sslcommerz.ts`, payment module) |
| Status | **APPROVED — Stage 2 decisions frozen (22 December 2026)**; SSLCommerz implemented on server + client (sandbox credentials pending); ImageBB and Gemini pending |
| Companion documents | `docs/system-architecture.md`, `docs/api-design.md`, `docs/database-design.md`, `docs/open-questions.md` |

> SSLCommerz is integrated (`server/src/config/sslcommerz.ts` native fetch + `server/src/modules/payment/*` + client funding/result pages). ImageBB direct upload and the Gemini `/chat` endpoint are not integrated yet. Each section states the approved service choice and current status.

---

## 1. Summary

| Service | Purpose | Side | Key location | Status |
| --- | --- | --- | --- | --- |
| ImageBB | Profile image hosting | **Client uploads directly** | `NEXT_PUBLIC_IMAGEBB_API_KEY` (public, not a secret) | **APPROVED — `AP-16`** |
| SSLCommerz | Primary payment gateway (BDT) | Server | `server/.env` | **Primary — `AP-15`**; implemented (sandbox store credentials empty) |
| Stripe | Fallback payment gateway — **only if SSLCommerz proves infeasible** (temporary active provider when configured) | Server | `server/.env` (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) | Policy APPROVED (`AP-15`); hosted Checkout + webhook implemented, active when both credentials are set |
| Gemini API | AI chatbot | Server | `GEMINI_API_KEY` (server-only, never `NEXT_PUBLIC_`) | **APPROVED — `AP-17`** (`@google/genai` SDK) |

---

## 2. ImageBB — profile images (APPROVED — `AP-16`; ParcelPro reference)

**Approved flow (`AP-16`, following ParcelPro's `CONF-API-07`):**

1. The **Next.js frontend uploads the image directly** to `https://api.imgbb.com/1/upload` using `NEXT_PUBLIC_IMAGEBB_API_KEY`.
2. On success, **ImgBB returns an image URL**.
3. The frontend submits **only that URL** to the Express API when creating or updating a user profile (`PATCH /api/v1/auth/me`).
4. The **backend validates** that the URL uses **HTTPS** and belongs to the **approved ImgBB host** `i.ibb.co` before saving it.
5. The **backend never receives, processes or forwards image files** — no upload endpoint, no multipart parser, no storage infrastructure.

**Security considerations:**

- The frontend ImgBB API key is **publicly discoverable — never treat it as a secret** (accepted trade-off from the reference: low-value key, rate-limited by ImgBB).
- **Frontend:** validates image file type and size before uploading (UX guard — the authoritative rule is step 4 on the server).
- **Backend:** validates the returned URL (HTTPS + approved ImgBB domain) before persisting it.
- **Do not introduce unnecessary upload infrastructure or dependencies** — consistent with `AP-14` (no multipart parser); the server-side proxy alternative from the original options is **not approved**.

**No upload code exists** — the client profile avatar is a local `FileReader` preview only; the backend URL validation is implemented in `user.validation.ts`.

---

## 3. SSLCommerz — primary payments (PRIMARY per `AP-15`; flow IMPLEMENTED)

Follows ParcelPro's `config/sslcommerz.ts` + payment module, adapted to DropBuddy's funding page.

### 3.1 Server config (`server/src/config/sslcommerz.ts`)

A thin gateway client with `initSession(...)`, `validateByValId(valId)` and `queryByTranId(tranId)`; fixed timeouts (15s, ParcelPro), non-2xx or malformed responses → `AppError(502, PAYMENT_GATEWAY_ERROR)`. Credentials and callback URLs come from validated env:

```
SSLCOMMERZ_IS_SANDBOX=true|false
SSLCOMMERZ_STORE_ID / SSLCOMMERZ_STORE_PASSWORD
SSLCOMMERZ_SUCCESS_URL / FAIL_URL / CANCEL_URL / IPN_URL   # public https URLs → /api/v1/payments/sslcommerz/*
```

### 3.2 Payment lifecycle

```mermaid
stateDiagram-v2
    [*] --> initiated: POST /payments/init (creates record + gateway session)
    initiated --> pending: user redirected to GatewayPageURL
    pending --> success: server validates val_id + amount + currency (idempotent)
    pending --> failed: gateway fail/IPN
    initiated --> canceled: user cancel
    pending --> canceled: gateway cancel
    failed --> success: later authoritative gateway capture (F9)
    canceled --> success: later authoritative gateway capture (F9)
    success --> [*]
    failed --> [*]
    canceled --> [*]
```

A record that already reached `failed` or `canceled` may still be promoted to `success` if a later authoritative gateway capture fully validates it (matching `tran_id`, amount, currency and a success verdict with a non-empty `val_id`). `success` is terminal: a second IPN, a late `fail` or any other replay can never downgrade or alter an existing `success`.

1. **Init** — `POST /api/v1/payments/init` (authenticated): create `payments` doc (`initiated`, server-generated unique `tranId`, integer poisha amount), call `initSession` with **fixed allow-listed callback URLs from env** (never client-supplied), return `{ gatewayUrl, tranId }`; client redirects the browser there.
2. **Gateway callbacks** — SSLCommerz POSTs (urlencoded) to `/payments/sslcommerz/success|fail|cancel` and IPNs to `.../ipn`. The handler calls `validateByValId(val_id)` **server-to-server** (never trusts the redirect), verifies `tran_id`, amount and currency against the stored record, then performs a **conditional, idempotent** status update: any record that is not already `success` may be promoted to `success` when the validation fully matches it (including a record that already reached `failed` or `canceled` via a later authoritative capture); a second IPN or a late `fail` can never downgrade a completed payment, and `success` is terminal. `providerValidationId` stores the `val_id` to make replays no-ops.
3. **Redirect** — respond `303` to the client result pages (`/payment/success|fail|cancel` with `tranId`), **never** to a client-supplied URL.
4. **Verification on demand** — `GET /payments/verify/:tranId` re-runs validation for the payer's own record (handles "user closed the browser before redirect").
5. **Funding totals** — derived exclusively from `payments` records with `status: 'success'`; never from the browser having reached the success page.
6. **Double-charge guard** — before re-initiating for an amount, `queryByTranId` (ParcelPro pattern) to detect an in-flight session.

The existing `express.urlencoded({ extended: true })` in `app.ts` is what makes these callbacks parseable — it must be preserved (`docs/backend-architecture.md` §1).

### 3.3 Pending items

- Sandbox vs live credentials: deployment config, not code. `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` are currently empty in `server/.env`, so init returns `502 PAYMENT_GATEWAY_ERROR` ("Payment gateway is not configured") until sandbox keys are supplied.
- Client result pages are implemented at `/payment/{confirmation,pending,success,fail,cancel}?tranId=` (see `docs/frontend-architecture.md` §5.1); `fail`/`cancel` use the same visual style as the Stitch result pages.

---

## 4. Stripe — fallback gateway (policy APPROVED — `AP-15`; temporary active provider implemented)

**Approved policy (`AP-15`):** SSLCommerz is the primary provider; **Stripe is the fallback if the SSLCommerz integration proves infeasible**. Per owner request, Stripe hosted Checkout is currently the **temporary active payment provider** whenever both `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are configured; SSLCommerz config, callbacks and verification remain intact and are used otherwise (and for all existing SSLCommerz records).

**Common payment-provider interface (`AP-15`):** business logic must not couple to any specific gateway. The payment module exposes one provider interface covering the operations DropBuddy needs — conceptually:

| Operation | Purpose |
| --- | --- |
| `createPayment(...)` | Create the pending `payments` record and return the gateway redirect/session URL |
| `verify(...)` | Server-side validation of a gateway callback or an on-demand status check |
| `normalizeResult(...)` | Map gateway-specific outcomes onto the shared `payments.status` values |

`sslcommerz` (in `server/src/config/sslcommerz.ts`) and Stripe hosted Checkout coexist; services and controllers share the same payment statuses and response contracts. Gateway-specific identifiers stay separate: SSLCommerz uses `providerValidationId` (`val_id`), while Stripe uses `payments.stripeSessionId` (`cs_...`).

**Implemented Stripe flow:** `server/src/config/stripe.ts` (official `stripe` SDK, Zod-validated optional `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` in `server/src/config/env.ts`), `server/src/modules/payment/payment.service.ts` (Checkout Session creation with `mode: "payment"`, `client_reference_id: tranId`, `metadata: { userId, tranId }`, `success_url`/`cancel_url` from `WEB_URL`; BDT is a two-decimal currency in Stripe so integer poisha maps directly to `amount`), and the public webhook `POST /api/v1/payments/webhook/stripe` (exact raw body verified with the signing secret before `express.json`; handles `checkout.session.completed`, `async_payment_succeeded`, `async_payment_failed`, `expired`; ignores other events; conditional/idempotent updates that never downgrade `success`). Authenticated `GET /api/v1/payments/verify/:tranId` reconciles Stripe records server-side. Secret keys never reach the client bundle.

---

## 5. Gemini API — chatbot (APPROVED — `AP-17`; ParcelPro-style module separation, Programming Hero reference)

**Approved (`AP-17`):** the official Google GenAI SDK **`@google/genai`** — not raw `fetch`, not the older `@google/generative-ai` package. Reference implementation: the Programming Hero repository [`ProgrammingHero1/railway-express-tickets-part7-pagination`](https://github.com/ProgrammingHero1/railway-express-tickets-part7-pagination) — `api/src/modules/chat/gemini.ts`, `api/src/modules/chat/chat.service.ts`, `api/package.json`. **Railway-specific chatbot logic or features are not copied** — only the separation of responsibilities is adapted to DropBuddy:

| Layer | Responsibility | Reference file |
| --- | --- | --- |
| **Gemini integration/service** | SDK initialization (`GoogleGenAI` with the environment API key) and API communication (`ai.models.generateContent()`) | `gemini.ts` |
| **Chat feature service** | DropBuddy prompts and application logic | `chat.service.ts` |
| **Controller** | Request handling and response | chat controller |
| **Route** | Endpoint registration | chat routes |

**Design (unchanged from before):**

- `POST /api/v1/chat` → route → controller → `chat.service.ts` → Gemini service.
- Request body: `{ message, history?: [{role, text}] }` with a small bounded history (e.g. last 10 turns) and a server-side **system prompt** covering DropBuddy's purpose: blood-donation FAQ, how to register/confirm requests, funding help — app-help only; the model must not invent medical advice beyond generic donor-safety information (business rule: chatbot exists per the assignment; content scope is a prompt concern, not a new feature).
- Authentication required (**APPROVED — `AP-24`**: prevents unauthenticated cost abuse; the backend rejects unauthenticated chat requests) and a simple rate limit (`express-rate-limit` is excluded by `AP-14` — rate limiting needs separate approval).
- **`GEMINI_API_KEY` stays server-side** in the backend environment — never exposed through a `NEXT_PUBLIC_` variable. Errors from Gemini → `502` (or a friendly fallback message — implementation detail).
- **No chat history collection is stored** — stateless per request; excluded by approved scope `AP-19` unless the assignment requires it (it does not).

**Dependency:** `@google/genai` is **installed under `AP-17`** (the separate justification `AP-14` requires); the chat module and `POST /api/v1/chat` endpoint are not implemented yet — the client chatbot is currently a static clone.

---

## 6. Secrets handling (all services)

- Every key lives in `server/.env` (`client/.env.local` also holds server-side Next.js auth variables for `client/src/app/lib/auth.ts`, while only `NEXT_PUBLIC_*` values reach the browser bundle). Variable names and safe placeholders are documented in `client/.env.example` and `server/.env.example`; production values are configured in the hosting environment.
- Gateway/LLM responses logged only in sanitized form (ParcelPro redacts `authorization`, keys, phones — optional middleware; not yet approved, separate from `AP-14`).
- No secret is ever embedded in client code, docs, or error responses.

*End of external services document.*
