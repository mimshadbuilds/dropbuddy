import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import type Stripe from "stripe";
import { Payment, type PaymentDocument, type PaymentStatus } from "./payment.model.js";
import { sslcommerzProvider } from "../../config/sslcommerz.js";
import { getStripeClient } from "../../config/stripe.js";
import env from "../../config/env.js";
import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../constants/errorCodes.js";

// ---------------------------------------------------------------------------
// Common payment-provider interface (AP-15 — docs/backend-architecture.md
// §6.4). The shapes below are gateway-neutral on purpose: no gateway-specific
// field names cross into the shared business logic. SSLCommerz is implemented
// in config/sslcommerz.ts (unchanged); Stripe hosted Checkout is implemented
// alongside it in this module using its own `stripeSessionId` record field.
// ---------------------------------------------------------------------------

export interface InitSessionInput {
    tranId: string;
    /** Authenticated user's MongoDB id — used for Stripe session metadata. */
    userId: string;
    amountPoisha: number;
    currency: "BDT";
    /** Prefill data of the authenticated contributor — never trusted identity. */
    customerName: string;
    customerEmail: string;
    customerPhone: string | null;
}

export interface GatewaySession {
    gatewayUrl: string;
    /** Set only when the provider returns a session id (Stripe `cs_...`). */
    providerSessionId?: string;
}

export interface GatewayValidation {
    /** Gateway verdict — "VALID"/"VALIDATED" means captured; anything else does not. */
    status: string;
    tranId: string;
    valId: string;
    /** Settlement amount as reported by the gateway, in BDT (major unit). */
    amountBDT: number;
    currency: string;
    bankTranId?: string;
}

export interface GatewayTransactionQuery {
    found: boolean;
    status?: string;
    tranId?: string;
    valId?: string;
    amountBDT?: number;
    currency?: string;
}

export interface PaymentProvider {
    initSession(input: InitSessionInput): Promise<GatewaySession>;
    validateByValId(valId: string): Promise<GatewayValidation>;
    queryByTranId(tranId: string): Promise<GatewayTransactionQuery>;
}

// ---------------------------------------------------------------------------
// Shared constants and helpers
// ---------------------------------------------------------------------------

/** The only statuses a gateway callback may move a record out of. */
const NON_TERMINAL: PaymentStatus[] = ["initiated", "pending"];
const TERMINAL: PaymentStatus[] = ["success", "failed", "canceled"];

/** Verdicts the SSLCommerz validation API reports for a captured payment. */
const SUCCESS_VERDICTS = ["VALID", "VALIDATED"];

/**
 * Documented gateway statuses (official developer doc v4, IPN status table:
 * VALID / FAILED / CANCELLED / EXPIRED / UNATTEMPTED, plus PENDING and
 * VALIDATED from the validation API). Classification is shared by every flow
 * so status interpretation stays consistent (review finding F11):
 * - "dead"    → the gateway session can never capture again;
 * - "payable" → the session may still capture — must NOT be canceled;
 * - "unknown" → anything else (empty, malformed, future statuses) → never
 *               causes success/failure/cancellation; always a safe no-op.
 */
const DEAD_STATUSES = ["FAILED", "CANCELLED", "EXPIRED"];
const PAYABLE_STATUSES = ["PENDING", "UNATTEMPTED"];

type GatewayStatusClass = "success" | "dead" | "payable" | "unknown";

const classifyGatewayStatus = (status: string | undefined): GatewayStatusClass => {
    if (status !== undefined && SUCCESS_VERDICTS.includes(status)) {
        return "success";
    }
    if (status !== undefined && DEAD_STATUSES.includes(status)) {
        return "dead";
    }
    if (status !== undefined && PAYABLE_STATUSES.includes(status)) {
        return "payable";
    }
    return "unknown";
};

/** Terminal status a dead gateway status maps onto for our record. */
const terminalStatusFor = (gatewayStatus: string): "failed" | "canceled" =>
    gatewayStatus === "FAILED" ? "failed" : "canceled";

const isTerminal = (status: PaymentStatus): boolean => TERMINAL.includes(status);

const isGatewayError = (error: unknown): boolean =>
    error instanceof AppError && error.code === ERROR_CODES.PAYMENT_GATEWAY_ERROR;

const stripeGatewayUnavailable = (): AppError =>
    new AppError(502, "Payment gateway is unavailable", ERROR_CODES.PAYMENT_GATEWAY_ERROR);

/**
 * Stripe is the temporary active provider when its credentials are configured;
 * SSLCommerz remains intact and is used when Stripe is not configured (and for
 * all existing SSLCommerz records/callbacks).
 */
export const getActivePaymentGateway = (): "stripe" | "sslcommerz" =>
    env.STRIPE.secretKey && env.STRIPE.webhookSecret ? "stripe" : "sslcommerz";

const isApprovedStripeCheckoutUrl = (value: string): boolean => {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && url.hostname === "checkout.stripe.com";
    } catch {
        return false;
    }
};

