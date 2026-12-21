# AGENTS.md — DropBuddy

Instructions for AI agents (and human contributors) working in this repository.

## 1. Project

DropBuddy — a blood donation platform: donors register (always as donors), browse and confirm available donation requests, manage their own requests and profiles; volunteers create requests and manage statuses; admins manage users; a funding page accepts contributions; an AI chatbot answers common questions.

Layout:

- `client/` — Next.js 16 (App Router) frontend. Standalone Bun project.
- `server/` — Express 5 + TypeScript backend. Standalone Bun project.
- `docs/` — **the project documentation source of truth.** Read the relevant document before designing or implementing anything.

There is no root workspace; `client/` and `server/` each have their own `package.json` and `bun.lock`.

## 2. References and sources of truth

1. **Assignment requirements** → business rules `BR-01…BR-11` in `docs/requirements.md` §3. Business rules always win.
2. **ParcelPro — https://github.com/NS-Sheam/parcel-pro** → primary architecture and coding reference: client/server organization, Express module structure (route/controller/service/model/validation), middleware chain, authorization, error handling, API and documentation conventions. **Adapt, do not copy** — never carry over courier-specific requirements (branches, parcels, COD, SSLCommerz store specifics beyond the shared gateway pattern). Before proposing a different approach, check whether ParcelPro already has an established pattern we can reuse. Only introduce an architectural difference or a new dependency with explicit justification.
3. **`docs/`** → project-specific decisions, statuses and contracts. If docs and code disagree, the approved docs win until they are updated through the approval flow.

## 3. Approved stack (do not change without approval)

| Layer | Choice |
| --- | --- |
| Runtime & package manager | **Bun** — required everywhere. Use `bun install`, `bun run …`. **Never** npm, yarn or pnpm; never add other lockfiles. |
| Frontend | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4 (existing scaffold) |
| Backend | Express 5 + TypeScript (existing scaffold), `NodeNext` imports with explicit `.js` extensions |
| Database | MongoDB; **Mongoose** for app code (AP-09: simple schemas, standard CRUD first, module-scoped operations, atomic updates preserved for reservations); Better Auth keeps the native driver (AP-01) |
| Auth | **Option A (APPROVED)**: Better Auth inside Next.js; Next handles registration/login/session; JWT capability configured; client sends `Authorization: Bearer <token>` to Express; Express verifies via Better Auth JWKS using `jose`; Express reads role + status from MongoDB before authorization; public registration always creates a donor; admin accounts created manually. Full spec: `docs/authentication.md`. **Never mount Better Auth on Express.** |
| Payments / image / AI | SSLCommerz (primary), Stripe (fallback), ImageBB, Gemini — details in `docs/external-services.md` |

Next.js 16 has breaking changes: the auto-generated block in `client/AGENTS.md` must be preserved, and `client/node_modules/next/dist/docs/` is the authoritative Next.js reference when writing client code.

## 4. Documentation rules

- `docs/` follows ParcelPro's documentation conventions: Markdown, header table (document/project/status/companion documents), clear structure, diagrams where useful.
- Status labels: **APPROVED** / **PROPOSED** / **PENDING APPROVAL**. Never present a proposal as decided.
- Keep documents mutually consistent; when a decision changes, update every affected document in the same change.
- Document the existing setup accurately; **never document proposed functionality as implemented**; never invent features or business requirements not in the assignment.
- `docs/open-questions.md` is the single decision log. Approved items live in §1; open items (Q-DEC-*) live in §2 with options, differences and a recommendation.

## 5. Approved business rules (summary — `docs/requirements.md` §3 is authoritative)

- Public registration **always creates a donor**; privilege fields are never accepted from the client (BR-01).
- **Admins are created manually** — no public path (BR-02); later promotions via admin API (BR-03).
- Volunteers **create requests and manage statuses**; they **cannot edit/delete requests** and **cannot manage users** (BR-04).
- Donors **manage their own requests and profiles** (BR-05).
- **Blocked donors cannot create requests but can still confirm available requests** (BR-06) — this deliberately differs from ParcelPro's blanket suspended-account rejection; do not copy that behavior.
- First successful confirmation **atomically reserves** a `pending` request → `inprogress`; it is then unavailable to others (BR-07…BR-09). Reservation is a single conditional backend update — never read-then-write.
- Lifecycle: `pending → inprogress → done` or `pending → inprogress → canceled` (BR-10).
- **All three roles** can access the funding page and contribute (BR-11).

Authorization is enforced on the server (deny-by-default `authenticate → authorizeRoles → validateRequest`); client-side guards are UX only.

## 6. Working rules

1. **Follow the existing architecture** — the scaffold's file names, module layout, import style and the patterns in `docs/`. Do not introduce alternative architectures, folder structures or dependencies without justification and approval.
2. **Small, reviewable changes.** One concern per change; keep diffs minimal and focused; never bundle unrelated refactors with feature work.
3. **Ask before implementing anything marked PENDING APPROVAL** in `docs/open-questions.md` (Q-DEC-*, and the verification points V-* must be checked, not assumed). Unresolved decisions are not implicit approvals.
4. **Respect scope.** Architecture/planning stages: inspect, document, propose — no feature implementation, no package installs/removals, no script/dependency changes, no app source edits, no deleting or restructuring existing files unless explicitly asked.
5. Preserve useful existing files and instructions: `client/AGENTS.md` (auto-generated Next.js block) and the scaffold placeholders (`AppError.ts`, `catchAsync.ts`, `sendResponse.ts`, `globalErrorHandler.ts`, `routes/index.ts`, `modules/example/*`) are intentional until replaced during implementation — see `docs/open-questions.md` Q-DEC-14 (`AP-21`).
6. When something in the code conflicts with the reference or the docs (e.g. leftover `server/index.ts`), **log/raise it** (existing Q-DEC items) instead of silently fixing or deleting it. (The former nested `client/.git` was resolved under `AP-20` — backup, then removal.)
