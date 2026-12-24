// Temporary verification suite for the payment-module corrections (F1, F2,
// F5, F6, F7, F9, F10, F11). Run:  bun tmp-payment-service.ts
// Uses a mocked PaymentProvider for service tests, a mocked global fetch for
// adapter tests, and the local MongoDB from server/.env for persistence.
// Only records created by this script are cleaned up.

// --- configure SSLCommerz env BEFORE any module import (adapter tests) -----
process.env.SSLCOMMERZ_IS_SANDBOX = "true";
process.env.SSLCOMMERZ_STORE_ID = "testbox";
process.env.SSLCOMMERZ_STORE_PASSWORD = "qwerty123";
process.env.SSLCOMMERZ_SUCCESS_URL = "http://localhost:3000/api/v1/payments/sslcommerz/success";
process.env.SSLCOMMERZ_FAIL_URL = "http://localhost:3000/api/v1/payments/sslcommerz/fail";
process.env.SSLCOMMERZ_CANCEL_URL = "http://localhost:3000/api/v1/payments/sslcommerz/cancel";
process.env.SSLCOMMERZ_IPN_URL = "http://localhost:3000/api/v1/payments/sslcommerz/ipn";

const mongoose = await import("mongoose");
const { Types } = mongoose;
const { Payment } = await import("./src/modules/payment/payment.model.js");
const service = await import("./src/modules/payment/payment.service.js");
const adapter = await import("./src/config/sslcommerz.js");
const { AppError } = await import("./src/errors/AppError.js");
const { ERROR_CODES } = await import("./src/constants/errorCodes.js");
const env = (await import("./src/config/env.js")).default;

type PaymentProvider = service.PaymentProvider;
type GatewayTransactionQuery = service.GatewayTransactionQuery;
type GatewayValidation = service.GatewayValidation;
type InitSessionInput = service.InitSessionInput;

// --- tiny test harness -----------------------------------------------------
let passed = 0;
let failed = 0;
const failures: string[] = [];