/**
 * Stripe hosted Checkout session creation. BDT is a TWO-decimal currency in
 * Stripe (verified against docs.stripe.com/currencies: absent from the
 * zero-decimal list), so our stored integer poisha equals Stripe's `amount`
 * directly — 2500 poisha = 25.00 BDT → `amount: 2500`.
 */
const stripeGateway = {
    initSession: async (input: InitSessionInput): Promise<GatewaySession> => {
        const stripe = getStripeClient();
        let session: Stripe.Checkout.Session;
        try {
            session = await stripe.checkout.sessions.create({
                mode: "payment",
                customer_email: input.customerEmail,
                client_reference_id: input.tranId,
                line_items: [
                    {
                        price_data: {
                            currency: "bdt",
                            unit_amount: input.amountPoisha,
                            product_data: { name: "DropBuddy funding contribution" },
                        },
                        quantity: 1,
                    },
                ],
                metadata: { userId: input.userId, tranId: input.tranId },
                payment_intent_data: { metadata: { userId: input.userId, tranId: input.tranId } },
                success_url: `${env.WEB_URL}/payment/success?tranId=${encodeURIComponent(input.tranId)}`,
                cancel_url: `${env.WEB_URL}/payment/cancel?tranId=${encodeURIComponent(input.tranId)}`,
            });
        } catch {
            throw stripeGatewayUnavailable();
        }

        if (
            typeof session.id !== "string" ||
            !session.id.startsWith("cs_") ||
            typeof session.url !== "string" ||
            !isApprovedStripeCheckoutUrl(session.url)
        ) {
            throw stripeGatewayUnavailable();
        }
        return { gatewayUrl: session.url, providerSessionId: session.id };
    },
};

/** Audit snapshot of a validation response — allow-listed fields only. */
const snapshotValidation = (validation: GatewayValidation): Record<string, unknown> => ({
    status: validation.status,
    tran_id: validation.tranId,
    val_id: validation.valId,
    amount: validation.amountBDT,
    currency: validation.currency,
    ...(validation.bankTranId ? { bank_tran_id: validation.bankTranId } : {}),
});

/** Audit snapshot of a transaction query — allow-listed fields only. */
const snapshotQuery = (query: GatewayTransactionQuery): Record<string, unknown> => ({
    status: query.status ?? null,
    tran_id: query.tranId ?? null,
    val_id: query.valId ?? null,
    amount: query.amountBDT ?? null,
    currency: query.currency ?? null,
});

export interface PaymentSummary {
    id: string;
    userId: string;
    tranId: string;
    amount: number;
    currency: string;
    gateway: string;
    status: PaymentStatus;
    createdAt: Date;
    updatedAt: Date;
}

const toPaymentSummary = (payment: {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    tranId: string;
    amount: number;
    currency: string;
    gateway: string;
    status: PaymentStatus;
    createdAt: Date;
    updatedAt: Date;
}): PaymentSummary => ({
    id: payment._id.toString(),
    userId: payment.userId.toString(),
    tranId: payment.tranId,
    amount: payment.amount,
    currency: payment.currency,
    gateway: payment.gateway,
    status: payment.status,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
});

// ---------------------------------------------------------------------------
// Core state transitions — every write is conditional and idempotent
// (docs/external-services.md §3.2): terminal states are never downgraded
// and a replayed callback is a no-op.
// ---------------------------------------------------------------------------

type SettleOutcome = "settled" | "no_change" | "rejected";

/**
 * → `success` only after the gateway validation matches this record on
 * reference, amount, currency AND carries a non-empty provider validation id
 * (F7). The conditional update accepts any NON-success status: a genuine,
 * fully re-verified capture may promote a previously recorded `failed` or
 * `canceled` state (F9 — prevents a lost capture when a late success arrives
 * after an early cancel/fail). `success` itself is never matched, so a
 * replayed callback is always a no-op, and no code path can ever downgrade
 * `success` (markTerminal stays restricted to non-terminal statuses).
 */
const settleSuccess = async (record: PaymentDocument, validation: GatewayValidation): Promise<SettleOutcome> => {
    // Verdict must be a capture confirmation.
    if (!SUCCESS_VERDICTS.includes(validation.status)) {
        return "rejected";
    }
    // F7: never persist a success without a provider validation id.
    if (!validation.valId) {
        return "rejected";
    }
    // The validation must reference THIS record's transaction.
    if (!validation.tranId || validation.tranId !== record.tranId) {
        return "rejected";
    }
    // Amount: gateway reports BDT (major unit) — record stores integer poisha.
    if (!Number.isFinite(validation.amountBDT) || validation.amountBDT <= 0) {
        return "rejected";
    }
    if (Math.round(validation.amountBDT * 100) !== record.amount) {
        return "rejected";
    }
    // Currency: both sides must be BDT (the only approved settlement currency).
    if (validation.currency !== "BDT" || record.currency !== "BDT") {
        return "rejected";
    }

    const result = await Payment.updateOne(
        { _id: record._id, status: { $ne: "success" } },
        {
            $set: {
                status: "success",
                providerValidationId: validation.valId,
                rawCallback: snapshotValidation(validation),
            },
        }
    );
    return result.matchedCount === 1 ? "settled" : "no_change";
};

