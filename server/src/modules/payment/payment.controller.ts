import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import env from "../../config/env.js";
import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../constants/errorCodes.js";
import type { AuthenticatedUser } from "../../types/express.js";
import {
    initContribution,
    listAllPayments,
    listOwnPayments,
    verifyPayment,
    processSuccessByValId,
    processFail,
    processCancel,
    processIpn,
    processStripeWebhook,
    type CallbackResult,
} from "./payment.service.js";
import { verifyCallbackSignature } from "../../config/sslcommerz.js";
import { constructStripeEvent } from "../../config/stripe.js";
import type { InitBody, PaymentPageQueryInput, TranIdParam } from "./payment.validation.js";

// ---------------------------------------------------------------------------
// Gateway callbacks arrive `application/x-www-form-urlencoded` (parsed by
// express.urlencoded in app.ts). Only plain string fields are read from them.
// ---------------------------------------------------------------------------
const callbackBody = (req: Request): Record<string, string> => {
    const raw: unknown = req.body;
    const source =
        typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(source)) {
        if (typeof value === "string") {
            out[key] = value;
        }
    }
    return out;
};

const isGatewayError = (error: unknown): boolean =>
    error instanceof AppError && error.code === ERROR_CODES.PAYMENT_GATEWAY_ERROR;

// Callback authenticity (review finding F10): SSLCommerz signs its POST
// callbacks with verify_key/verify_sign (official algorithm implemented in
// config/sslcommerz.ts). When the pair is present it MUST verify before any
// processing — a present-but-invalid signature is rejected with no state
// change. Payloads without a signature (the gateway does not sign every
// surface) remain fully protected by the server-to-server confirmation in
// the service: they can never mark success, and can only finalize
// gateway-confirmed dead facts — never a still-payable session.
const signatureIsValid = (body: Record<string, string>): boolean =>
    verifyCallbackSignature(body) !== "invalid";

// ---------------------------------------------------------------------------
// Redirects: always `303` to the FIXED client result pages
// (`/payment/success|fail|cancel?tranId`, docs/external-services.md §3.2
// step 3) — never to a client-supplied URL. The tranId in the query is the
// server's own record reference (URL-encoded), never raw gateway input for
// unknown records.
// ---------------------------------------------------------------------------

type ResultPage = "success" | "fail" | "cancel";

const pageForResult = (result: CallbackResult, fallback: ResultPage): ResultPage => {
    if (result.kind === "success") {
        return "success";
    }
    if (result.kind === "failed") {
        return "fail";
    }
    if (result.kind === "canceled") {
        return "cancel";
    }
    if (result.kind === "already" && result.status) {
        // Idempotent replay: show where the record actually stands.
        if (result.status === "success") {
            return "success";
        }
        if (result.status === "canceled") {
            return "cancel";
        }
        return "fail";
    }
    // invalid / mismatch / not_found / noop → the endpoint's own page.
    return fallback;
};

const redirectForResult = (res: Response, result: CallbackResult, fallback: ResultPage): void => {
    const page = pageForResult(result, fallback);
    const base = `${env.WEB_URL}/payment/${page}`;
    const url = result.tranId ? `${base}?tranId=${encodeURIComponent(result.tranId)}` : base;
    res.redirect(303, url);
};

// ---------------------------------------------------------------------------
// Contribution endpoints (authenticated — AP-24/BR-11)
// ---------------------------------------------------------------------------

// POST /payments/init — create the initiated record + gateway session.
// Identity is taken from req.user only; amount/currency arrive validated.
const init = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const user = req.user as AuthenticatedUser;
    const body = req.validated?.body as InitBody;
    const data = await initContribution({
        userId: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        amountPoisha: body.amount,
        currency: body.currency,
    });
    sendResponse(res, { statusCode: 201, message: "Payment session created", data });
});

// GET /payments/me — own payment history.
const listMine = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const user = req.user as AuthenticatedUser;
    const query = req.validated?.query as PaymentPageQueryInput;
    const result = await listOwnPayments(user.id, query);
    sendResponse(res, {
        statusCode: 200,
        message: "Payments retrieved",
        data: result.data,
        pagination: result.pagination,
    });
});

