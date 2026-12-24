// Temporary HTTP verification suite for the payment-module corrections.
// Run:  bun tmp-payment-http.ts
// Requires the dev servers:  server → http://localhost:8080  (bun run dev)
//                            client → http://localhost:3000  (bun run dev, Better Auth)
// Real HTTP against Express + real MongoDB + real Better Auth sessions.
// SSLCommerz credentials are EMPTY in server/.env, so every gateway call is
// "unconfigured" (502 PAYMENT_GATEWAY_ERROR) — no live gateway is contacted
// and none is claimed. Only records created by this script are cleaned up.

const API = "http://localhost:8080/api/v1";
const AUTH = "http://localhost:3000/api/auth";
const ORIGIN = "http://localhost:3000";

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

interface HttpResult {
    status: number;
    body: any;
    location: string | null;
}

const call = async (
    method: string,
    url: string,
    options: { token?: string; json?: unknown; form?: Record<string, string> } = {}
): Promise<HttpResult> => {
    const headers: Record<string, string> = {};
    if (options.token) {
        headers.authorization = `Bearer ${options.token}`;
    }
    let body: string | undefined;
    if (options.json !== undefined) {
        headers["content-type"] = "application/json";
        body = JSON.stringify(options.json);
    } else if (options.form !== undefined) {
        headers["content-type"] = "application/x-www-form-urlencoded";
        body = new URLSearchParams(options.form).toString();
    }
    const response = await fetch(url, { method, headers, body, redirect: "manual" });
    const text = await response.text();
    let parsed: unknown = null;
    try {
        parsed = text ? JSON.parse(text) : null;
    } catch {
        parsed = null;
    }
    return {
        status: response.status,
        body: parsed as any,
        location: response.headers.get("location"),
    };
};

const expectStatus = (result: HttpResult, expected: number): void => {
    assert(
        result.status === expected,
        `expected HTTP ${expected}, got ${result.status} — ${JSON.stringify(result.body)?.slice(0, 300)}`
    );
};

const expectError = (result: HttpResult, expectedStatus: number, expectedCode: string): void => {
    expectStatus(result, expectedStatus);
    assert(result.body?.success === false, `expected error envelope, got ${JSON.stringify(result.body)}`);
    assert(
        result.body?.error?.code === expectedCode,
        `expected code ${expectedCode}, got ${result.body?.error?.code}`
    );
};

const expectOk = (result: HttpResult, expectedStatus = 200): void => {
    expectStatus(result, expectedStatus);
    assert(result.body?.success === true, `expected success envelope, got ${JSON.stringify(result.body)}`);
};