/**
 * Conditional `initiated|pending → failed|canceled` — never from `success`
 * and never from another terminal state (a late fail/cancel can never
 * downgrade an already recorded outcome, F9's dual requirement).
 * Returns whether this call performed the transition (idempotent replays
 * report false so callers can answer `already`).
 */
const markTerminal = async (
    record: PaymentDocument,
    status: "failed" | "canceled",
    snapshot: Record<string, unknown>
): Promise<boolean> => {
    const result = await Payment.updateOne(
        { _id: record._id, status: { $in: NON_TERMINAL } },
        { $set: { status, rawCallback: snapshot } }
    );
    return result.matchedCount === 1;
};

/**
 * Evidence-based cancellation that can never act on a stale observation.
 * `observedStatus` is the record state the gateway evidence (absence /
 * UNATTEMPTED) was evaluated against. If a concurrent init flipped the
 * record between the gateway query and this update — the exact window in
 * which a session can be opened and the URL delivered — the filter misses,
 * and instead of finalizing a possibly-payable session we report `"stale"`
 * so the caller blocks. If the record already reached a terminal state
 * (e.g. a concurrent capture settled it), the outcome is `"settled"`.
 * This is what keeps a simultaneous second initiation from ever opening a
 * second payable gateway session (F1).
 */
const cancelIfUnchanged = async (
    record: PaymentDocument,
    observedStatus: PaymentStatus,
    snapshot: Record<string, unknown>
): Promise<"canceled" | "settled" | "stale"> => {
    const result = await Payment.updateOne(
        { _id: record._id, status: observedStatus },
        { $set: { status: "canceled", rawCallback: snapshot } }
    );
    if (result.matchedCount === 1) {
        return "canceled";
    }
    const current = await Payment.findById(record._id);
    if (!current || isTerminal(current.status)) {
        return "settled";
    }
    return "stale"; // flipped initiated → pending: the session may be payable
};

// ---------------------------------------------------------------------------
// Callback results — the controller maps these onto the fixed client pages
// (`/payment/success|fail|cancel`, docs/external-services.md §3.2 step 3).
// ---------------------------------------------------------------------------

export type CallbackKind =
    | "success" // newly settled by this callback
    | "failed"  // confirmed failed by this callback
    | "canceled" // confirmed canceled by this callback
    | "already" // record was terminal already — idempotent no-op
    | "invalid" // gateway verdict was not a capture — nothing changed
    | "mismatch" // reference/amount/currency mismatch — nothing changed
    | "not_found" // no matching record — nothing changed
    | "noop"; // could not confirm with the gateway — nothing changed

export interface CallbackResult {
    kind: CallbackKind;
    tranId: string | null;
    status: PaymentStatus | null;
}

/** Applies a confirmed validation to a loaded record. */
const settleRecord = async (record: PaymentDocument, validation: GatewayValidation): Promise<CallbackResult> => {
    const outcome = await settleSuccess(record, validation);
    if (outcome === "settled") {
        return { kind: "success", tranId: record.tranId, status: "success" };
    }
    if (outcome === "rejected") {
        console.error(`Payment validation rejected (mismatch) for tranId ${record.tranId}`);
        return { kind: "mismatch", tranId: record.tranId, status: record.status };
    }
    const current = await Payment.findById(record._id);
    return { kind: "already", tranId: record.tranId, status: current?.status ?? record.status };
};

// ---------------------------------------------------------------------------
// Double-charge guard (docs/external-services.md §3.2 step 6): reconcile a
// non-terminal record against the gateway with `queryByTranId` before a new
// contribution session may be created.
//
// Explicit outcomes (review finding F2) — callers may ONLY start a new
// contribution when the outcome is `settled`:
// - `settled`   → a demonstrably safe terminal state now exists on the record
//                 (recorded success/failed/canceled, already terminal, or the
//                 gateway confirmed no session can ever exist);
// - `blocked`   → the session may still capture (`in_flight`) OR the gateway
//                 confirmation was rejected as inconsistent with our record
//                 (`validation_rejected`). A new initiation is refused.
// An inconclusive gateway response (timeout, malformed, mismatched tran_id)
// THROWS AppError(502) before any state change — it is never converted into
// either outcome, so it can never permit a second charge.
// ---------------------------------------------------------------------------

type ReconcileOutcome =
    | { outcome: "settled" }
    | { outcome: "blocked"; reason: "in_flight" | "validation_rejected" };

const blocked = (reason: "in_flight" | "validation_rejected"): ReconcileOutcome => ({
    outcome: "blocked",
    reason,
});

