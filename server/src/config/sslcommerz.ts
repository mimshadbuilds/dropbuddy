import { createHash, timingSafeEqual } from "node:crypto";
import env from "./env.js";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";
import type {
    GatewaySession,
    GatewayTransactionQuery,
    GatewayValidation,
    InitSessionInput,
    PaymentProvider,
} from "../modules/payment/payment.service.js";

// ---------------------------------------------------------------------------
// Thin SSLCommerz gateway client (docs/external-services.md §3.1, following
// ParcelPro's api/src/config/sslcommerz.ts): three operations — hosted
// session init, validation by `val_id`, transaction query by `tran_id` —
// with a fixed 15s timeout and safe errors. Plain `fetch`, no SDK, so no
// new dependency is introduced.
//
// Security notes:
// - Credentials and callback URLs come only from validated env (env.ts).
// - Every gateway URL embeds the store password as a query/body parameter,
//   so URLs and raw fetch errors are NEVER logged or put into messages —
//   only generic AppError text leaves this module.
// - Non-2xx or malformed responses → AppError(502, PAYMENT_GATEWAY_ERROR)
//   (docs/external-services.md §3.1). Missing configuration raises the
//   same safe envelope — the client never crashes the server.
// ---------------------------------------------------------------------------

const REQUEST_TIMEOUT_MS = 15000;

const notConfigured = (): AppError =>
    new AppError(502, "Payment gateway is not configured", ERROR_CODES.PAYMENT_GATEWAY_ERROR);

const gatewayUnavailable = (): AppError =>
    new AppError(502, "Payment gateway is unavailable", ERROR_CODES.PAYMENT_GATEWAY_ERROR);

interface SslcommerzConfig {
    storeId: string;
    storePassword: string;
    isSandbox: boolean;
}

/** Credentials + sandbox flag must all be present before any gateway call. */
const getCredentials = (): SslcommerzConfig => {
    const { isSandbox, storeId, storePassword } = env.SSLCOMMERZ;
    if (isSandbox === undefined || !storeId || !storePassword) {
        throw notConfigured();
    }
    return { storeId, storePassword, isSandbox };
};

interface CallbackUrls {
    successUrl: string;
    failUrl: string;
    cancelUrl: string;
    ipnUrl: string;
}

/** Init additionally requires the four fixed allow-listed callback URLs. */
const getCallbackUrls = (): CallbackUrls => {
    const { successUrl, failUrl, cancelUrl, ipnUrl } = env.SSLCOMMERZ;
    if (!successUrl || !failUrl || !cancelUrl || !ipnUrl) {
        throw notConfigured();
    }
    return { successUrl, failUrl, cancelUrl, ipnUrl };
};

const getBaseUrl = (isSandbox: boolean): string =>
    isSandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";

// Approved hosted-checkout hostnames (docs/external-services.md §3.1, official
// developer doc: sandbox → sandbox.sslcommerz.com, live → securepay.sslcommerz.com).
// GatewayPageURL is handed to the browser for navigation, so only the exact
// environment-matching HTTPS host is accepted — never an arbitrary URL (F6).
const getApprovedCheckoutHost = (isSandbox: boolean): string =>
    isSandbox ? "sandbox.sslcommerz.com" : "securepay.sslcommerz.com";

/**
 * GET/POST helper: fixed timeout, non-2xx → safe error, JSON only. The
 * underlying error (which may quote the password-bearing URL) is swallowed
 * and replaced with a generic AppError.
 */
