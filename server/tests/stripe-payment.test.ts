import { describe, it, expect, beforeEach, mock, spyOn } from "bun:test";
import Stripe from "stripe";
import { AppError } from "../src/errors/AppError.js";
import { ERROR_CODES } from "../src/constants/errorCodes.js";
import { Payment, type PaymentStatus } from "../src/modules/payment/payment.model.js";

const USER_ID = "6b2f6be67512a22c4bbb9e7d";
const OTHER_USER_ID = "6b2f6be67512a22c4bbb9e7e";
const WEBHOOK_SECRET = "whsec_testsecret1234567890";

interface FakePayment {
    _id: { toString(): string };
    userId: { toString(): string };
    tranId: string;
    amount: number;
    currency: string;
    gateway: "stripe" | "sslcommerz";
    status: PaymentStatus;
    stripeSessionId: string | null;
    providerValidationId: string | null;
    rawCallback: Record<string, unknown> | null;
    createdAt: Date;
    updatedAt: Date;
}

const store: FakePayment[] = [];
let nextId = 1;
let stripeSessionCreateCount = 0;
let beforeCreate: (() => Promise<void>) | null = null;
let createSession: (params: any) => Promise<any> = async () => {
    throw new Error("createSession not configured");
};
let retrieveSession: (id: string) => Promise<any> = async () => {
    throw new Error("retrieveSession not configured");
};

mock.module("../src/config/env.js", () => ({
    default: {
        NODE_ENV: "test",
        WEB_URL: "http://localhost:3000",
        STRIPE: { secretKey: "sk_test_mockkey12345", webhookSecret: WEBHOOK_SECRET },
        SSLCOMMERZ: { isSandbox: undefined, storeId: "", storePassword: "" },
    },
}));

mock.module("../src/config/stripe.js", () => ({
    isStripeConfigured: () => true,
    getStripeClient: () => ({
        checkout: {
            sessions: {
                create: (params: any) => {
                    stripeSessionCreateCount += 1;
                    return createSession(params);
                },
                retrieve: (id: string) => retrieveSession(id),
            },
        },
    }),
    constructStripeEvent: async (rawBody: Buffer | string, signature: string) => {
        const actual = await Stripe.webhooks.generateTestHeaderStringAsync({
            payload: String(rawBody),
            secret: WEBHOOK_SECRET,
        });
        if (actual !== signature) {
            throw new AppError(400, "Invalid Stripe signature", ERROR_CODES.VALIDATION_ERROR);
        }
        return JSON.parse(String(rawBody));
    },
}));

const {
    initContribution,
    processStripeWebhook,
    verifyPayment,
    getActivePaymentGateway,
} = await import("../src/modules/payment/payment.service.js");

const oid = (id: string) => ({ toString: () => id });
const same = (a: unknown, b: unknown): boolean => String(a) === String(b);

const matches = (doc: FakePayment, filter: Record<string, any>): boolean =>
    Object.entries(filter).every(([key, value]) => {
        const actual = (doc as any)[key];
        if (value && typeof value === "object" && !("$in" in value) && !("$ne" in value)) {
            return same(actual, value);
        }
        if (value && typeof value === "object" && "$in" in value) {
            return (value.$in as unknown[]).some((item) => same(item, actual));
        }
        if (value && typeof value === "object" && "$ne" in value) {
            return !same(value.$ne, actual);
        }
        return same(actual, value);
    });

const singleQuery = (doc: FakePayment | null) => ({
    then: (resolve: any, reject: any) => Promise.resolve(doc).then(resolve, reject),
    sort: () => Promise.resolve(doc),
});

const listQuery = (docs: FakePayment[]) => ({
    then: (resolve: any, reject: any) => Promise.resolve(docs).then(resolve, reject),
    sort: () => listQuery(docs),
    skip: (n: number) => listQuery(docs.slice(n)),
    limit: (n: number) => Promise.resolve(docs.slice(0, n)),
});

