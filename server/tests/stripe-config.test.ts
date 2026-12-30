import { describe, it, expect, mock, beforeAll } from "bun:test";
import Stripe from "stripe";
import { AppError } from "../src/errors/AppError.js";
import { ERROR_CODES } from "../src/constants/errorCodes.js";

const WEBHOOK_SECRET = "whsec_testsecret1234567890";

mock.module("../src/config/env.js", () => ({
    default: {
        NODE_ENV: "test",
        STRIPE: { secretKey: "sk_test_mockkey12345", webhookSecret: WEBHOOK_SECRET },
        WEB_URL: "http://localhost:3000",
    },
}));

const { constructStripeEvent, isStripeConfigured, getStripeClient } = await import("../src/config/stripe.js");

const payload = JSON.stringify({
    id: "evt_test_123",
    object: "event",
    type: "checkout.session.completed",
    data: { object: { id: "cs_test_123" } },
});

describe("config/stripe.ts — signature verification", () => {
    beforeAll(() => {
        expect(isStripeConfigured()).toBe(true);
        expect(getStripeClient()).toBeInstanceOf(Stripe);
    });

    it("accepts a valid signature computed from the raw body", async () => {
        const signature = await Stripe.webhooks.generateTestHeaderStringAsync({
            payload,
            secret: WEBHOOK_SECRET,
        });
        const event = await constructStripeEvent(Buffer.from(payload, "utf8"), signature);
        expect(event.id).toBe("evt_test_123");
        expect(event.type).toBe("checkout.session.completed");
    });

    it("rejects an invalid signature with the standard 400 validation error", async () => {
        const signature = await Stripe.webhooks.generateTestHeaderStringAsync({
            payload,
            secret: "whsec_wrongsecret1234567890",
        });
        try {
            await constructStripeEvent(Buffer.from(payload, "utf8"), signature);
            throw new Error("should have thrown");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(400);
            expect((error as AppError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
        }
    });

    it("rejects a tampered body even with a valid signature header", async () => {
        const signature = await Stripe.webhooks.generateTestHeaderStringAsync({
            payload,
            secret: WEBHOOK_SECRET,
        });
        const tampered = payload.replace("cs_test_123", "cs_test_EVIL");
        try {
            await constructStripeEvent(Buffer.from(tampered, "utf8"), signature);
            throw new Error("should have thrown");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(400);
        }
    });
});