// --- Better Auth helpers ----------------------------------------------------
const collectCookies = (response: Response): string[] => {
    const getter = (response.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    if (typeof getter === "function") {
        return getter.call(response.headers);
    }
    const single = response.headers.get("set-cookie");
    return single ? [single] : [];
};

interface TestUser {
    id: string;
    email: string;
    token: string;
    role: string;
}

const testUserIds: string[] = [];
const testEmails: string[] = [];

const registerUser = async (label: string): Promise<TestUser> => {
    const email = `pay-http-${label}-${Date.now()}-${Math.floor(Math.random() * 100000)}@example.test`;
    const password = "HttpTest!pass123";
    testEmails.push(email);

    const signUp = await fetch(`${AUTH}/sign-up/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify({
            email,
            password,
            name: `HTTP Test ${label}`,
            district: "Dhaka",
            upazila: "Savar",
        }),
        redirect: "manual",
    });
    assert(signUp.status === 200 || signUp.status === 201, `sign-up failed: ${signUp.status} ${(await signUp.text()).slice(0, 300)}`);
    let cookies = collectCookies(signUp);

    // Ensure a session cookie exists (sign-up normally sets one; sign-in as fallback).
    if (cookies.length === 0) {
        const signIn = await fetch(`${AUTH}/sign-in/email`, {
            method: "POST",
            headers: { "content-type": "application/json", origin: ORIGIN },
            body: JSON.stringify({ email, password }),
            redirect: "manual",
        });
        assert(signIn.ok, `sign-in failed: ${signIn.status}`);
        cookies = collectCookies(signIn);
    }
    assert(cookies.length > 0, "no session cookie from Better Auth");

    // Mint the JWT the Express API verifies (Better Auth jwt plugin).
    const tokenResponse = await fetch(`${AUTH}/token`, { headers: { cookie: cookies.join("; ") } });
    assert(tokenResponse.ok, `token endpoint failed: ${tokenResponse.status}`);
    const tokenBody = (await tokenResponse.json()) as { token?: string };
    assert(typeof tokenBody.token === "string" && tokenBody.token.length > 0, "no JWT returned");

    // Real user id from the shared users collection (Better Auth owns it).
    const user = await usersCollection.findOne({ email });
    assert(user !== null, `user ${email} not found after sign-up`);
    const id = String(user!._id);
    testUserIds.push(id);

    return { id, email, token: tokenBody.token as string, role: String(user!.role ?? "donor") };
};

const setRole = async (email: string, role: string): Promise<void> => {
    const result = await usersCollection.updateOne({ email }, { $set: { role } });
    assert(result.matchedCount === 1, `could not promote ${email} to ${role}`);
};

// --- setup ------------------------------------------------------------------
const mongooseModule = await import("mongoose");
const mongoose: typeof mongooseModule.default = mongooseModule.default ?? (mongooseModule as typeof mongooseModule.default);
const { Payment } = await import("./src/modules/payment/payment.model.js");
const env = (await import("./src/config/env.js")).default;
const { ERROR_CODES } = await import("./src/constants/errorCodes.js");

await mongoose.connect(env.DATABASE_URL);
const db = mongoose.connection;
const usersCollection = db.collection("users");

const waitFor = async (label: string, probe: () => Promise<boolean>, timeoutMs: number): Promise<void> => {
    const start = Date.now();
    for (;;) {
        try {
            if (await probe()) {
                return;
            }
        } catch {
            // keep waiting
        }
        if (Date.now() - start > timeoutMs) {
            throw new Error(`${label} not reachable after ${timeoutMs}ms`);
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
    }
};

console.log("\n=== Waiting for servers ===");
await waitFor(
    "Express API",
    async () => (await call("GET", `${API}/health`)).status === 200,
    60000
);
console.log("  INFO  Express API ready (:8080)");
await waitFor(
    "Better Auth (client)",
    async () => {
        const response = await fetch(`${AUTH}/get-session`);
        return response.status === 200;
    },
    120000
);
console.log("  INFO  Better Auth ready (:3000)");

console.log("\n=== Registering test users ===");
const donor = await registerUser("donor");
const volunteer = await registerUser("volunteer");
const admin = await registerUser("admin");
const identityUser = await registerUser("identity");
const concurrentUser = await registerUser("concurrent");
const multiUserA = await registerUser("multi-a");
const multiUserB = await registerUser("multi-b");
await setRole(volunteer.email, "volunteer");
await setRole(admin.email, "admin");
volunteer.role = "volunteer";
admin.role = "admin";
console.log(`  INFO  ${testUserIds.length} test users registered (donor, volunteer, admin, + fixtures)`);

// ===========================================================================
console.log("\n=== C. Authentication & authorization (payment routes) ===");

await test("C1 guest POST /payments/init → 401", async () => {
    expectError(await call("POST", `${API}/payments/init`, { json: { amount: 10000, currency: "BDT" } }), 401, ERROR_CODES.AUTH_UNAUTHORIZED);
});

await test("C2 guest GET /payments/me → 401", async () => {
    expectError(await call("GET", `${API}/payments/me`), 401, ERROR_CODES.AUTH_UNAUTHORIZED);
});

await test("C3 guest GET /payments (admin list) → 401", async () => {
    expectError(await call("GET", `${API}/payments`), 401, ERROR_CODES.AUTH_UNAUTHORIZED);
});

await test("C4 guest GET /payments/verify/:tranId → 401", async () => {
    expectError(await call("GET", `${API}/payments/verify/DB-guest`), 401, ERROR_CODES.AUTH_UNAUTHORIZED);
});

await test("C5 invalid bearer token → 401", async () => {
    expectError(await call("GET", `${API}/payments/me`, { token: "not.a.jwt" }), 401, ERROR_CODES.AUTH_UNAUTHORIZED);
});

// With empty SSLCommerz credentials every authenticated init reaches the
// gateway call and fails safely with 502 — which proves authn+authz passed.
await test("C6 donor may contribute → 502 gateway-unconfigured (authz passed)", async () => {
    expectError(await call("POST", `${API}/payments/init`, { token: donor.token, json: { amount: 10000, currency: "BDT" } }), 502, ERROR_CODES.PAYMENT_GATEWAY_ERROR);
});

await test("C7 volunteer may contribute → 502 gateway-unconfigured", async () => {
    expectError(await call("POST", `${API}/payments/init`, { token: volunteer.token, json: { amount: 10000, currency: "BDT" } }), 502, ERROR_CODES.PAYMENT_GATEWAY_ERROR);
});

await test("C8 admin may contribute → 502 gateway-unconfigured", async () => {
    expectError(await call("POST", `${API}/payments/init`, { token: admin.token, json: { amount: 10000, currency: "BDT" } }), 502, ERROR_CODES.PAYMENT_GATEWAY_ERROR);
});

await test("C9 donor GET /payments → 403 FORBIDDEN", async () => {
    expectError(await call("GET", `${API}/payments`, { token: donor.token }), 403, ERROR_CODES.FORBIDDEN);
});

await test("C10 volunteer GET /payments → 403 FORBIDDEN", async () => {
    expectError(await call("GET", `${API}/payments`, { token: volunteer.token }), 403, ERROR_CODES.FORBIDDEN);
});

await test("C11 admin GET /payments → 200 with records", async () => {
    const result = await call("GET", `${API}/payments`, { token: admin.token });
    expectOk(result);
    assert(Array.isArray(result.body.data), "data must be an array");
});

// ===========================================================================
console.log("\n=== V. Validation & identity (clients cannot supply identity) ===");

await test("V1 init without amount → 400", async () => {
    expectError(await call("POST", `${API}/payments/init`, { token: donor.token, json: { currency: "BDT" } }), 400, ERROR_CODES.VALIDATION_ERROR);
});

await test("V2 init with negative amount → 400", async () => {
    expectError(await call("POST", `${API}/payments/init`, { token: donor.token, json: { amount: -5, currency: "BDT" } }), 400, ERROR_CODES.VALIDATION_ERROR);
});

await test("V3 init with fractional amount → 400", async () => {
    expectError(await call("POST", `${API}/payments/init`, { token: donor.token, json: { amount: 10.5, currency: "BDT" } }), 400, ERROR_CODES.VALIDATION_ERROR);
});

await test("V4 init with non-BDT currency → 400", async () => {
    expectError(await call("POST", `${API}/payments/init`, { token: donor.token, json: { amount: 10000, currency: "USD" } }), 400, ERROR_CODES.VALIDATION_ERROR);
});

await test("V5 spoofed identity fields are stripped — record owned by token user", async () => {
    const result = await call("POST", `${API}/payments/init`, {
        token: identityUser.token,
        json: {
            amount: 10000,
            currency: "BDT",
            userId: admin.id, // attacker picks a victim
            status: "success", // attacker marks it paid
            tranId: "DB-spoofed-by-client",
            providerValidationId: "FORGED-VAL",
        },
    });
    // Gateway unconfigured → 502, but only AFTER the record was created.
    expectError(result, 502, ERROR_CODES.PAYMENT_GATEWAY_ERROR);

    const record = await Payment.findOne({ userId: new mongoose.Types.ObjectId(identityUser.id) }).sort({ createdAt: -1 });
    assert(record !== null, "no record created");
    assert(String(record!.userId) === identityUser.id, `record userId must be the token user, got ${record!.userId}`);
    assert(record!.status === "initiated", `record status must be server-controlled, got ${record!.status}`);
    assert(record!.tranId !== "DB-spoofed-by-client", "client-supplied tranId must be ignored");
    assert(record!.tranId.startsWith("DB-"), `server-generated tranId expected, got ${record!.tranId}`);
    assert(record!.providerValidationId == null, "client-supplied providerValidationId must be ignored");
    assert(record!.amount === 10000 && record!.currency === "BDT", "amount/currency must come from validated body");
});

// ===========================================================================
console.log("\n=== H. Payment history & verification scoping ===");

const tranIdOf = async (userId: string): Promise<string> => {
    const record = await Payment.findOne({ userId: new mongoose.Types.ObjectId(userId) }).sort({ createdAt: -1 });
    assert(record !== null, `no payment record for ${userId}`);
    return record!.tranId;
};
const donorTranId = await tranIdOf(donor.id);
const volunteerTranId = await tranIdOf(volunteer.id);

await test("H1 GET /payments/me returns ONLY own records", async () => {
    const result = await call("GET", `${API}/payments/me`, { token: donor.token });
    expectOk(result);
    assert(Array.isArray(result.body.data) && result.body.data.length >= 1, "expected own records");
    const tranIds = result.body.data.map((row: { tranId: string }) => row.tranId);
    assert(tranIds.includes(donorTranId), "own record missing from /payments/me");
    assert(!tranIds.includes(volunteerTranId), "another user's record leaked into /payments/me");
});

await test("H2 GET /payments/verify/:ownTranId → 200 stored status", async () => {
    const result = await call("GET", `${API}/payments/verify/${donorTranId}`, { token: donor.token });
    expectOk(result);
    assert(result.body.data?.tranId === donorTranId, "verify must return the requested record");
    assert(result.body.data?.status === "initiated", `expected stored status initiated, got ${result.body.data?.status}`);
});

await test("H3 GET /payments/verify/:foreignTranId → 404 (self-scoped)", async () => {
    expectError(await call("GET", `${API}/payments/verify/${volunteerTranId}`, { token: donor.token }), 404, ERROR_CODES.NOT_FOUND);
});

await test("H4 GET /payments/verify malformed tranId → 400", async () => {
    expectError(await call("GET", `${API}/payments/verify/bad%20tran%3Fid`, { token: donor.token }), 400, ERROR_CODES.VALIDATION_ERROR);
});

// ===========================================================================
console.log("\n=== K. Concurrent initiation over HTTP (real DB) ===");

await test("K1 6 simultaneous inits for one user → at most one record, no 201", async () => {
    const results = await Promise.all(
        Array.from({ length: 6 }, () =>
            call("POST", `${API}/payments/init`, { token: concurrentUser.token, json: { amount: 10000, currency: "BDT" } })
        )
    );
    const created = results.filter((r) => r.status === 201);
    assert(created.length === 0, `${created.length} sessions were handed out — expected none (gateway unconfigured)`);
    for (const result of results) {
        assert(
            result.status === 409 || result.status === 502,
            `unexpected status ${result.status} — expected 409 or 502`
        );
        if (result.status === 409) {
            assert(result.body?.error?.code === ERROR_CODES.DUPLICATE_RESOURCE, "409 must use the standard conflict code");
        }
    }
    const records = await Payment.countDocuments({ userId: new mongoose.Types.ObjectId(concurrentUser.id) });
    assert(records <= 1, `${records} in-flight records for one user — at most 1 allowed`);
    console.log(`        (records created: ${records}, statuses: ${results.map((r) => r.status).join(",")})`);
});

await test("K2 different users initiate independently", async () => {
    const [a, b] = await Promise.all([
        call("POST", `${API}/payments/init`, { token: multiUserA.token, json: { amount: 10000, currency: "BDT" } }),
        call("POST", `${API}/payments/init`, { token: multiUserB.token, json: { amount: 10000, currency: "BDT" } }),
    ]);
    expectError(a, 502, ERROR_CODES.PAYMENT_GATEWAY_ERROR);
    expectError(b, 502, ERROR_CODES.PAYMENT_GATEWAY_ERROR);
    const recordsA = await Payment.countDocuments({ userId: new mongoose.Types.ObjectId(multiUserA.id) });
    const recordsB = await Payment.countDocuments({ userId: new mongoose.Types.ObjectId(multiUserB.id) });
    assert(recordsA === 1 && recordsB === 1, `expected 1 record each, got ${recordsA}/${recordsB}`);
});

// ===========================================================================
console.log("\n=== G. Public gateway callbacks (forged / repeated / out-of-order) ===");

// Fixture records (created directly, cleaned up by tranId).
const createdTranIds: string[] = [];
const fixtureUserA = new mongoose.Types.ObjectId();
const fixtureUserB = new mongoose.Types.ObjectId();

const makeFixture = async (userId: mongoose.Types.ObjectId, status: string, extra: Record<string, unknown> = {}) => {
    const tranId = `DB-http-${crypto.randomUUID()}`;
    createdTranIds.push(tranId);
    await Payment.create({
        userId,
        amount: 100000,
        currency: "BDT",
        tranId,
        gateway: "sslcommerz",
        status,
        ...extra,
    });
    return tranId;
};

const pendingTranId = await makeFixture(fixtureUserA, "pending");
const successTranId = await makeFixture(fixtureUserB, "success", { providerValidationId: "VAL-http-fixture" });

const statusOf = async (tranId: string): Promise<string | null> => {
    const record = await Payment.findOne({ tranId });
    return record ? record.status : null;
};

await test("G1 unsigned forged CANCEL on payable record → 303, NO state change", async () => {
    const result = await call("POST", `${API}/payments/sslcommerz/cancel`, { form: { tran_id: pendingTranId } });
    expectStatus(result, 303);
    assert(result.location?.includes("/payment/cancel"), `unexpected redirect: ${result.location}`);
    assert((await statusOf(pendingTranId)) === "pending", "payable record must stay pending (F10)");
});

await test("G2 unsigned forged FAIL on payable record → 303, NO state change", async () => {
    const result = await call("POST", `${API}/payments/sslcommerz/fail`, { form: { tran_id: pendingTranId } });
    expectStatus(result, 303);
    assert(result.location?.includes("/payment/fail"), `unexpected redirect: ${result.location}`);
    assert((await statusOf(pendingTranId)) === "pending", "payable record must stay pending");
});

await test("G3 unsigned forged SUCCESS (val_id) → 303 fail page, never marked paid", async () => {
    const result = await call("POST", `${API}/payments/sslcommerz/success`, { form: { val_id: "FORGED-VAL-ID", tran_id: pendingTranId } });
    expectStatus(result, 303);
    assert(result.location?.includes("/payment/fail"), `unexpected redirect: ${result.location}`);
    assert((await statusOf(pendingTranId)) === "pending", "unverified payload must never settle a payment");
});

await test("G4 signature present but INVALID → rejected (browser 303 no change, IPN 400)", async () => {
    const forged = { tran_id: pendingTranId, verify_key: "tran_id,status", verify_sign: "deadbeefcafe" };
    const cancel = await call("POST", `${API}/payments/sslcommerz/cancel`, { form: forged });
    expectStatus(cancel, 303);
    assert((await statusOf(pendingTranId)) === "pending", "invalid signature must not cancel");

    const success = await call("POST", `${API}/payments/sslcommerz/success`, { form: { ...forged, val_id: "X" } });
    expectStatus(success, 303);
    assert((await statusOf(pendingTranId)) === "pending", "invalid signature must not settle");

    const ipn = await call("POST", `${API}/payments/sslcommerz/ipn`, { form: forged });
    expectError(ipn, 400, ERROR_CODES.VALIDATION_ERROR);
    assert((await statusOf(pendingTranId)) === "pending", "invalid IPN signature must not change state");
});

await test("G5 IPN with unknown status → 400, NO state change", async () => {
    const result = await call("POST", `${API}/payments/sslcommerz/ipn`, { form: { status: "WEIRD_STATUS", tran_id: pendingTranId } });
    expectError(result, 400, ERROR_CODES.VALIDATION_ERROR);
    assert((await statusOf(pendingTranId)) === "pending", "unknown status must never transition state (F11)");
});

await test("G6 IPN PENDING → 200 noop, record unchanged", async () => {
    const result = await call("POST", `${API}/payments/sslcommerz/ipn`, { form: { status: "PENDING", tran_id: pendingTranId } });
    expectOk(result);
    assert(result.body.data?.outcome === "noop", `expected noop, got ${result.body.data?.outcome}`);
    assert((await statusOf(pendingTranId)) === "pending", "PENDING must not change state");
});

await test("G7 IPN VALID without val_id → 400", async () => {
    const result = await call("POST", `${API}/payments/sslcommerz/ipn`, { form: { status: "VALID", tran_id: pendingTranId } });
    expectError(result, 400, ERROR_CODES.VALIDATION_ERROR);
    assert((await statusOf(pendingTranId)) === "pending", "state unchanged");
});

await test("G8 IPN empty payload → 400", async () => {
    const result = await call("POST", `${API}/payments/sslcommerz/ipn`, { form: {} });
    expectError(result, 400, ERROR_CODES.VALIDATION_ERROR);
});

await test("G9 repeated identical callbacks → same answer, state never changes", async () => {
    for (let i = 0; i < 3; i++) {
        const result = await call("POST", `${API}/payments/sslcommerz/cancel`, { form: { tran_id: pendingTranId } });
        expectStatus(result, 303);
    }
    assert((await statusOf(pendingTranId)) === "pending", "replays must stay no-ops");
});

await test("G10 callbacks for unknown tran_id → 303, no 500", async () => {
    const cancel = await call("POST", `${API}/payments/sslcommerz/cancel`, { form: { tran_id: "DB-does-not-exist" } });
    expectStatus(cancel, 303);
    const fail = await call("POST", `${API}/payments/sslcommerz/fail`, { form: { tran_id: "DB-does-not-exist" } });
    expectStatus(fail, 303);
    const ipn = await call("POST", `${API}/payments/sslcommerz/ipn`, { form: { status: "FAILED", tran_id: "DB-does-not-exist" } });
    expectOk(ipn); // not_found is a safe, explicit outcome
    assert(ipn.body.data?.outcome === "not_found", `expected not_found, got ${ipn.body.data?.outcome}`);
});

await test("G11 late SUCCESS payload cannot downgrade an already-successful payment", async () => {
    // A fail/cancel for a success record reports `already` and redirects to
    // the success page; the stored status must remain success (F9).
    const fail = await call("POST", `${API}/payments/sslcommerz/fail`, { form: { tran_id: successTranId } });
    expectStatus(fail, 303);
    assert(fail.location?.includes("/payment/success"), `expected success page for already-success, got ${fail.location}`);

    const cancel = await call("POST", `${API}/payments/sslcommerz/cancel`, { form: { tran_id: successTranId } });
    expectStatus(cancel, 303);
    assert(cancel.location?.includes("/payment/success"), `expected success page for already-success, got ${cancel.location}`);
    assert((await statusOf(successTranId)) === "success", "success must never be downgraded (F9)");
});

await test("G12 out-of-order: CANCEL then SUCCESS on a payable record → still pending (no premature terminal)", async () => {
    await call("POST", `${API}/payments/sslcommerz/cancel`, { form: { tran_id: pendingTranId } });
    const success = await call("POST", `${API}/payments/sslcommerz/success`, { form: { val_id: "LATE-VAL", tran_id: pendingTranId } });
    expectStatus(success, 303);
    assert((await statusOf(pendingTranId)) === "pending", "neither unverified callback may decide the outcome");
});

// ===========================================================================
console.log("\n=== R. Regressions (health, auth, profile, requests, donor search) ===");

await test("R1 GET /health → 200", async () => {
    expectOk(await call("GET", `${API}/health`));
});

await test("R2 GET /auth/me with token → 200 own profile", async () => {
    const result = await call("GET", `${API}/auth/me`, { token: donor.token });
    expectOk(result);
    assert(result.body.data?.email === donor.email, `expected ${donor.email}, got ${result.body.data?.email}`);
});

await test("R3 PATCH /auth/me profile update → 200", async () => {
    const result = await call("PATCH", `${API}/auth/me`, { token: donor.token, json: { name: "HTTP Test Donor Updated" } });
    expectOk(result);
});

await test("R4 GET /requests (public available list) → 200", async () => {
    const result = await call("GET", `${API}/requests`);
    expectOk(result);
    assert(Array.isArray(result.body.data), "data must be an array");
});

await test("R5 GET /requests/mine authenticated → 200", async () => {
    expectOk(await call("GET", `${API}/requests/mine`, { token: donor.token }));
});

await test("R6 GET /donors/search valid criteria → 200", async () => {
    const result = await call("GET", `${API}/donors/search?bloodGroup=A%2B&district=Dhaka&upazila=Savar`);
    expectOk(result);
    assert(Array.isArray(result.body.data), "data must be an array");
});

await test("R7 GET /donors/search missing criteria → 400", async () => {
    expectError(await call("GET", `${API}/donors/search?bloodGroup=A%2B`), 400, ERROR_CODES.VALIDATION_ERROR);
});

// ===========================================================================
console.log("\n=== Cleanup: only records created by this script ===");

const userIdFilter = { $in: testUserIds.map((id) => new mongoose.Types.ObjectId(id)) };
const deletedPayments = await Payment.deleteMany({ $or: [{ userId: userIdFilter }, { tranId: { $in: createdTranIds } }] });
const deletedUsers = await usersCollection.deleteMany({ email: { $in: testEmails } });
const deletedSessions = await db.collection("sessions").deleteMany({ userId: userIdFilter });
const deletedAccounts = await db.collection("accounts").deleteMany({ userId: userIdFilter });
console.log(
    `  INFO  removed payments=${deletedPayments.deletedCount} users=${deletedUsers.deletedCount} sessions=${deletedSessions.deletedCount} accounts=${deletedAccounts.deletedCount}`
);

const leftoverPayments = await Payment.countDocuments({ $or: [{ userId: userIdFilter }, { tranId: { $in: createdTranIds } }] });
const leftoverUsers = await usersCollection.countDocuments({ email: { $in: testEmails } });
assert(leftoverPayments === 0, `${leftoverPayments} test payments left behind`);
assert(leftoverUsers === 0, `${leftoverUsers} test users left behind`);
console.log("  INFO  cleanup verified — no test records remain");

await mongoose.disconnect();

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
    for (const failure of failures) {
        console.log(`  - ${failure}`);
    }
    process.exit(1);
}
