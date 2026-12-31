import { describe, it, expect, mock, beforeAll, afterAll, beforeEach } from "bun:test";

// ---------------------------------------------------------------------------
// Test doubles registered before importing the real app (Bun module mocks).
// No real Atlas connection is made.
// ---------------------------------------------------------------------------

const mockEnv = {
    PORT: 0,
    NODE_ENV: "production",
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
    STRIPE: { secretKey: undefined, webhookSecret: undefined },
    GEMINI_API_KEY: undefined,
};

const mockEnsureDBConnection = mock(async () => undefined);
let dbStatus: "CONNECTED" | "DISCONNECTED" = "CONNECTED";
const callOrder: string[] = [];

mock.module("../src/config/env.js", () => ({ default: mockEnv }));
mock.module("../src/config/db.js", () => ({
    ensureDBConnection: mockEnsureDBConnection,
    connectDB: mock(async () => undefined),
    disconnectDB: mock(async () => undefined),
    getDatabaseStatus: () => ({
        status: dbStatus,
        isConnected: dbStatus === "CONNECTED",
    }),
}));

mock.module("../src/modules/location/location.controller.js", () => ({
    LocationController: {
        getDistricts: (_req: any, res: any) => {
            callOrder.push("handler");
            res.status(200).json({ success: true, message: "Districts retrieved", data: [] });
        },
        getUpazilas: (_req: any, res: any) => {
            res.status(200).json({ success: true, message: "Upazilas retrieved", data: [] });
        },
    },
}));

const { default: app } = await import("../src/app.js");

let server: any;
let baseUrl = "";

beforeAll(async () => {
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});

afterAll(() => {
    server.close();
});

beforeEach(() => {
    mockEnv.NODE_ENV = "production";
    dbStatus = "CONNECTED";
    callOrder.length = 0;
    mockEnsureDBConnection.mockReset();
    mockEnsureDBConnection.mockResolvedValue(undefined);
});

describe("production DB initialization middleware (app.ts)", () => {
    it("calls ensureDBConnection before a normal /api/v1 route handler in production", async () => {
        mockEnsureDBConnection.mockImplementationOnce(async () => {
            callOrder.push("db");
        });

        const response = await fetch(`${baseUrl}/api/v1/locations/districts`);
        expect(response.status).toBe(200);
        expect(callOrder).toEqual(["db", "handler"]);
        expect(mockEnsureDBConnection).toHaveBeenCalledTimes(1);
    });

    it("skips automatic connection initialization for /api/v1/health and preserves its status behavior", async () => {
        const ok = await fetch(`${baseUrl}/api/v1/health`);
        expect(ok.status).toBe(200);
        const okBody = await ok.json();
        expect(okBody).toEqual({
            success: true,
            message: "Service is healthy",
            data: { status: "UP", database: "CONNECTED", timestamp: okBody.data.timestamp },
        });
        expect(mockEnsureDBConnection).not.toHaveBeenCalled();

        dbStatus = "DISCONNECTED";
        const down = await fetch(`${baseUrl}/api/v1/health`);
        expect(down.status).toBe(503);
        const downBody = await down.json();
        expect(downBody.success).toBe(false);
        expect(downBody.message).toBe("Service unavailable: database disconnected");
        expect(downBody.error.code).toBe("INTERNAL_ERROR");
        expect(mockEnsureDBConnection).not.toHaveBeenCalled();
    });

    it("skips automatic connection initialization outside production", async () => {
        mockEnv.NODE_ENV = "test";

        const response = await fetch(`${baseUrl}/api/v1/locations/districts`);
        expect(response.status).toBe(200);
        expect(mockEnsureDBConnection).not.toHaveBeenCalled();
    });

    it("routes ensureDBConnection rejections through the global error handler with the approved envelope", async () => {
        mockEnsureDBConnection.mockRejectedValueOnce(new Error("Atlas unavailable with secret URI"));

        const response = await fetch(`${baseUrl}/api/v1/locations/districts`);
        expect(response.status).toBe(500);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.message).toBe("Internal server error");
        expect(body.error).toEqual({ code: "INTERNAL_ERROR" });
        expect(JSON.stringify(body)).not.toContain("secret URI");
        expect(callOrder).not.toContain("handler");
    });
});