const reconcileInFlight = async (
    record: PaymentDocument,
    provider: PaymentProvider
): Promise<ReconcileOutcome> => {
    // Server-to-server check — never the browser payload. Throws on any
    // inconclusive response (F5 mismatch also throws here).
    const query = await provider.queryByTranId(record.tranId);

    if (!query.found) {
        // Gateway-confirmed absence of a session: nothing can ever be paid
        // on it — the only safe exit without a capture. Conditional on the
        // exact state the evidence was evaluated against: if a concurrent
        // init flipped the record while we were querying, the observation is
        // stale — block instead of canceling a possibly-payable session.
        const cancelOutcome = await cancelIfUnchanged(record, record.status, snapshotQuery(query));
        if (cancelOutcome === "stale") {
            return blocked("in_flight");
        }
        return { outcome: "settled" };
    }

    const statusClass = classifyGatewayStatus(query.status);

    if (statusClass === "success") {
        if (!query.valId) {
            // Capture claimed but no validation id to re-verify with: cannot
            // confirm, cannot cancel — refuse a duplicate, never guess.
            return blocked("in_flight");
        }
        // The user actually paid but our callback was lost — validate and
        // settle instead of letting a second charge happen.
        const validation = await provider.validateByValId(query.valId);
        const outcome = await settleSuccess(record, validation);
        if (outcome === "rejected") {
            // Gateway claims a capture that does not match our record on
            // reference/amount/currency/validation-id: NOT settled (F2) —
            // never permit a new initiation on top of an unexplained capture.
            console.error(`Reconciliation validation rejected for tranId ${record.tranId}`);
            return blocked("validation_rejected");
        }
        // "settled" or "no_change" (concurrently settled to a terminal state)
        return { outcome: "settled" };
    }

    if (statusClass === "dead") {
        const gatewayStatus = query.status as string;
        await markTerminal(record, terminalStatusFor(gatewayStatus), snapshotQuery(query));
        return { outcome: "settled" };
    }

    // UNATTEMPTED: safe to abandon only when the browser was never handed
    // the gateway URL. The `initiated` state proves the response carrying
    // GatewayPageURL was never sent (the flip to `pending` happens strictly
    // before that response), so nobody can pay this session; reconciliation
    // here is only reachable through the record owner's own init/verify, so
    // an outside caller cannot trigger this cancellation either. The cancel
    // is conditional on the record still being `initiated` — if a concurrent
    // init already flipped it, the URL may be going out → block instead.
    if (query.status === "UNATTEMPTED" && record.status === "initiated") {
        const cancelOutcome = await cancelIfUnchanged(record, "initiated", snapshotQuery(query));
        if (cancelOutcome === "stale") {
            return blocked("in_flight");
        }
        return { outcome: "settled" };
    }

    // PENDING, UNATTEMPTED (pending record), or an unknown/empty status
    // (F11): the session may still be paid — refuse a duplicate, never lose
    // a capture, never cancel on an unrecognized verdict.
    return blocked("in_flight");
};

// ---------------------------------------------------------------------------
// Stripe webhook & reconciliation (own `stripeSessionId` field; never writes
// a Stripe session id into SSLCommerz's `providerValidationId`, and never
// trusts browser redirects or webhook payload fields as proof of payment).
// ---------------------------------------------------------------------------

const snapshotStripeSession = (session: Stripe.Checkout.Session): Record<string, unknown> => ({
    id: session.id,
    mode: session.mode,
    status: session.status,
    payment_status: session.payment_status,
    amount_total: session.amount_total,
    currency: session.currency,
    client_reference_id: session.client_reference_id,
    payment_intent:
        typeof session.payment_intent === "string"
            ? session.payment_intent
            : (session.payment_intent?.id ?? null),
    metadata: {
        userId: session.metadata?.userId ?? null,
        tranId: session.metadata?.tranId ?? null,
    },
});

/**
 * Full server-side match of a Stripe session against our payment record:
 * session id, mode, currency, amount (integer poisha), client reference,
 * metadata ownership and gateway.
 */
const validateStripeSession = (
    session: Stripe.Checkout.Session,
    record: PaymentDocument
): boolean =>
    record.gateway === "stripe" &&
    typeof record.stripeSessionId === "string" &&
    session.id === record.stripeSessionId &&
    session.mode === "payment" &&
    (session.currency ?? "").toLowerCase() === "bdt" &&
    session.amount_total === record.amount &&
    session.client_reference_id === record.tranId &&
    session.metadata?.tranId === record.tranId &&
    session.metadata?.userId === record.userId.toString();

/** `success` only on a fully paid session; conditional and idempotent. */
const settleStripe = async (
    record: PaymentDocument,
    session: Stripe.Checkout.Session
): Promise<CallbackResult> => {
    if (session.payment_status !== "paid") {
        return { kind: "invalid", tranId: record.tranId, status: record.status };
    }
    if (!validateStripeSession(session, record)) {
        console.error(`Stripe session validation rejected for tranId ${record.tranId}`);
        return { kind: "mismatch", tranId: record.tranId, status: record.status };
    }
    const result = await Payment.updateOne(
        { _id: record._id, status: { $ne: "success" } },
        { $set: { status: "success", stripeSessionId: session.id, rawCallback: snapshotStripeSession(session) } }
    );
    if (result.matchedCount === 1) {
        return { kind: "success", tranId: record.tranId, status: "success" };
    }
    const current = await Payment.findById(record._id);
    return { kind: "already", tranId: record.tranId, status: current?.status ?? record.status };
};