const requestJson = async (url: string, init?: RequestInit): Promise<Record<string, unknown>> => {
    let response: Response;
    try {
        response = await fetch(url, {
            ...init,
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch {
        throw gatewayUnavailable();
    }

    if (!response.ok) {
        throw gatewayUnavailable();
    }

    let parsed: unknown;
    try {
        parsed = await response.json();
    } catch {
        throw gatewayUnavailable();
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw gatewayUnavailable();
    }
    return parsed as Record<string, unknown>;
};

const readAmount = (value: unknown): number =>
    typeof value === "string" || typeof value === "number" ? Number(value) : Number.NaN;

const readString = (value: unknown): string => (typeof value === "string" ? value : "");

// --- Operation 1: hosted checkout session -----------------------------------

const initSession = async (input: InitSessionInput): Promise<GatewaySession> => {
    const { storeId, storePassword, isSandbox } = getCredentials();
    const urls = getCallbackUrls();

    if (!Number.isInteger(input.amountPoisha) || input.amountPoisha <= 0) {
        throw new AppError(400, "Invalid payment amount", ERROR_CODES.VALIDATION_ERROR);
    }

    const form = new URLSearchParams();
    form.set("store_id", storeId);
    form.set("store_passwd", storePassword);
    // Gateway takes the major unit (BDT) with two decimals; the record keeps
    // integer poisha — 100 poisha = 1.00 BDT.
    form.set("total_amount", (input.amountPoisha / 100).toFixed(2));
    form.set("currency", input.currency);
    form.set("tran_id", input.tranId);
    // Callback URLs are the fixed env values — never client-supplied.
    form.set("success_url", urls.successUrl);
    form.set("fail_url", urls.failUrl);
    form.set("cancel_url", urls.cancelUrl);
    form.set("ipn_url", urls.ipnUrl);
    // Funding contribution: no delivery involved. "NA" is the gateway's
    // no-shipping marker; product_profile "general" needs no shipping API.
    form.set("shipping_method", "NA");
    form.set("product_name", "DropBuddy funding contribution");
    form.set("product_category", "Donation");
    form.set("product_profile", "general");
    form.set("cus_name", input.customerName);
    form.set("cus_email", input.customerEmail);
    form.set("cus_add1", "N/A");
    form.set("cus_city", "Dhaka");
    form.set("cus_postcode", "1000");
    form.set("cus_country", "Bangladesh");
    if (input.customerPhone) {
        form.set("cus_phone", input.customerPhone);
    }

    const payload = await requestJson(`${getBaseUrl(isSandbox)}/gwprocess/v4/api.php`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
    });

    if (payload.status !== "SUCCESS") {
        // The gateway's rejection reason stays out of logs/responses (it can
        // echo request details); the envelope message remains generic.
        console.error("SSLCommerz session init rejected by gateway");
        throw gatewayUnavailable();
    }

    const gatewayUrl = readString(payload.GatewayPageURL);
    if (!gatewayUrl) {
        throw gatewayUnavailable();
    }
    // F6: require an absolute HTTPS URL on the approved SSLCommerz checkout
    // host for this environment before the client ever navigates to it.
    let parsedGatewayUrl: URL;
    try {
        parsedGatewayUrl = new URL(gatewayUrl);
    } catch {
        throw gatewayUnavailable();
    }
    if (parsedGatewayUrl.protocol !== "https:") {
        throw gatewayUnavailable();
    }
    if (parsedGatewayUrl.hostname !== getApprovedCheckoutHost(isSandbox)) {
        console.error("SSLCommerz returned an unexpected checkout host");
        throw gatewayUnavailable();
    }
    return { gatewayUrl };
};

// --- Operation 2: server-to-server validation by val_id ---------------------

const validateByValId = async (valId: string): Promise<GatewayValidation> => {
    const { storeId, storePassword, isSandbox } = getCredentials();

    const url =
        `${getBaseUrl(isSandbox)}/validator/api/validationserverAPI.php` +
        `?val_id=${encodeURIComponent(valId)}` +
        `&store_id=${encodeURIComponent(storeId)}` +
        `&store_passwd=${encodeURIComponent(storePassword)}` +
        `&format=json`;

    const payload = await requestJson(url);

    const status = readString(payload.status);
    if (!status) {
        throw gatewayUnavailable(); // malformed response
    }

    const tranId = readString(payload.tran_id);
    const gatewayValId = readString(payload.val_id) || valId;
    const amountBDT = readAmount(payload.amount);
    // Responses carry the currency as `currency` and/or `currency_type`.
    const currency = readString(payload.currency) || readString(payload.currency_type);
    const bankTranId = readString(payload.bank_tran_id);

    // A capture verdict without the fields needed to match it against our
    // record is a malformed response — reject loudly rather than settle.
    const isSuccess = status === "VALID" || status === "VALIDATED";
    if (isSuccess && (!tranId || !Number.isFinite(amountBDT) || amountBDT <= 0 || !currency)) {
        throw gatewayUnavailable();
    }

    return {
        status,
        tranId,
        valId: gatewayValId,
        amountBDT,
        currency,
        ...(bankTranId ? { bankTranId } : {}),
    };
};

// --- Operation 3: transaction query by tran_id (double-charge guard) --------

const queryByTranId = async (tranId: string): Promise<GatewayTransactionQuery> => {
    const { storeId, storePassword, isSandbox } = getCredentials();

    const url =
        `${getBaseUrl(isSandbox)}/validator/api/merchantTransIDvalidationAPI.php` +
        `?tran_id=${encodeURIComponent(tranId)}` +
        `&store_id=${encodeURIComponent(storeId)}` +
        `&store_passwd=${encodeURIComponent(storePassword)}` +
        `&format=json`;

    const payload = await requestJson(url);

    const foundRaw = payload.no_of_trans_found;
    if (typeof foundRaw !== "number" && typeof foundRaw !== "string") {
        throw gatewayUnavailable(); // malformed response
    }
    const foundCount = Number(foundRaw);
    if (!Number.isFinite(foundCount)) {
        throw gatewayUnavailable();
    }
    if (foundCount <= 0) {
        return { found: false }; // no such transaction at the gateway
    }

    // The documented response nests the transaction in `element` (an array);
    // tolerate a single object as well.
    const rawElement = Array.isArray(payload.element) ? payload.element[0] : payload.element;
    if (typeof rawElement !== "object" || rawElement === null || Array.isArray(rawElement)) {
        throw gatewayUnavailable();
    }
    const element = rawElement as Record<string, unknown>;

    // F5: the returned transaction must be THE requested one. A missing or
    // mismatched `tran_id` is an inconclusive/invalid gateway response — it
    // throws (like any malformed response), so no caller can ever apply
    // another transaction's FAILED/EXPIRED/VALID verdict to this record, nor
    // mistake it for proof that no session exists.
    const elementTranId = readString(element.tran_id);
    if (!elementTranId || elementTranId !== tranId) {
        console.error("SSLCommerz transaction query returned a mismatched tran_id");
        throw gatewayUnavailable();
    }

    return {
        found: true,
        status: readString(element.status),
        tranId: elementTranId,
        valId: readString(element.val_id),
        amountBDT: readAmount(element.amount),
        currency: readString(element.currency) || readString(element.currency_type),
    };
};

/**
 * The application-owned adapter behind the common payment-provider
 * interface (AP-15): the payment service only ever sees these three
 * gateway-neutral operations.
 */
export const sslcommerzProvider: PaymentProvider = {
    initSession,
    validateByValId,
    queryByTranId,
};

// ---------------------------------------------------------------------------
// Callback signature (verify_sign / verify_key) — authenticity check for the
// gateway's POST callbacks, especially IPN (review finding F10).
//
// Algorithm verified against SSLCommerz's OFFICIAL Laravel library,
// github.com/sslcommerz/SSLCommerz-Laravel, file
// app/Library/SslCommerz/SslCommerzNotification.php, method
// `SSLCOMMERZ_hash_verify()` (the verify_key/verify_key fields themselves are
// documented in the official developer doc, developer.sslcommerz.com/doc/v4
// IPN parameter table):
//   1. verify_key is a comma-separated list of POST field names;
//   2. collect body[name] for every listed name;
//   3. add entry `store_passwd` = md5(store password);
//   4. sort entries by key ascending (PHP ksort);
//   5. join as `key=value` pairs separated by `&` (no trailing separator);
//   6. md5(joined) must equal verify_sign.
// The store password never leaves this module.
// ---------------------------------------------------------------------------

export type CallbackSignatureResult = "absent" | "valid" | "invalid";

const md5Hex = (value: string): string => createHash("md5").update(value, "utf8").digest("hex");

const constantTimeEquals = (a: string, b: string): boolean => {
    const bufferA = Buffer.from(a, "utf8");
    const bufferB = Buffer.from(b, "utf8");
    if (bufferA.length !== bufferB.length) {
        return false;
    }
    return timingSafeEqual(bufferA, bufferB);
};

/**
 * Verifies an SSLCommerz callback payload signature.
 * - neither field present → "absent" (caller falls back to the conservative
 *   server-to-server confirmation rules; a payload can never mark success
 *   without `validateByValId`);
 * - both present → must match exactly, otherwise "invalid" (reject, no state
 *   change);
 * - one without the other, a listed field missing from the body, or a store
 *   password that is not configured → "invalid" (present but unverifiable is
 *   never accepted).
 */
export const verifyCallbackSignature = (body: Record<string, string>): CallbackSignatureResult => {
    const verifyKey = (body.verify_key ?? "").trim();
    const verifySign = (body.verify_sign ?? "").trim();
    if (!verifyKey && !verifySign) {
        return "absent";
    }
    if (!verifyKey || !verifySign) {
        return "invalid";
    }

    let storePassword: string;
    try {
        storePassword = getCredentials().storePassword;
    } catch {
        return "invalid"; // signature present but cannot be checked → reject
    }

    const names = verifyKey.split(",").map((name) => name.trim()).filter((name) => name.length > 0);
    if (names.length === 0) {
        return "invalid";
    }

    const entries: Record<string, string> = {};
    for (const name of names) {
        const value = body[name];
        if (value === undefined) {
            return "invalid"; // listed field missing → cannot be a genuine payload
        }
        entries[name] = value;
    }
    entries.store_passwd = md5Hex(storePassword);

    const hashString = Object.keys(entries)
        .sort() // PHP ksort — ascending key order (ASCII field names)
        .map((key) => `${key}=${entries[key]}`)
        .join("&");

    const expected = md5Hex(hashString);
    return constantTimeEquals(expected, verifySign.toLowerCase()) ? "valid" : "invalid";
};