const installSpies = () => {
    spyOn(Payment, "findOne").mockImplementation(((filter: any) =>
        singleQuery(store.find((doc) => matches(doc, filter)) ?? null)) as any);
    spyOn(Payment, "findById").mockImplementation(((id: any) =>
        Promise.resolve(store.find((doc) => same(doc._id, id)) ?? null)) as any);
    spyOn(Payment, "find").mockImplementation(((filter: any) =>
        listQuery(store.filter((doc) => matches(doc, filter)))) as any);
    spyOn(Payment, "countDocuments").mockImplementation(((filter: any) =>
        Promise.resolve(store.filter((doc) => matches(doc, filter)).length)) as any);
    spyOn(Payment, "create").mockImplementation((async (data: any) => {
        if (beforeCreate) await beforeCreate();
        const doc: FakePayment = {
            _id: oid(`pay_${nextId++}`),
            userId: oid(String(data.userId)),
            tranId: data.tranId,
            amount: data.amount,
            currency: data.currency,
            gateway: data.gateway,
            status: data.status,
            stripeSessionId: data.stripeSessionId ?? null,
            providerValidationId: null,
            rawCallback: null,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        store.push(doc);
        return Promise.resolve(doc);
    }) as any);
    spyOn(Payment, "updateOne").mockImplementation(((filter: any, update: any) => {
        const doc = store.find((d) => matches(d, filter));
        if (!doc) {
            return Promise.resolve({ matchedCount: 0, modifiedCount: 0 });
        }
        Object.assign(doc, update.$set, { updatedAt: new Date() });
        return Promise.resolve({ matchedCount: 1, modifiedCount: 1 });
    }) as any);
};

const addRecord = (overrides: Partial<FakePayment> = {}): FakePayment => {
    const doc: FakePayment = {
        _id: oid(`pay_${nextId++}`),
        userId: oid(USER_ID),
        tranId: "DB-TEST-TRAN-1",
        amount: 2500,
        currency: "BDT",
        gateway: "stripe",
        status: "pending",
        stripeSessionId: "cs_test_TRAN1",
        providerValidationId: null,
        rawCallback: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...overrides,
    };
    store.push(doc);
    return doc;
};

const makeSession = (
    tranId = "DB-TEST-TRAN-1",
    overrides: Record<string, unknown> = {},
): any => ({
    id: `cs_test_${tranId}`,
    object: "checkout.session",
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    amount_total: 2500,
    currency: "bdt",
    client_reference_id: tranId,
    customer_email: "donor@example.com",
    payment_intent: "pi_test_123",
    metadata: { userId: USER_ID, tranId },
    ...overrides,
});

const event = (type: string, session: any): Stripe.Event => ({
    id: `evt_${type}`,
    object: "event",
    type,
    data: { object: session },
} as unknown as Stripe.Event);

const initInput = {
    userId: USER_ID,
    name: "Bloodgroup Test",
    email: "donor@example.com",
    phone: null,
    amountPoisha: 2500,
    currency: "BDT" as const,
};

describe("Stripe payment integration", () => {
    beforeEach(() => {
        store.length = 0;
        nextId = 1;
        stripeSessionCreateCount = 0;
        beforeCreate = null;
        installSpies();
    });

    it("selects Stripe as the active gateway when configured", () => {
        expect(getActivePaymentGateway()).toBe("stripe");
    });

    it("creates a Stripe Checkout Session with BDT poisha amount and authenticated identity", async () => {
        let captured: any = null;
        createSession = async (params) => {
            captured = params;
            return makeSession("DB-NEW", { id: "cs_test_DBNEW", url: "https://checkout.stripe.com/c/pay/cs_test_DBNEW" });
        };

        const result = await initContribution(initInput);
        expect(result.tranId).toMatch(/^DB-/);
        expect(result.gatewayUrl).toBe("https://checkout.stripe.com/c/pay/cs_test_DBNEW");
        expect(captured.mode).toBe("payment");
        expect(captured.customer_email).toBe("donor@example.com");
        expect(captured.line_items[0].price_data.currency).toBe("bdt");
        expect(captured.line_items[0].price_data.unit_amount).toBe(2500);
        expect(captured.client_reference_id).toBe(result.tranId);
        expect(captured.metadata).toEqual({ userId: USER_ID, tranId: result.tranId });
        expect(captured.payment_intent_data.metadata).toEqual({ userId: USER_ID, tranId: result.tranId });
        expect(captured.success_url).toBe(`http://localhost:3000/payment/success?tranId=${result.tranId}`);
        expect(captured.cancel_url).toBe(`http://localhost:3000/payment/cancel?tranId=${result.tranId}`);

        const record = store[0];
        expect(record.gateway).toBe("stripe");
        expect(record.status).toBe("pending");
        expect(record.stripeSessionId).toBe("cs_test_DBNEW");
        expect(record.providerValidationId).toBeNull();
    });

    it("marks success on a paid checkout.session.completed webhook", async () => {
        const record = addRecord();
        const result = await processStripeWebhook(
            event("checkout.session.completed", makeSession(record.tranId, { id: record.stripeSessionId! })),
        );
        expect(result.kind).toBe("success");
        expect(record.status).toBe("success");
        expect(record.stripeSessionId).toBe("cs_test_TRAN1");
        expect(record.providerValidationId).toBeNull();
    });

    it("handles async_payment_succeeded and async_payment_failed events", async () => {
        const a = addRecord({ tranId: "DB-ASYNC-OK", stripeSessionId: "cs_test_DBASYNC-OK" });
        const ok = await processStripeWebhook(
            event("checkout.session.async_payment_succeeded", makeSession("DB-ASYNC-OK", { id: a.stripeSessionId! })),
        );
        expect(ok.kind).toBe("success");
        expect(a.status).toBe("success");

        const b = addRecord({ tranId: "DB-ASYNC-FAIL", stripeSessionId: "cs_test_DBASYNC-FAIL" });
        const failed = await processStripeWebhook(
            event("checkout.session.async_payment_failed", makeSession("DB-ASYNC-FAIL", {
                id: b.stripeSessionId!,
                payment_status: "unpaid",
            })),
        );
        expect(failed.kind).toBe("failed");
        expect(b.status).toBe("failed");
    });

    it("marks expired sessions as canceled without downgrading success", async () => {
        const a = addRecord({ tranId: "DB-EXPIRED", stripeSessionId: "cs_test_DBEXPIRED" });
        const expired = await processStripeWebhook(
            event("checkout.session.expired", makeSession("DB-EXPIRED", {
                id: a.stripeSessionId!,
                status: "expired",
                payment_status: "unpaid",
            })),
        );
        expect(expired.kind).toBe("canceled");
        expect(a.status).toBe("canceled");

        const paid = addRecord({ tranId: "DB-PAID", stripeSessionId: "cs_test_DBPAID", status: "success" });
        const late = await processStripeWebhook(
            event("checkout.session.expired", makeSession("DB-PAID", {
                id: paid.stripeSessionId!,
                status: "expired",
                payment_status: "unpaid",
            })),
        );
        expect(late.kind).toBe("already");
        expect(paid.status).toBe("success");
    });

    it("ignores unrelated event types safely", async () => {
        const result = await processStripeWebhook({
            id: "evt_other",
            object: "event",
            type: "payment_intent.created",
            data: { object: { id: "pi_123" } },
        } as any);
        expect(result.kind).toBe("noop");
    });

    it("is idempotent on duplicate successful webhook delivery", async () => {
        const record = addRecord();
        const session = makeSession(record.tranId, { id: record.stripeSessionId! });
        expect((await processStripeWebhook(event("checkout.session.completed", session))).kind).toBe("success");
        expect((await processStripeWebhook(event("checkout.session.completed", session))).kind).toBe("already");
        expect(record.status).toBe("success");
    });

    it("rejects wrong amount or currency without changing state", async () => {
        const record = addRecord();
        const badAmount = makeSession(record.tranId, { id: record.stripeSessionId!, amount_total: 9999 });
        expect((await processStripeWebhook(event("checkout.session.completed", badAmount))).kind).toBe("mismatch");
        const badCurrency = makeSession(record.tranId, { id: record.stripeSessionId!, currency: "usd" });
        expect((await processStripeWebhook(event("checkout.session.completed", badCurrency))).kind).toBe("mismatch");
        expect(record.status).toBe("pending");
    });

    it("rejects session/payment ownership mismatch", async () => {
        const record = addRecord();
        const foreign = makeSession(record.tranId, {
            id: record.stripeSessionId!,
            metadata: { userId: OTHER_USER_ID, tranId: record.tranId },
        });
        expect((await processStripeWebhook(event("checkout.session.completed", foreign))).kind).toBe("mismatch");
        expect(record.status).toBe("pending");
    });

    it("does not mark an unpaid Checkout Session as successful", async () => {
        const record = addRecord();
        const unpaid = makeSession(record.tranId, {
            id: record.stripeSessionId!,
            payment_status: "unpaid",
            status: "open",
        });
        const result = await processStripeWebhook(event("checkout.session.completed", unpaid));
        expect(result.kind).toBe("invalid");
        expect(record.status).toBe("pending");
    });

    it("handles out-of-order events: success after failed promotes, expired after success never downgrades", async () => {
        const record = addRecord({ status: "failed" });
        const paid = await processStripeWebhook(
            event("checkout.session.completed", makeSession(record.tranId, { id: record.stripeSessionId! })),
        );
        expect(paid.kind).toBe("success");
        expect(record.status).toBe("success");

        const expired = await processStripeWebhook(
            event("checkout.session.expired", makeSession(record.tranId, {
                id: record.stripeSessionId!,
                status: "expired",
                payment_status: "unpaid",
            })),
        );
        expect(expired.kind).toBe("already");
        expect(record.status).toBe("success");
    });

    it("prevents genuine concurrent contribution initiation (single Stripe session)", async () => {
        let releaseSecondCreate!: () => void;
        const firstSessionStarted = new Promise<void>((resolve) => {
            releaseSecondCreate = resolve;
        });
        let createCalls = 0;
        beforeCreate = async () => {
            createCalls += 1;
            // Hold the second insert until the first request reaches Stripe,
            // so both requests pass the initial in-flight check concurrently.
            if (createCalls === 2) await firstSessionStarted;
        };
        createSession = async () => {
            releaseSecondCreate();
            return makeSession("DB-RACE", {
                id: "cs_test_RACE",
                url: "https://checkout.stripe.com/c/pay/cs_test_RACE",
            });
        };

        const settled = await Promise.allSettled([
            initContribution(initInput),
            initContribution(initInput),
        ]);
        const fulfilled = settled.filter((r) => r.status === "fulfilled");
        const rejected = settled.filter((r) => r.status === "rejected");

        expect(fulfilled.length).toBe(1);
        expect(rejected.length).toBe(1);
        expect(stripeSessionCreateCount).toBe(1);
        const error = (rejected[0] as PromiseRejectedResult).reason;
        expect(error).toBeInstanceOf(AppError);
        expect((error as AppError).statusCode).toBe(409);
        expect((error as AppError).code).toBe(ERROR_CODES.DUPLICATE_RESOURCE);
        expect(store.filter((d) => d.status === "pending" || d.status === "initiated").length).toBe(1);
        expect(store.filter((d) => d.status === "canceled").length).toBe(1);
    });

    it("verifies own payment via Stripe API and rejects foreign users (404)", async () => {
        const record = addRecord({ status: "pending" });
        retrieveSession = async (id: string) => {
            expect(id).toBe(record.stripeSessionId);
            return makeSession(record.tranId, { id });
        };
        const verified = await verifyPayment(record.tranId, USER_ID);
        expect(verified.status).toBe("success");
        expect(record.status).toBe("success");

        try {
            await verifyPayment(record.tranId, OTHER_USER_ID);
            throw new Error("foreign verification should have been rejected");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(404);
            expect((error as AppError).code).toBe(ERROR_CODES.NOT_FOUND);
        }
    });

    it("surfaces gateway failures as PAYMENT_GATEWAY_ERROR without opening a second session", async () => {
        createSession = async () => {
            throw new Error("Stripe network down");
        };
        try {
            await initContribution(initInput);
            throw new Error("init should have failed");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(502);
            expect((error as AppError).code).toBe(ERROR_CODES.PAYMENT_GATEWAY_ERROR);
        }
        expect(store.length).toBe(1);
        expect(store[0].status).toBe("initiated");
    });

    it("blocks with 409 conflict and preserves an in-flight historical SSLCommerz record when SSLCommerz is unconfigured", async () => {
        const historical = addRecord({
            gateway: "sslcommerz",
            status: "initiated",
            stripeSessionId: null,
        });

        try {
            await initContribution(initInput);
            throw new Error("init should have been blocked by historical in-flight record");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(409);
            expect((error as AppError).code).toBe(ERROR_CODES.DUPLICATE_RESOURCE);
        }

        expect(stripeSessionCreateCount).toBe(0);
        expect(store.length).toBe(1);
        expect(historical.status).toBe("initiated");
    });

    it("still reconciles an in-flight historical SSLCommerz record when a valid SSLCommerz provider is available", async () => {
        const historical = addRecord({
            gateway: "sslcommerz",
            status: "initiated",
            stripeSessionId: null,
        });

        const sslProvider = {
            initSession: async () => {
                throw new Error("initSession should not be called on sslProvider when Stripe is active");
            },
            validateByValId: async () => {
                throw new Error("validateByValId not expected");
            },
            queryByTranId: async () => ({ found: false }),
        };

        createSession = async (params: any) =>
            makeSession(params.client_reference_id, {
                id: "cs_test_AFTER_SSL",
                url: "https://checkout.stripe.com/c/pay/cs_test_AFTER_SSL",
            });

        const verified = await verifyPayment(historical.tranId, USER_ID, sslProvider);
        expect(verified.status).toBe("canceled");
        expect(historical.status).toBe("canceled");

        const result = await initContribution(initInput);
        expect(result.gatewayUrl).toBe("https://checkout.stripe.com/c/pay/cs_test_AFTER_SSL");
    });
});
