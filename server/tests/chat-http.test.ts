import { describe, it, expect, mock, beforeAll, afterAll } from "bun:test";

// ---------------------------------------------------------------------------
// Test doubles — registered before importing the real app (module mocks).
// ---------------------------------------------------------------------------

const TEST_USER_ID = "507f1f77bcf86cd799439011";

const mockEnv = {
    PORT: 0,
    NODE_ENV: "test",
    DATABASE_URL: "mongodb://localhost:27017/dropbuddy",
    CORS_ORIGINS: ["http://localhost:3000"],
    BETTER_AUTH_URL: "http://localhost:3000",
    BETTER_AUTH_JWKS_URL: "http://localhost:3000/api/auth/jwks",
    WEB_URL: "http://localhost:3000",
    SSLCOMMERZ: {
        isSandbox: undefined,
        storeId: undefined,
        storePassword: undefined,
        successUrl: undefined,
        failUrl: undefined,
        cancelUrl: undefined,
        ipnUrl: undefined,
    },
    STRIPE: {
        secretKey: undefined,
        webhookSecret: undefined,
    },
    GEMINI_API_KEY: undefined,
};

mock.module("../src/config/env.js", () => ({ default: mockEnv }));

// The authenticate middleware verifies the Better Auth JWT via remote JWKS
// (jose). Mock jose so no real JWKS endpoint is contacted; any bearer token
// is accepted and its subject is used as the user id.
mock.module("jose", () => ({
    createRemoteJWKSet: () => ({}),
    jwtVerify: async () => ({ payload: { sub: TEST_USER_ID } }),
}));

// The authenticate middleware loads the live user from MongoDB via
// User.findById(...).lean(). Mock the user model with a fake record.
const fakeUser = {
    _id: { toString: () => TEST_USER_ID },
    name: "Test Volunteer",
    email: "test@example.com",
    phone: null,
    role: "volunteer",
    status: "active",
    image: null,
};

mock.module("../src/modules/user/user.model.js", () => ({
    User: {
        findById: () => ({
            lean: () => Promise.resolve(fakeUser),
        }),
    },
}));

// Mock the Gemini boundary so no real Gemini API request is made.
const mockGenerateGeminiReply = mock(async () => "Mocked Gemini reply.");
mock.module("../src/modules/chat/gemini.service.js", () => ({
    generateGeminiReply: mockGenerateGeminiReply,
}));

// Import the real Express app (default export from src/app.ts) after all
// mocks are registered.
const { default: app } = await import("../src/app.js");

// ---------------------------------------------------------------------------
// HTTP harness
// ---------------------------------------------------------------------------

let server: any;
let baseUrl = "";

beforeAll(async () => {
    server = app.listen(0);
    await new Promise<void>((resolve) => {
        server.once("listening", resolve);
    });
    const address = server.address();
    const port = (address as { port: number }).port;
    baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(() => {
    server.close();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("POST /api/v1/chat (HTTP integration)", () => {
    it("rejects unauthenticated requests with 401 and the standard error envelope", async () => {
        const response = await fetch(`${baseUrl}/api/v1/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: "How often can I donate?" }),
        });

        expect(response.status).toBe(401);
        const body = await response.json();
        expect(body).toEqual({
            success: false,
            message: "Authentication required",
            error: { code: "AUTH_UNAUTHORIZED" },
        });
    });

    it("returns the mocked Gemini reply in the success envelope for an authenticated request", async () => {
        mockGenerateGeminiReply.mockClear();
        mockGenerateGeminiReply.mockResolvedValueOnce("Drink water and rest.");

        const response = await fetch(`${baseUrl}/api/v1/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: "Bearer test-token" },
            body: JSON.stringify({ message: "How often can I donate?" }),
        });

        expect(response.status).toBe(200);
        const body = await response.json();
        expect(body.success).toBe(true);
        expect(body.message).toBe("Chat response generated");
        expect(body.data).toEqual({ reply: "Drink water and rest." });
        expect(mockGenerateGeminiReply).toHaveBeenCalledTimes(1);
    });

    it("rejects an authenticated request with an empty message (400 validation error envelope)", async () => {
        const response = await fetch(`${baseUrl}/api/v1/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: "Bearer test-token" },
            body: JSON.stringify({ message: "" }),
        });

        expect(response.status).toBe(400);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.message).toBe("Validation failed");
        expect(body.error.code).toBe("VALIDATION_ERROR");
        expect(Array.isArray(body.error.details)).toBe(true);
    });
});
