import Stripe from "stripe";
import env from "./env.js";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";

// ---------------------------------------------------------------------------
// Stripe hosted-checkout client (AP-15 fallback now active as the temporary
// primary provider). Credentials are validated by format in config/env.ts and
// remain optional at startup: without them the server still boots and every
// Stripe call fails with the safe PAYMENT_GATEWAY_ERROR envelope. No secret is
// ever logged or exposed to the frontend. SSLCommerz config stays untouched.
// ---------------------------------------------------------------------------

const notConfigured = (): AppError =>
    new AppError(502, "Payment gateway is not configured", ERROR_CODES.PAYMENT_GATEWAY_ERROR);

export const isStripeConfigured = (): boolean =>
    Boolean(env.STRIPE.secretKey && env.STRIPE.webhookSecret);

let client: Stripe | null = null;

export const getStripeClient = (): Stripe => {
    if (!env.STRIPE.secretKey) {
        throw notConfigured();
    }
    if (!client) {
        client = new Stripe(env.STRIPE.secretKey);
    }
    return client;
};

/** Verifies the raw webhook body against STRIPE_WEBHOOK_SECRET (async — Stripe 23's Bun crypto provider is async-only). */
export const constructStripeEvent = async (
    rawBody: Buffer | string,
    signature: string,
): Promise<Stripe.Event> => {
    if (!env.STRIPE.webhookSecret) {
        throw notConfigured();
    }
    try {
        // Static helper: signature verification needs only the webhook secret,
        // no Stripe API key or network call.
        return await Stripe.webhooks.constructEventAsync(rawBody, signature, env.STRIPE.webhookSecret);
    } catch {
        throw new AppError(400, "Invalid Stripe signature", ERROR_CODES.VALIDATION_ERROR);
    }
};

export type StripeCheckoutSession = Stripe.Checkout.Session;