/** Conditional non-terminal → failed|canceled; never downgrades `success`. */
const markStripeTerminal = async (
    record: PaymentDocument,
    status: "failed" | "canceled",
    session: Stripe.Checkout.Session
): Promise<CallbackResult> => {
    if (!validateStripeSession(session, record)) {
        return { kind: "mismatch", tranId: record.tranId, status: record.status };
    }
    const result = await Payment.updateOne(
        { _id: record._id, status: { $in: NON_TERMINAL } },
        { $set: { status, rawCallback: snapshotStripeSession(session) } }
    );
    return result.matchedCount === 1
        ? { kind: status, tranId: record.tranId, status }
        : alreadyResult(record);
};

/**
 * Dedicated Stripe webhook processor. Unrelated event types are ignored;
 * every handled event is validated against our record before any state change.
 */
export const processStripeWebhook = async (event: Stripe.Event): Promise<CallbackResult> => {
    const handled = [
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
        "checkout.session.async_payment_failed",
        "checkout.session.expired",
    ];
    if (!handled.includes(event.type)) {
        return { kind: "noop", tranId: null, status: null };
    }

    const session = event.data?.object as Stripe.Checkout.Session | undefined;
    if (!session || typeof session.id !== "string" || !session.id.startsWith("cs_")) {
        return { kind: "invalid", tranId: null, status: null };
    }

    const record = await Payment.findOne({ stripeSessionId: session.id, gateway: "stripe" });
    if (!record) {
        return { kind: "not_found", tranId: null, status: null };
    }
    if (record.status === "success") {
        // `success` is immutable — no delayed failure/expiry can downgrade it.
        return { kind: "already", tranId: record.tranId, status: "success" };
    }

    if (event.type === "checkout.session.expired") {
        return markStripeTerminal(record, "canceled", session);
    }
    if (event.type === "checkout.session.async_payment_failed") {
        // A late authoritative capture wins over an earlier failure (F9).
        if (session.payment_status === "paid") {
            return settleStripe(record, session);
        }
        return markStripeTerminal(record, "failed", session);
    }
    // checkout.session.completed / async_payment_succeeded
    return settleStripe(record, session);
};

/**
 * Server-side reconciliation for a Stripe record (init double-charge guard and
 * authenticated verify). Stripe API failures are inconclusive: they throw
 * PAYMENT_GATEWAY_ERROR so no duplicate session can ever be opened.
 */
export const reconcileStripeInFlight = async (
    record: PaymentDocument
): Promise<ReconcileOutcome> => {
    if (!record.stripeSessionId) {
        // No session was ever created — safe to abandon.
        const outcome = await cancelIfUnchanged(record, record.status, {
            gateway: "stripe",
            session: null,
        });
        return outcome === "stale" ? blocked("in_flight") : { outcome: "settled" };
    }

    let session: Stripe.Checkout.Session;
    try {
        session = await getStripeClient().checkout.sessions.retrieve(record.stripeSessionId);
    } catch {
        throw stripeGatewayUnavailable();
    }

    if (!validateStripeSession(session, record)) {
        return blocked("validation_rejected");
    }

    if (session.payment_status === "paid") {
        const outcome = await settleStripe(record, session);
        return outcome.kind === "mismatch" || outcome.kind === "invalid"
            ? blocked("validation_rejected")
            : { outcome: "settled" };
    }
    if (session.status === "expired") {
        await markStripeTerminal(record, "canceled", session);
        return { outcome: "settled" };
    }
    if (session.status === "complete" && session.payment_status === "unpaid") {
        // Async payment failed / could not be captured.
        await markStripeTerminal(record, "failed", session);
        return { outcome: "settled" };
    }
    // `open` or processing: still payable — never cancel, never re-initiate.
    return blocked("in_flight");
};

const reconcileByGateway = async (
    record: PaymentDocument,
    provider: PaymentProvider
): Promise<ReconcileOutcome> =>
    record.gateway === "stripe"
        ? reconcileStripeInFlight(record)
        : reconcileInFlight(record, provider);

// ---------------------------------------------------------------------------
// Initiation
// ---------------------------------------------------------------------------

export interface InitContributionInput {
    userId: string;
    name: string;
    email: string;
    phone: string | null;
    amountPoisha: number;
    currency: "BDT";
}

export interface InitContributionResult {
    gatewayUrl: string;
    tranId: string;
}

/** Duplicate-key (E11000) from either unique index — read like globalErrorHandler. */
const isDuplicateKeyError = (error: unknown): boolean => {
    if (typeof error !== "object" || error === null) {
        return false;
    }
    const candidate = error as { code?: number; cause?: { code?: number } };
    return candidate.code === 11000 || candidate.cause?.code === 11000;
};

const inFlightConflict = (): AppError =>
    new AppError(409, "An earlier contribution is still awaiting payment", ERROR_CODES.DUPLICATE_RESOURCE);