// GET /payments — admin: all records.
const listAll = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const query = req.validated?.query as PaymentPageQueryInput;
    const result = await listAllPayments(query);
    sendResponse(res, {
        statusCode: 200,
        message: "Payments retrieved",
        data: result.data,
        pagination: result.pagination,
    });
});

// GET /payments/verify/:tranId — re-validate the caller's own record and
// return its current status (handles closed-browser redirects).
const verify = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const user = req.user as AuthenticatedUser;
    const { tranId } = req.validated?.params as TranIdParam;
    const data = await verifyPayment(tranId, user.id);
    sendResponse(res, { statusCode: 200, message: "Payment status retrieved", data });
});

// ---------------------------------------------------------------------------
// SSLCommerz gateway callbacks — PUBLIC by design (no JWT: the gateway
// cannot authenticate). Authenticity comes exclusively from server-to-server
// validation inside the service, never from the payload.
// ---------------------------------------------------------------------------

// POST /payments/sslcommerz/success — validate `val_id`, settle idempotently.
const sslcommerzSuccess = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const body = callbackBody(req);
    if (!signatureIsValid(body)) {
        // Forged or tampered payload — reject without touching any state.
        redirectForResult(res, { kind: "invalid", tranId: null, status: null }, "fail");
        return;
    }
    const valId = (body.val_id ?? "").trim();
    if (!valId) {
        redirectForResult(res, { kind: "invalid", tranId: null, status: null }, "fail");
        return;
    }
    try {
        const result = await processSuccessByValId(valId);
        redirectForResult(res, result, "fail");
    } catch (error) {
        if (isGatewayError(error)) {
            // Gateway unreachable/unconfigured: NO state change — a later
            // IPN or verify reconciles. The browser still gets a result
            // page instead of a raw error envelope.
            redirectForResult(res, { kind: "noop", tranId: null, status: null }, "fail");
            return;
        }
        throw error;
    }
});

// POST /payments/sslcommerz/fail — demote only if the gateway confirms it.
const sslcommerzFail = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const body = callbackBody(req);
    if (!signatureIsValid(body)) {
        redirectForResult(res, { kind: "noop", tranId: null, status: null }, "fail");
        return;
    }
    const tranId = (body.tran_id ?? "").trim() || null;
    const result = await processFail(tranId);
    redirectForResult(res, result, "fail");
});

// POST /payments/sslcommerz/cancel — cancel only if the gateway confirms
// the session is permanently dead (never a still-payable one).
const sslcommerzCancel = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const body = callbackBody(req);
    if (!signatureIsValid(body)) {
        redirectForResult(res, { kind: "noop", tranId: null, status: null }, "cancel");
        return;
    }
    const tranId = (body.tran_id ?? "").trim() || null;
    const result = await processCancel(tranId);
    redirectForResult(res, result, "cancel");
});

// POST /payments/sslcommerz/ipn — server-to-server. Invalid signature or
// malformed payload → 400; gateway unreachable → 502 (the provider retries);
// everything else → 200 with the outcome. Errors propagate to
// globalErrorHandler.
const sslcommerzIpn = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const body = callbackBody(req);
    if (!signatureIsValid(body)) {
        throw new AppError(400, "Invalid callback signature", ERROR_CODES.VALIDATION_ERROR);
    }
    const result = await processIpn(body);
    sendResponse(res, {
        statusCode: 200,
        message: "IPN processed",
        data: { outcome: result.kind, status: result.status },
    });
});

// ---------------------------------------------------------------------------
// Stripe webhook — PUBLIC (no JWT), raw body preserved by express.raw in
// app.ts so the signature can be verified against the exact bytes Stripe sent.
// ---------------------------------------------------------------------------
const stripeWebhook = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const signature = req.headers["stripe-signature"];
    if (typeof signature !== "string" || !signature) {
        throw new AppError(400, "Missing Stripe signature", ERROR_CODES.VALIDATION_ERROR);
    }
    const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(typeof req.body === "string" ? req.body : "");
    const event = await constructStripeEvent(rawBody, signature);
    const result = await processStripeWebhook(event);
    sendResponse(res, {
        statusCode: 200,
        message: "Webhook processed",
        data: { outcome: result.kind, status: result.status },
    });
});

export const PaymentController = {
    init,
    listMine,
    listAll,
    verify,
    sslcommerzSuccess,
    sslcommerzFail,
    sslcommerzCancel,
    sslcommerzIpn,
    stripeWebhook,
};