const test = async (name: string, fn: () => Promise<void> | void): Promise<void> => {
    try {
        await fn();
        passed++;
        console.log(`  PASS  ${name}`);
    } catch (error) {
        failed++;
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${name}: ${message}`);
        console.log(`  FAIL  ${name} — ${message}`);
    }
};

const assert = (condition: boolean, message: string): void => {
    if (!condition) {
        throw new Error(message);
    }
};

const assertThrowsAppError = async (
    fn: () => Promise<unknown>,
    statusCode: number,
    code: string
): Promise<void> => {
    try {
        await fn();
    } catch (error) {
        assert(error instanceof AppError, `expected AppError, got ${String(error)}`);
        assert(error.statusCode === statusCode, `expected status ${statusCode}, got ${error.statusCode}`);
        assert(error.code === code, `expected code ${code}, got ${error.code}`);
        return;
    }
    throw new Error(`expected AppError(${statusCode}, ${code}) but nothing was thrown`);
};

// --- mock provider ---------------------------------------------------------
interface MockProvider extends PaymentProvider {
    sessions: InitSessionInput[];
    queries: Map<string, GatewayTransactionQuery>;
    validations: Map<string, GatewayValidation>;
    queryError: Error | null;
    validateError: Error | null;
}

const createMockProvider = (): MockProvider => ({
    sessions: [],
    queries: new Map(),
    validations: new Map(),
    queryError: null,
    validateError: null,
    async initSession(input) {
        this.sessions.push(input);
        // A created session EXISTS at the gateway (UNATTEMPTED until the
        // browser attempts it) — queryByTranId must reflect that, otherwise
        // a concurrent reconcile would see a false "confirmed absence".
        this.queries.set(input.tranId, { found: true, status: "UNATTEMPTED", tranId: input.tranId });
        return { gatewayUrl: `https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?SESSIONKEY=mock-${input.tranId}` };
    },
    async validateByValId(valId) {
        if (this.validateError) {
            throw this.validateError;
        }
        const found = this.validations.get(valId);
        if (!found) {
            throw new AppError(502, "Payment gateway is unavailable", ERROR_CODES.PAYMENT_GATEWAY_ERROR);
        }
        return found;
    },
    async queryByTranId(tranId) {
        if (this.queryError) {
            throw this.queryError;
        }
        return this.queries.get(tranId) ?? { found: false };
    },
});

const gatewayError = (): AppError =>
    new AppError(502, "Payment gateway is unavailable", ERROR_CODES.PAYMENT_GATEWAY_ERROR);

const validValidation = (tranId: string, amountPoisha: number, valId = "VAL-1"): GatewayValidation => ({
    status: "VALID",
    tranId,
    valId,
    amountBDT: amountPoisha / 100,
    currency: "BDT",
    bankTranId: "BANK-1",
});

// --- DB helpers ------------------------------------------------------------
const createdUserIds: string[] = [];
const newUserId = (): string => {
    const id = new Types.ObjectId().toString();
    createdUserIds.push(id);
    return id;
};

const initInput = (userId: string, amountPoisha = 100000): service.InitContributionInput => ({
    userId,
    name: "Test Donor",
    email: "donor@example.test",
    phone: null,
    amountPoisha,
    currency: "BDT",
});

const recordsFor = async (userId: string) => Payment.find({ userId: new Types.ObjectId(userId) });

const nonTerminalFor = async (userId: string) =>
    Payment.countDocuments({ userId: new Types.ObjectId(userId), status: { $in: ["initiated", "pending"] } });

const makeRecord = async (
    userId: string,
    status: string,
    amountPoisha = 100000,
    tranId = `DB-${crypto.randomUUID()}`
) => {
    const record = await Payment.create({
        userId,
        amount: amountPoisha,
        currency: "BDT",
        tranId,
        gateway: "sslcommerz",
        status,
    });
    return record;
};

// ===========================================================================
console.log("\n=== A. SSLCommerz adapter (mocked fetch) ===");

const realFetch = globalThis.fetch;
const mockFetch = (handler: (url: string, init?: RequestInit) => Response | Promise<Response>): void => {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) =>
        handler(String(input), init)) as typeof fetch;
};

await test("A1 queryByTranId: matching tran_id → found with fields", async () => {
    mockFetch(() =>
        Response.json({
            no_of_trans_found: 1,
            element: [{ tran_id: "DB-x", status: "PENDING", val_id: "V", amount: "100.00", currency: "BDT" }],
        })
    );
    const result = await adapter.sslcommerzProvider.queryByTranId("DB-x");
    assert(result.found === true, "expected found");
    assert(result.tranId === "DB-x", "expected tranId");
    assert(result.status === "PENDING", "expected status");
});

await test("A2 queryByTranId: MISMATCHED tran_id → throws (never applied to record)", async () => {
    mockFetch(() =>
        Response.json({
            no_of_trans_found: 1,
            element: [{ tran_id: "DB-OTHER", status: "FAILED", amount: "100.00", currency: "BDT" }],
        })
    );
    await assertThrowsAppError(
        () => adapter.sslcommerzProvider.queryByTranId("DB-x"),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
});

await test("A3 queryByTranId: missing tran_id in element → throws", async () => {
    mockFetch(() =>
        Response.json({ no_of_trans_found: 1, element: [{ status: "FAILED", amount: "1.00", currency: "BDT" }] })
    );
    await assertThrowsAppError(
        () => adapter.sslcommerzProvider.queryByTranId("DB-x"),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
});

await test("A4 queryByTranId: malformed responses → throws (inconclusive, not absence)", async () => {
    mockFetch(() => Response.json({ element: [{ tran_id: "DB-x" }] })); // no no_of_trans_found
    await assertThrowsAppError(
        () => adapter.sslcommerzProvider.queryByTranId("DB-x"),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
    mockFetch(() => Response.json({ no_of_trans_found: "garbage", element: [{ tran_id: "DB-x" }] }));
    await assertThrowsAppError(
        () => adapter.sslcommerzProvider.queryByTranId("DB-x"),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
    mockFetch(() => Response.json({ no_of_trans_found: 1 })); // missing element
    await assertThrowsAppError(
        () => adapter.sslcommerzProvider.queryByTranId("DB-x"),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
    mockFetch(() => new Response("not json", { status: 200 }));
    await assertThrowsAppError(
        () => adapter.sslcommerzProvider.queryByTranId("DB-x"),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
    mockFetch(() => new Response("err", { status: 500 }));
    await assertThrowsAppError(
        () => adapter.sslcommerzProvider.queryByTranId("DB-x"),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
});

await test("A5 queryByTranId: explicit no_of_trans_found=0 → {found:false} (confirmed absence)", async () => {
    mockFetch(() => Response.json({ no_of_trans_found: 0 }));
    const result = await adapter.sslcommerzProvider.queryByTranId("DB-x");
    assert(result.found === false, "expected found:false");
});

await test("A6 initSession: valid https URL on approved sandbox host → OK", async () => {
    mockFetch(() =>
        Response.json({
            status: "SUCCESS",
            GatewayPageURL: "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?Q=PAY&SESSIONKEY=abc",
        })
    );
    const session = await adapter.sslcommerzProvider.initSession({
        tranId: "DB-a",
        amountPoisha: 10000,
        currency: "BDT",
        customerName: "N",
        customerEmail: "e@e.test",
        customerPhone: null,
    });
    assert(session.gatewayUrl.startsWith("https://sandbox.sslcommerz.com/"), "expected sandbox host");
});

await test("A7 initSession: non-https / wrong host / empty URL → throws (F6)", async () => {
    mockFetch(() =>
        Response.json({ status: "SUCCESS", GatewayPageURL: "http://sandbox.sslcommerz.com/gw.php?x=1" })
    );
    await assertThrowsAppError(
        () =>
            adapter.sslcommerzProvider.initSession({
                tranId: "DB-a",
                amountPoisha: 10000,
                currency: "BDT",
                customerName: "N",
                customerEmail: "e@e.test",
                customerPhone: null,
            }),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
    mockFetch(() =>
        Response.json({ status: "SUCCESS", GatewayPageURL: "https://evil.example.com/checkout" })
    );
    await assertThrowsAppError(
        () =>
            adapter.sslcommerzProvider.initSession({
                tranId: "DB-a",
                amountPoisha: 10000,
                currency: "BDT",
                customerName: "N",
                customerEmail: "e@e.test",
                customerPhone: null,
            }),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
    mockFetch(() => Response.json({ status: "SUCCESS", GatewayPageURL: "" }));
    await assertThrowsAppError(
        () =>
            adapter.sslcommerzProvider.initSession({
                tranId: "DB-a",
                amountPoisha: 10000,
                currency: "BDT",
                customerName: "N",
                customerEmail: "e@e.test",
                customerPhone: null,
            }),
        502,
        ERROR_CODES.PAYMENT_GATEWAY_ERROR
    );
});

await test("A8 validateByValId: complete VALID parsed; incomplete VALID throws; INVALID passes through", async () => {
    mockFetch(() =>
        Response.json({
            status: "VALID",
            tran_id: "DB-a",
            val_id: "V1",
            amount: "100.00",
            currency: "BDT",
            bank_tran_id: "B1",
        })
    );
    const ok = await adapter.sslcommerzProvider.validateByValId("V1");
    assert(ok.status === "VALID" && ok.tranId === "DB-a" && ok.amountBDT === 100, "parsed incorrectly");

    mockFetch(() => Response.json({ status: "VALID", tran_id: "DB-a", val_id: "V1" })); // no amount/currency
    await assertThrowsAppError(() => adapter.sslcommerzProvider.validateByValId("V1"), 502, ERROR_CODES.PAYMENT_GATEWAY_ERROR);

    mockFetch(() => Response.json({ status: "INVALID_TRANSACTION" }));
    const bad = await adapter.sslcommerzProvider.validateByValId("V1");
    assert(bad.status === "INVALID_TRANSACTION", "expected passthrough verdict");
});

await test("A9 verifyCallbackSignature: absent / valid / tampered / malformed (F10)", async () => {
    // Independent re-implementation of the official algorithm for the fixture.
    const crypto = await import("node:crypto");
    const md5 = (value: string) => crypto.createHash("md5").update(value, "utf8").digest("hex");
    const sign = (body: Record<string, string>, storePassword: string): Record<string, string> => {
        const entries: Record<string, string> = {};
        for (const name of (body.verify_key ?? "").split(",")) {
            entries[name] = body[name];
        }
        entries.store_passwd = md5(storePassword);
        const joined = Object.keys(entries)
            .sort()
            .map((key) => `${key}=${entries[key]}`)
            .join("&");
        return { ...body, verify_sign: md5(joined) };
    };

    const base = {
        status: "VALID",
        tran_id: "DB-a",
        val_id: "V1",
        amount: "100.00",
        currency: "BDT",
        verify_key: "amount,currency,status,tran_id,val_id",
    };
    assert(adapter.verifyCallbackSignature({ status: "VALID" }) === "absent", "no pair → absent");

    const genuine = sign(base, "qwerty123");
    assert(adapter.verifyCallbackSignature(genuine) === "valid", "correct signature must verify");

    const tampered = { ...genuine, amount: "999999.00" };
    assert(adapter.verifyCallbackSignature(tampered) === "invalid", "tampered value must be invalid");

    const wrongKey = { ...genuine, verify_key: "amount,currency,status,tran_id" }; // drops val_id from list
    assert(adapter.verifyCallbackSignature(wrongKey) === "invalid", "re-signed with fewer keys → invalid");

    const missingField = {
        ...sign({ ...base, verify_key: "amount,currency,status,tran_id,val_id,nonexistent" }, "qwerty123"),
    };
    delete missingField.nonexistent;
    assert(adapter.verifyCallbackSignature(missingField) === "invalid", "missing listed field → invalid");

    assert(adapter.verifyCallbackSignature({ verify_sign: "abc" }) === "invalid", "sign without key → invalid");
    assert(adapter.verifyCallbackSignature({ verify_key: "a,b" }) === "invalid", "key without sign → invalid");

    const wrongPassword = sign(base, "not-the-password");
    assert(adapter.verifyCallbackSignature(wrongPassword) === "invalid", "wrong password → invalid");
});

globalThis.fetch = realFetch;

// ===========================================================================
console.log("\n=== B. Payment service (mocked provider + local MongoDB) ===");

await mongoose.connect(env.DATABASE_URL);

// Pre-flight: report existing conflicting records (never modify them).
const existingConflicts = await Payment.aggregate([
    { $match: { status: { $in: ["initiated", "pending"] } } },
    { $group: { _id: { userId: "$userId", status: "$status" }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
]);
console.log(
    existingConflicts.length === 0
        ? "  INFO  no existing conflicting in-flight records — partial unique indexes can be built safely"
        : `  WARN  ${existingConflicts.length} existing conflicting in-flight group(s) found (reported, not modified)`
);
await Payment.init(); // build indexes (throws if conflicts exist)
console.log("  INFO  payment indexes ensured");

await test("B1 init happy path → pending record + gatewayUrl", async () => {
    const userId = newUserId();
    const provider = createMockProvider();
    const result = await service.initContribution(initInput(userId), provider);
    assert(result.gatewayUrl.includes("sandbox.sslcommerz.com"), "expected gateway url");
    const records = await recordsFor(userId);
    assert(records.length === 1, `expected 1 record, got ${records.length}`);
    assert(records[0].status === "pending", `expected pending, got ${records[0].status}`);
    assert(provider.sessions.length === 1, "expected 1 session");
    assert(records[0].tranId === result.tranId, "tranId must match the record");
});

await test("B2 F2 reconcile blocked (gateway PENDING) → init refuses with 409, no new record", async () => {
    const userId = newUserId();
    const first = await makeRecord(userId, "pending");
    const provider = createMockProvider();
    provider.queries.set(first.tranId, { found: true, status: "PENDING", tranId: first.tranId });
    await assertThrowsAppError(() => service.initContribution(initInput(userId), provider), 409, ERROR_CODES.DUPLICATE_RESOURCE);
    const records = await recordsFor(userId);
    assert(records.length === 1, "no new record may be created");
    assert(records[0].status === "pending", "existing record unchanged");
    assert(provider.sessions.length === 0, "no session may be opened");
});

await test("B3 F2 reconciliation VALIDATION REJECTED → blocked (409), record NOT settled, no new record", async () => {
    const userId = newUserId();
    const first = await makeRecord(userId, "pending", 100000); // 1000.00 BDT
    const provider = createMockProvider();
    provider.queries.set(first.tranId, {
        found: true,
        status: "VALID",
        tranId: first.tranId,
        valId: "VAL-BAD",
        amountBDT: 100000,
        currency: "BDT",
    });
    provider.validations.set("VAL-BAD", {
        status: "VALID",
        tranId: first.tranId,
        valId: "VAL-BAD",
        amountBDT: 55.55, // does not match the record → rejected
        currency: "BDT",
    });
    await assertThrowsAppError(() => service.initContribution(initInput(userId), provider), 409, ERROR_CODES.DUPLICATE_RESOURCE);
    const records = await recordsFor(userId);
    assert(records.length === 1, "no new record");
    assert(records[0].status === "pending", "rejected validation must NOT settle the record");
    assert(provider.sessions.length === 0, "no session may be opened");
});

await test("B4 inconclusive gateway (query throws) → init aborts 502, no new record", async () => {
    const userId = newUserId();
    await makeRecord(userId, "pending");
    const provider = createMockProvider();
    provider.queryError = gatewayError();
    await assertThrowsAppError(() => service.initContribution(initInput(userId), provider), 502, ERROR_CODES.PAYMENT_GATEWAY_ERROR);
    const records = await recordsFor(userId);
    assert(records.length === 1, "inconclusive response must never create a second record");
    assert(provider.sessions.length === 0, "no session may be opened");
});

await test("B5 confirmed absence (no session) → canceled, new init allowed", async () => {
    const userId = newUserId();
    await makeRecord(userId, "initiated");
    const provider = createMockProvider();
    const result = await service.initContribution(initInput(userId), provider);
    assert(result.gatewayUrl.length > 0, "new session expected");
    const records = await recordsFor(userId);
    assert(records.length === 2, "old + new record expected");
    const statuses = records.map((r) => r.status).sort();
    assert(statuses.join(",") === "canceled,pending", `expected canceled+pending, got ${statuses.join(",")}`);
});

await test("B6 gateway-confirmed FAILED → failed, new init allowed", async () => {
    const userId = newUserId();
    const old = await makeRecord(userId, "pending");
    const provider = createMockProvider();
    provider.queries.set(old.tranId, { found: true, status: "FAILED", tranId: old.tranId });
    const result = await service.initContribution(initInput(userId), provider);
    assert(result.tranId !== old.tranId, "new tranId expected");
    const fresh = await Payment.findById(old._id);
    assert(fresh?.status === "failed", `expected failed, got ${fresh?.status}`);
});

await test("B7 lost callback: gateway VALID → reconciled to success, new init allowed", async () => {
    const userId = newUserId();
    const old = await makeRecord(userId, "pending", 50000);
    const provider = createMockProvider();
    provider.queries.set(old.tranId, {
        found: true,
        status: "VALID",
        tranId: old.tranId,
        valId: "VAL-LOST",
        amountBDT: 500,
        currency: "BDT",
    });
    provider.validations.set("VAL-LOST", validValidation(old.tranId, 50000, "VAL-LOST"));
    await service.initContribution(initInput(userId), provider);
    const fresh = await Payment.findById(old._id);
    assert(fresh?.status === "success", `expected success, got ${fresh?.status}`);
    assert(fresh?.providerValidationId === "VAL-LOST", "providerValidationId must be stored");
});

await test("B8 F1 CONCURRENCY: 8 simultaneous inits → at most one payable session", async () => {
    for (let round = 0; round < 5; round++) {
        const userId = newUserId();
        const provider = createMockProvider();
        const results = await Promise.allSettled(
            Array.from({ length: 8 }, () => service.initContribution(initInput(userId), provider))
        );
        const fulfilled = results.filter((r) => r.status === "fulfilled");
        const rejected = results.filter((r) => r.status === "rejected");
        assert(fulfilled.length <= 1, `round ${round}: ${fulfilled.length} successes — at most 1 allowed`);
        for (const r of rejected) {
            const error = (r as PromiseRejectedResult).reason;
            assert(
                error instanceof AppError &&
                    error.statusCode === 409 &&
                    error.code === ERROR_CODES.DUPLICATE_RESOURCE,
                `round ${round}: rejection must be the safe 409 conflict, got ${String(error)}`
            );
        }
        const nonTerminal = await nonTerminalFor(userId);
        assert(nonTerminal <= 1, `round ${round}: ${nonTerminal} non-terminal records — at most 1 allowed`);
        const records = await recordsFor(userId);
        const pendingRecords = records.filter((r) => r.status === "pending");
        assert(
            pendingRecords.length === fulfilled.length,
            `round ${round}: ${pendingRecords.length} pending vs ${fulfilled.length} fulfilled — every fulfilled init must own its pending record`
        );
        for (const r of fulfilled) {
            const value = (r as PromiseFulfilledResult<service.InitContributionResult>).value;
            const record = await Payment.findOne({ tranId: value.tranId });
            assert(record?.status === "pending", `round ${round}: fulfilled record must be pending`);
        }
        await Payment.deleteMany({ userId: new Types.ObjectId(userId) });
    }
});

await test("B9 different users initiate independently (concurrently)", async () => {
    const userA = newUserId();
    const userB = newUserId();
    const provider = createMockProvider();
    const [a, b] = await Promise.all([
        service.initContribution(initInput(userA), provider),
        service.initContribution(initInput(userB), provider),
    ]);
    assert(a.tranId !== b.tranId, "distinct tranIds");
    assert((await nonTerminalFor(userA)) === 1, "user A has its session");
    assert((await nonTerminalFor(userB)) === 1, "user B has its session");
});

await test("B10 F10/F11 cancel: payable & unknown statuses NEVER cancel; dead facts do", async () => {
    const provider = createMockProvider();

    // Still payable → noop, stays pending (F10).
    const pay1 = await makeRecord(newUserId(), "pending");
    provider.queries.set(pay1.tranId, { found: true, status: "UNATTEMPTED", tranId: pay1.tranId });
    let result = await service.processCancel(pay1.tranId, provider);
    assert(result.kind === "noop", `UNATTEMPTED → expected noop, got ${result.kind}`);
    assert((await Payment.findById(pay1._id))?.status === "pending", "must stay pending");

    const pay2 = await makeRecord(newUserId(), "pending");
    provider.queries.set(pay2.tranId, { found: true, status: "PENDING", tranId: pay2.tranId });
    result = await service.processCancel(pay2.tranId, provider);
    assert(result.kind === "noop", `PENDING → expected noop, got ${result.kind}`);
    assert((await Payment.findById(pay2._id))?.status === "pending", "must stay pending");

    // Unknown / empty status → noop (F11).
    const unknown = await makeRecord(newUserId(), "pending");
    provider.queries.set(unknown.tranId, { found: true, status: "", tranId: unknown.tranId });
    result = await service.processCancel(unknown.tranId, provider);
    assert(result.kind === "noop", `empty status → expected noop, got ${result.kind}`);
    assert((await Payment.findById(unknown._id))?.status === "pending", "must stay pending");

    const weird = await makeRecord(newUserId(), "pending");
    provider.queries.set(weird.tranId, { found: true, status: "SOMETHING_NEW", tranId: weird.tranId });
    result = await service.processCancel(weird.tranId, provider);
    assert(result.kind === "noop", `unknown status → expected noop, got ${result.kind}`);
    assert((await Payment.findById(weird._id))?.status === "pending", "must stay pending");

    // Gateway-confirmed dead facts → finalized (safe for anyone to trigger).
    const noSession = await makeRecord(newUserId(), "pending");
    provider.queries.set(noSession.tranId, { found: false });
    result = await service.processCancel(noSession.tranId, provider);
    assert(result.kind === "canceled", `no session → expected canceled, got ${result.kind}`);

    const expired = await makeRecord(newUserId(), "pending");
    provider.queries.set(expired.tranId, { found: true, status: "EXPIRED", tranId: expired.tranId });
    result = await service.processCancel(expired.tranId, provider);
    assert(result.kind === "canceled", `EXPIRED → expected canceled, got ${result.kind}`);

    const cancelled = await makeRecord(newUserId(), "pending");
    provider.queries.set(cancelled.tranId, { found: true, status: "CANCELLED", tranId: cancelled.tranId });
    result = await service.processCancel(cancelled.tranId, provider);
    assert(result.kind === "canceled", `CANCELLED → expected canceled, got ${result.kind}`);

    const failedDead = await makeRecord(newUserId(), "pending");
    provider.queries.set(failedDead.tranId, { found: true, status: "FAILED", tranId: failedDead.tranId });
    result = await service.processCancel(failedDead.tranId, provider);
    assert(result.kind === "failed", `FAILED → expected failed, got ${result.kind}`);
    assert((await Payment.findById(failedDead._id))?.status === "failed", "record must be failed");
});

await test("B11 F10 forged fail/cancel with payable gateway → no state change", async () => {
    const provider = createMockProvider();
    const userId = newUserId();
    const record = await makeRecord(userId, "pending");
    provider.queries.set(record.tranId, { found: true, status: "PENDING", tranId: record.tranId });

    const failResult = await service.processFail(record.tranId, provider);
    assert(failResult.kind === "noop", `forged fail → expected noop, got ${failResult.kind}`);
    const cancelResult = await service.processCancel(record.tranId, provider);
    assert(cancelResult.kind === "noop", `forged cancel → expected noop, got ${cancelResult.kind}`);
    assert((await Payment.findById(record._id))?.status === "pending", "must stay pending");

    // Gateway down during confirmation → nothing changes. (Separate user:
    // one non-terminal record per user is exactly what F1 enforces.)
    const record2 = await makeRecord(newUserId(), "pending");
    provider.queryError = gatewayError();
    const offline = await service.processCancel(record2.tranId, provider);
    assert(offline.kind === "noop", `gateway down → expected noop, got ${offline.kind}`);
    assert((await Payment.findById(record2._id))?.status === "pending", "must stay pending");
    provider.queryError = null;
});

await test("B12 F9 late capture: canceled record + verified VALID → promoted to success", async () => {
    const userId = newUserId();
    const record = await makeRecord(userId, "canceled", 75000);
    const provider = createMockProvider();
    provider.validations.set("VAL-LATE", validValidation(record.tranId, 75000, "VAL-LATE"));

    const result = await service.processSuccessByValId("VAL-LATE", provider);
    assert(result.kind === "success", `expected success, got ${result.kind}`);
    const fresh = await Payment.findById(record._id);
    assert(fresh?.status === "success", `expected success, got ${fresh?.status}`);
    assert(fresh?.providerValidationId === "VAL-LATE", "providerValidationId stored");

    // Idempotent replay → no change, totals count once.
    const replay = await service.processSuccessByValId("VAL-LATE", provider);
    assert(replay.kind === "already", `replay → expected already, got ${replay.kind}`);
    const totals = await service.getFundingTotals();
    const own = await Payment.find({ userId: new Types.ObjectId(userId) });
    const successCount = own.filter((r) => r.status === "success").length;
    assert(successCount === 1, "exactly one success record");
    assert(
        own.filter((r) => r.status === "success").reduce((sum, r) => sum + r.amount, 0) === 75000,
        "amount counted once"
    );
    assert(totals.currency === "BDT", "totals shape");
});

await test("B13 F9 late capture behind a fail/cancel callback + success cannot be downgraded", async () => {
    const provider = createMockProvider();

    // failed record, fail callback, gateway now shows a capture → promoted.
    const failed = await makeRecord(newUserId(), "failed", 20000);
    provider.queries.set(failed.tranId, {
        found: true,
        status: "VALID",
        tranId: failed.tranId,
        valId: "VAL-BEHIND-FAIL",
        amountBDT: 200,
        currency: "BDT",
    });
    provider.validations.set("VAL-BEHIND-FAIL", validValidation(failed.tranId, 20000, "VAL-BEHIND-FAIL"));
    let result = await service.processFail(failed.tranId, provider);
    assert(result.kind === "success", `fail behind capture → expected success, got ${result.kind}`);
    assert((await Payment.findById(failed._id))?.status === "success", "promoted");

    // canceled record, cancel callback, gateway capture → promoted.
    const canceled = await makeRecord(newUserId(), "canceled", 30000);
    provider.queries.set(canceled.tranId, {
        found: true,
        status: "VALID",
        tranId: canceled.tranId,
        valId: "VAL-BEHIND-CANCEL",
        amountBDT: 300,
        currency: "BDT",
    });
    provider.validations.set("VAL-BEHIND-CANCEL", validValidation(canceled.tranId, 30000, "VAL-BEHIND-CANCEL"));
    result = await service.processCancel(canceled.tranId, provider);
    assert(result.kind === "success", `cancel behind capture → expected success, got ${result.kind}`);

    // success record: late fail/cancel NEVER downgrades it.
    const success = await makeRecord(newUserId(), "success", 10000);
    provider.queries.set(success.tranId, { found: true, status: "FAILED", tranId: success.tranId });
    result = await service.processFail(success.tranId, provider);
    assert(result.kind === "already", `late fail on success → expected already, got ${result.kind}`);
    result = await service.processCancel(success.tranId, provider);
    assert(result.kind === "already", `late cancel on success → expected already, got ${result.kind}`);
    assert((await Payment.findById(success._id))?.status === "success", "success must remain success");
});

await test("B14 F11 fail callback: unknown/payable statuses never fail a record", async () => {
    const provider = createMockProvider();
    const record = await makeRecord(newUserId(), "pending");
    provider.queries.set(record.tranId, { found: true, status: "", tranId: record.tranId });
    let result = await service.processFail(record.tranId, provider);
    assert(result.kind === "noop", `empty → expected noop, got ${result.kind}`);

    provider.queries.set(record.tranId, { found: true, status: "UNATTEMPTED", tranId: record.tranId });
    result = await service.processFail(record.tranId, provider);
    assert(result.kind === "noop", `UNATTEMPTED → expected noop, got ${result.kind}`);

    provider.queries.set(record.tranId, { found: true, status: "FUTURE_STATUS", tranId: record.tranId });
    result = await service.processFail(record.tranId, provider);
    assert(result.kind === "noop", `unknown → expected noop, got ${result.kind}`);
    assert((await Payment.findById(record._id))?.status === "pending", "must stay pending");
});

await test("B15 IPN dispatch: VALID settles, duplicates idempotent, UNATTEMPTED/PENDING/unknown safe", async () => {
    const provider = createMockProvider();
    const userId = newUserId();
    const record = await makeRecord(userId, "pending", 40000);
    provider.validations.set("VAL-IPN", validValidation(record.tranId, 40000, "VAL-IPN"));

    let result = await service.processIpn(
        { status: "VALID", val_id: "VAL-IPN", tran_id: record.tranId },
        provider
    );
    assert(result.kind === "success", `IPN VALID → expected success, got ${result.kind}`);
    result = await service.processIpn(
        { status: "VALID", val_id: "VAL-IPN", tran_id: record.tranId },
        provider
    );
    assert(result.kind === "already", `duplicate IPN → expected already, got ${result.kind}`);
    const after = await Payment.findById(record._id);
    assert(after?.status === "success", "still success");
    const own = await Payment.find({ userId: new Types.ObjectId(userId) });
    assert(own.filter((r) => r.status === "success").length === 1, "counted once");

    // UNATTEMPTED IPN must NOT cancel a payable session (F11/F10).
    const payable = await makeRecord(userId, "pending");
    provider.queries.set(payable.tranId, { found: true, status: "UNATTEMPTED", tranId: payable.tranId });
    result = await service.processIpn({ status: "UNATTEMPTED", tran_id: payable.tranId }, provider);
    assert(result.kind === "noop", `IPN UNATTEMPTED → expected noop, got ${result.kind}`);
    assert((await Payment.findById(payable._id))?.status === "pending", "must stay pending");

    // PENDING IPN → noop; unknown status → 400; VALID without val_id → 400.
    result = await service.processIpn({ status: "PENDING", tran_id: payable.tranId }, provider);
    assert(result.kind === "noop", `IPN PENDING → expected noop, got ${result.kind}`);
    await assertThrowsAppError(
        () => service.processIpn({ status: "WEIRD_STATUS", tran_id: payable.tranId }, provider),
        400,
        ERROR_CODES.VALIDATION_ERROR
    );
    await assertThrowsAppError(
        () => service.processIpn({ status: "VALID" }, provider),
        400,
        ERROR_CODES.VALIDATION_ERROR
    );
    assert((await Payment.findById(payable._id))?.status === "pending", "still pending after bad IPNs");
});

await test("B16 F7 success without provider validation id → rejected, never marked paid", async () => {
    const provider = createMockProvider();
    const userId = newUserId();
    const record = await makeRecord(userId, "pending", 10000);
    const validation: GatewayValidation = {
        status: "VALID",
        tranId: record.tranId,
        valId: "", // missing provider validation id
        amountBDT: 100,
        currency: "BDT",
    };
    provider.validations.set("VAL-NOID", validation);
    const result = await service.processSuccessByValId("VAL-NOID", provider);
    assert(result.kind === "mismatch", `expected mismatch, got ${result.kind}`);
    const fresh = await Payment.findById(record._id);
    assert(fresh?.status === "pending", "must not be marked paid");
    assert(fresh?.providerValidationId == null, "no validation id may be stored");

    // Reconcile path: the gateway claims a capture (VALID) but provides no
    // validation id → blocked (409), the record is NOT settled and no new
    // record/session may be created. (Reuses `record` — F1 allows only one
    // non-terminal record per user, which is what is being asserted.)
    const provider2 = createMockProvider();
    provider2.queries.set(record.tranId, { found: true, status: "VALID", tranId: record.tranId });
    await assertThrowsAppError(() => service.initContribution(initInput(userId), provider2), 409, ERROR_CODES.DUPLICATE_RESOURCE);
    assert((await Payment.findById(record._id))?.status === "pending", "must stay pending");
    assert(provider2.sessions.length === 0, "no session may be opened");
});

await test("B17 mismatched validation (wrong reference/amount/currency) never changes state", async () => {
    const provider = createMockProvider();
    const userId = newUserId();
    const record = await makeRecord(userId, "pending", 10000);

    provider.validations.set("VAL-WRONG-REF", validValidation("DB-someone-else", 10000, "VAL-WRONG-REF"));
    let result = await service.processSuccessByValId("VAL-WRONG-REF", provider);
    assert(result.kind === "not_found", `wrong ref → expected not_found, got ${result.kind}`);

    provider.validations.set("VAL-WRONG-AMT", validValidation(record.tranId, 999999, "VAL-WRONG-AMT"));
    result = await service.processSuccessByValId("VAL-WRONG-AMT", provider);
    assert(result.kind === "mismatch", `wrong amount → expected mismatch, got ${result.kind}`);

    provider.validations.set("VAL-WRONG-CUR", {
        status: "VALID",
        tranId: record.tranId,
        valId: "VAL-WRONG-CUR",
        amountBDT: 100,
        currency: "USD",
    });
    result = await service.processSuccessByValId("VAL-WRONG-CUR", provider);
    assert(result.kind === "mismatch", `wrong currency → expected mismatch, got ${result.kind}`);

    assert((await Payment.findById(record._id))?.status === "pending", "record unchanged");
});

await test("B18 verifyPayment: gateway outage returns stored status unchanged", async () => {
    const userId = newUserId();
    const record = await makeRecord(userId, "pending");
    const provider = createMockProvider();
    provider.queryError = gatewayError();
    const summary = await service.verifyPayment(record.tranId, userId, provider);
    assert(summary.status === "pending", `expected pending, got ${summary.status}`);
    assert((await Payment.findById(record._id))?.status === "pending", "record unchanged");

    // Self-scoping: another user's tranId → 404.
    const otherUser = newUserId();
    await assertThrowsAppError(() => service.verifyPayment(record.tranId, otherUser, provider), 404, ERROR_CODES.NOT_FOUND);
});

await test("B19 funding totals: success only, promotion counted exactly once", async () => {
    const userId = newUserId();
    await makeRecord(userId, "success", 1000);
    await makeRecord(userId, "failed", 2000);
    await makeRecord(userId, "canceled", 4000);
    await makeRecord(userId, "pending", 8000);
    const before = await service.getFundingTotals();
    const own = await Payment.find({ userId: new Types.ObjectId(userId) });
    const ownSuccess = own.filter((r) => r.status === "success").reduce((s, r) => s + r.amount, 0);
    assert(before.successCount >= 1 && before.totalAmountPoisha >= ownSuccess, "totals aggregate success only");

    // Promote the canceled record → totals grow by exactly its amount, once.
    const canceled = own.find((r) => r.status === "canceled")!;
    const provider = createMockProvider();
    provider.validations.set("VAL-TOT", validValidation(canceled.tranId, canceled.amount, "VAL-TOT"));
    await service.processSuccessByValId("VAL-TOT", provider);
    await service.processSuccessByValId("VAL-TOT", provider); // replay
    const after = await service.getFundingTotals();
    assert(
        after.totalAmountPoisha === before.totalAmountPoisha + canceled.amount,
        `expected +${canceled.amount}, got ${after.totalAmountPoisha - before.totalAmountPoisha}`
    );
    assert(after.successCount === before.successCount + 1, "exactly one more success");
});

// --- cleanup: ONLY records created by this script --------------------------
await Payment.deleteMany({ userId: { $in: createdUserIds.map((id) => new Types.ObjectId(id)) } });
const leftover = await Payment.countDocuments({ userId: { $in: createdUserIds.map((id) => new Types.ObjectId(id)) } });
assert(leftover === 0, `cleanup incomplete: ${leftover} records left`);
console.log("\n  INFO  cleanup complete — only script-created records were removed");

await mongoose.disconnect();

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
    for (const failure of failures) {
        console.log(`  - ${failure}`);
    }
    process.exit(1);
}