/**
 * POST /payments/init — creates the `initiated` record with a
 * server-generated unique `tranId`, then opens the hosted checkout session.
 * Identity comes from the authenticated user record only; the amount and
 * currency arrive already validated by the route schema.
 *
 * Concurrency safety (F1): reconcile-before-create + the two partial unique
 * indexes on the model + a post-insert audit + a conditional flip. Simultaneous
 * requests can never open two payable sessions: every losing path exits with
 * the standard 409 conflict before (or without) handing out a checkout URL.
 */
export const initContribution = async (
    input: InitContributionInput,
    provider?: PaymentProvider,
    gateway: "stripe" | "sslcommerz" = getActivePaymentGateway()
): Promise<InitContributionResult> => {
    const activeProvider = provider ?? (gateway === "stripe" ? stripeGateway : sslcommerzProvider);

    // One in-flight contribution per user (double-charge guard).
    const inFlight = await Payment.findOne({
        userId: new Types.ObjectId(input.userId),
        status: { $in: NON_TERMINAL },
    }).sort({ createdAt: -1 });

    if (inFlight) {
        let state: ReconcileOutcome;
        try {
            state = await reconcileByGateway(inFlight, provider ?? sslcommerzProvider);
        } catch (error) {
            // Historical record belongs to a different gateway whose
            // credentials are currently unavailable (e.g. an old SSLCommerz
            // record while Stripe is active). Never auto-cancel it and never
            // allow a duplicate charge; return a 409 conflict instead of a
            // misleading 502 gateway-configuration error.
            if (isGatewayError(error) && inFlight.gateway !== gateway) {
                throw new AppError(
                    409,
                    "An earlier contribution on a currently unavailable payment gateway is still pending reconciliation",
                    ERROR_CODES.DUPLICATE_RESOURCE,
                );
            }
            throw error;
        }
        if (state.outcome === "blocked") {
            // F2: only a demonstrably safe terminal outcome may start a new
            // initiation — in-flight sessions and rejected validations block.
            throw inFlightConflict();
        }
        // Settled (success/failed/canceled) — a new contribution may start.
    }

    const tranId = `DB-${randomUUID()}`;
    let record: PaymentDocument;
    try {
        record = await Payment.create({
            userId: input.userId,
            amount: input.amountPoisha,
            currency: input.currency,
            tranId,
            gateway,
            status: "initiated",
            stripeSessionId: null,
        });
    } catch (error) {
        // F1: a concurrent request won the race — partial unique index
        // rejection surfaces as E11000 → the existing safe 409 envelope.
        if (isDuplicateKeyError(error)) {
            throw inFlightConflict();
        }
        throw error;
    }

    // F1 post-insert audit: if a concurrent request created another
    // non-terminal record between our read and our write (the only window the
    // equality partial indexes cannot see), abandon OUR record — it has no
    // gateway session yet — and report the standard conflict. At least one of
    // the racing requests always observes the other, so two payable sessions
    // can never be opened.
    const concurrent = await Payment.countDocuments({
        userId: new Types.ObjectId(input.userId),
        _id: { $ne: record._id },
        status: { $in: NON_TERMINAL },
    });
    if (concurrent > 0) {
        await Payment.updateOne({ _id: record._id, status: "initiated" }, { $set: { status: "canceled" } });
        throw inFlightConflict();
    }

    let session: GatewaySession;
    try {
        session = await activeProvider.initSession({
            tranId,
            userId: input.userId,
            amountPoisha: input.amountPoisha,
            currency: input.currency,
            customerName: input.name,
            customerEmail: input.email,
            customerPhone: input.phone,
        });
    } catch (error) {
        // The record stays `initiated`; the next init/verify reconciles it
        // against the gateway (no session → canceled). Config and gateway
        // failures surface as the safe PAYMENT_GATEWAY_ERROR envelope.
        if (error instanceof AppError) {
            throw error;
        }
        throw new AppError(502, "Payment gateway is unavailable", ERROR_CODES.PAYMENT_GATEWAY_ERROR);
    }

    // The session exists and the browser is about to be redirected to it:
    // initiated → pending (conditional — a concurrent callback wins safely).
    const updates: Record<string, unknown> = { status: "pending" };
    if (session.providerSessionId) {
        updates.stripeSessionId = session.providerSessionId;
    }
    const flipped = await Payment.updateOne(
        { _id: record._id, status: "initiated" },
        { $set: updates }
    );
    if (flipped.matchedCount === 0) {
        // Our record was concurrently reconciled/canceled while the session
        // was being created. Never hand out a checkout URL for a record that
        // is no longer ours to sell: the session stays UNATTEMPTED with the
        // URL undelivered (unpayable), and the other flow owns the user's
        // single in-flight slot.
        throw inFlightConflict();
    }

    return { gatewayUrl: session.gatewayUrl, tranId };
};

// ---------------------------------------------------------------------------
// Gateway callbacks — all three handlers follow the same rule: confirm with
// the gateway server-to-server BEFORE any state change (callback authenticity),
// then update conditionally (idempotency). The payload itself is never trusted.
// ---------------------------------------------------------------------------

/** `success` callback / IPN with a VALID verdict: validate by `val_id`. */
export const processSuccessByValId = async (
    valId: string,
    provider: PaymentProvider = sslcommerzProvider
): Promise<CallbackResult> => {
    // Server-to-server validation — never trusts that the browser arrived
    // at a success URL (docs/external-services.md §3.2 step 2).
    const validation = await provider.validateByValId(valId);

    if (!SUCCESS_VERDICTS.includes(validation.status)) {
        // Invalid provider validation → the payment is NOT marked paid.
        return { kind: "invalid", tranId: validation.tranId || null, status: null };
    }
    if (!validation.tranId) {
        return { kind: "invalid", tranId: null, status: null };
    }

    const record = await Payment.findOne({ tranId: validation.tranId });
    if (!record) {
        return { kind: "not_found", tranId: validation.tranId, status: null };
    }
    return settleRecord(record, validation);
};

/** Re-reads the record so a replayed callback reports the true current state. */
const alreadyResult = async (record: PaymentDocument): Promise<CallbackResult> => {
    const current = await Payment.findById(record._id);
    return { kind: "already", tranId: record.tranId, status: current?.status ?? record.status };
};

/**
 * Confirms the record against the gateway after a fail/cancel callback and
 * applies the shared rules: a gateway-verified capture wins (it may promote a
 * previously failed/canceled record to success — F9), a gateway-confirmed dead
 * status transitions only from non-terminal states, and payable/unknown
 * statuses never change anything (F10/F11). Throws only non-gateway errors;
 * gateway errors become `noop`.
 */
const confirmAndApply = async (
    record: PaymentDocument,
    provider: PaymentProvider
): Promise<CallbackResult> => {
    let confirm: GatewayTransactionQuery;
    try {
        confirm = await provider.queryByTranId(record.tranId);
    } catch {
        // Gateway unreachable/unconfigured: change nothing — a later IPN or
        // verify reconciles the record (browser still gets its result page).
        return { kind: "noop", tranId: record.tranId, status: record.status };
    }

    const statusClass = classifyGatewayStatus(confirm.status);

    if (confirm.found && statusClass === "success" && confirm.valId) {
        try {
            const validation = await provider.validateByValId(confirm.valId);
            if (SUCCESS_VERDICTS.includes(validation.status)) {
                return await settleRecord(record, validation);
            }
        } catch (error) {
            if (!isGatewayError(error)) {
                throw error;
            }
            return { kind: "noop", tranId: record.tranId, status: record.status };
        }
    }

    if (!confirm.found) {
        // Terminal records (failed/canceled) are never rewritten here — only
        // `success` promotion may touch them (F9).
        if (isTerminal(record.status)) {
            return alreadyResult(record);
        }
        // Gateway-confirmed absence: no session exists, nothing can ever be
        // captured — safe to finalize regardless of who triggered the callback
        // *for the state the evidence was evaluated against*. If the record
        // changed while we were querying (concurrent init flip / capture),
        // the observation is stale: change nothing and let a later reconcile
        // or callback decide.
        const cancelOutcome = await cancelIfUnchanged(record, record.status, snapshotQuery(confirm));
        if (cancelOutcome === "stale") {
            return { kind: "noop", tranId: record.tranId, status: record.status };
        }
        if (cancelOutcome === "canceled") {
            return { kind: "canceled", tranId: record.tranId, status: "canceled" };
        }
        return alreadyResult(record); // concurrently finalized (e.g. success)
    }

    if (statusClass === "dead") {
        const next = terminalStatusFor(confirm.status as string);
        const changed = await markTerminal(record, next, snapshotQuery(confirm));
        return changed ? { kind: next, tranId: record.tranId, status: next } : alreadyResult(record);
    }

    // PENDING / UNATTEMPTED (still payable) or unknown/empty status (F11):
    // never fail, never cancel — the session may still capture.
    return { kind: "noop", tranId: record.tranId, status: record.status };
};

/**
 * `fail` callback: changes state only on gateway confirmation. A gateway
 * capture behind a fail settles (or promotes) the record instead — a fail
 * callback can never bury a real payment. A forged or unconfirmable fail
 * changes nothing.
 */
export const processFail = async (
    tranId: string | null,
    provider: PaymentProvider = sslcommerzProvider
): Promise<CallbackResult> => {
    if (!tranId) {
        return { kind: "noop", tranId: null, status: null };
    }
    const record = await Payment.findOne({ tranId });
    if (!record) {
        return { kind: "not_found", tranId, status: null };
    }
    if (record.status === "success") {
        // `success` is immutable — a late fail can never downgrade it (F9).
        return { kind: "already", tranId: record.tranId, status: "success" };
    }
    // failed/canceled records still go through confirmation so a genuine late
    // capture can be reconciled into them (F9); replays end as `already`.
    return confirmAndApply(record, provider);
};

/**
 * `cancel` callback (F10): cancellation requires the gateway to confirm the
 * session is permanently dead (no session / FAILED / CANCELLED / EXPIRED) —
 * facts that hold no matter who sent the callback. A session the gateway
 * reports as still payable (PENDING / UNATTEMPTED) is NEVER canceled from
 * this path, so an unauthenticated caller holding only a tranId cannot
 * terminate a contribution that may still be paid. A capture behind the
 * cancel is settled instead (F9).
 */
export const processCancel = async (
    tranId: string | null,
    provider: PaymentProvider = sslcommerzProvider
): Promise<CallbackResult> => {
    if (!tranId) {
        return { kind: "noop", tranId: null, status: null };
    }
    const record = await Payment.findOne({ tranId });
    if (!record) {
        return { kind: "not_found", tranId, status: null };
    }
    if (record.status === "success") {
        // `success` is immutable — a late cancel can never downgrade it (F9).
        return { kind: "already", tranId: record.tranId, status: "success" };
    }
    return confirmAndApply(record, provider);
};

/**
 * IPN — the same confirmation rules, dispatched on the gateway's status
 * field. A malformed payload is rejected (400); an unreachable gateway
 * surfaces as 502 so the provider retries.
 */
export const processIpn = async (
    body: Record<string, string>,
    provider: PaymentProvider = sslcommerzProvider
): Promise<CallbackResult> => {
    const status = (body.status ?? "").trim().toUpperCase();
    const valId = (body.val_id ?? "").trim();
    const tranId = (body.tran_id ?? "").trim() || null;

    if (status && SUCCESS_VERDICTS.includes(status)) {
        if (!valId) {
            throw new AppError(400, "Invalid IPN payload", ERROR_CODES.VALIDATION_ERROR);
        }
        return processSuccessByValId(valId, provider);
    }
    if (status === "FAILED") {
        return processFail(tranId, provider);
    }
    if (status === "CANCELLED" || status === "CANCELED" || status === "EXPIRED" || status === "UNATTEMPTED") {
        return processCancel(tranId, provider);
    }
    if (status === "PENDING") {
        return { kind: "noop", tranId, status: null };
    }
    if (!status && valId) {
        // Status-less IPN carrying a val_id: server-side validation decides.
        return processSuccessByValId(valId, provider);
    }
    throw new AppError(400, "Invalid IPN payload", ERROR_CODES.VALIDATION_ERROR);
};

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export interface PaymentPageQuery {
    page: number;
    limit: number;
}

const paginate = (query: PaymentPageQuery, total: number) => ({
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit),
});

/** GET /payments/me — own payment history (self-scoped, never foreign ids). */
export const listOwnPayments = async (userId: string, query: PaymentPageQuery) => {
    const filter = { userId: new Types.ObjectId(userId) };
    const total = await Payment.countDocuments(filter);
    const data = await Payment.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit);
    return { data: data.map(toPaymentSummary), pagination: paginate(query, total) };
};

/** GET /payments — admin listing of all records. */
export const listAllPayments = async (query: PaymentPageQuery) => {
    const total = await Payment.countDocuments({});
    const data = await Payment.find({})
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit);
    return { data: data.map(toPaymentSummary), pagination: paginate(query, total) };
};

/**
 * GET /payments/verify/:tranId — re-runs gateway reconciliation for the
 * caller's own non-terminal record (handles "closed the browser before the
 * redirect"), then returns the current stored status. A gateway outage never
 * changes anything here — it only returns the stored status.
 */
export const verifyPayment = async (
    tranId: string,
    userId: string,
    provider: PaymentProvider = sslcommerzProvider
): Promise<PaymentSummary> => {
    const record = await Payment.findOne({ tranId, userId: new Types.ObjectId(userId) });
    if (!record) {
        // Self-scoped: a foreign or unknown transaction is a 404 (no leaking).
        throw new AppError(404, "Payment not found", ERROR_CODES.NOT_FOUND);
    }

    if (!isTerminal(record.status)) {
        try {
            await reconcileByGateway(record, provider);
        } catch (error) {
            if (!isGatewayError(error)) {
                throw error;
            }
            // Gateway unavailable: return the stored status unchanged; the
            // webhook/IPN or a later verify reconciles it. Nothing is marked paid.
        }
    }

    const fresh = await Payment.findById(record._id);
    return toPaymentSummary(fresh ?? record);
};

// ---------------------------------------------------------------------------
// Funding totals (docs/database-design.md §3.4 / backend-architecture §6.4):
// ONLY `success` records count — never a browser reaching a success page.
// No approved endpoint exposes this yet (api-design §7.4 has none); it is
// the single derivation point for the future funding-page totals.
// ---------------------------------------------------------------------------

export interface FundingTotals {
    successCount: number;
    totalAmountPoisha: number;
    currency: "BDT";
}

export const getFundingTotals = async (): Promise<FundingTotals> => {
    const [agg] = await Payment.aggregate<{ _id: null; total: number; count: number }>([
        { $match: { status: "success" } },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]);
    return {
        successCount: agg?.count ?? 0,
        totalAmountPoisha: agg?.total ?? 0,
        currency: "BDT",
    };
};
