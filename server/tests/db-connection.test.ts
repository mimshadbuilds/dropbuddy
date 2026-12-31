import { describe, it, expect, beforeEach, afterEach, spyOn } from "bun:test";
import mongoose from "mongoose";
import { connectDB, ensureDBConnection } from "../src/config/db.js";

let readyState = 0;
let connectSpy: ReturnType<typeof spyOn> | null = null;
const originalDescriptor = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");

describe("ensureDBConnection (serverless warm-invocation path)", () => {
    beforeEach(() => {
        readyState = 0;
        Object.defineProperty(mongoose.connection, "readyState", {
            configurable: true,
            get: () => readyState,
        });
    });

    afterEach(() => {
        connectSpy?.mockRestore();
        connectSpy = null;
        if (originalDescriptor) {
            Object.defineProperty(mongoose.connection, "readyState", originalDescriptor);
        } else {
            delete (mongoose.connection as unknown as Record<string, unknown>).readyState;
        }
    });

    it("shares a single connection attempt across concurrent invocations", async () => {
        let resolveConnect!: (value: typeof mongoose) => void;
        connectSpy = spyOn(mongoose, "connect").mockImplementation(
            () => new Promise<typeof mongoose>((resolve) => { resolveConnect = resolve; }),
        );

        const first = ensureDBConnection();
        const second = ensureDBConnection();
        expect(connectSpy).toHaveBeenCalledTimes(1);

        readyState = 1;
        resolveConnect(mongoose);
        await Promise.all([first, second]);
        expect(connectSpy).toHaveBeenCalledTimes(1);
    });

    it("reuses an already-live connection without reconnecting", async () => {
        readyState = 1;
        connectSpy = spyOn(mongoose, "connect").mockResolvedValue(mongoose);

        await ensureDBConnection();
        await ensureDBConnection();
        expect(connectSpy).not.toHaveBeenCalled();
    });

    it("clears the in-flight promise on failure so later requests can retry", async () => {
        connectSpy = spyOn(mongoose, "connect")
            .mockRejectedValueOnce(new Error("transient failure"))
            .mockImplementationOnce(async () => {
                readyState = 1;
                return mongoose;
            });

        await expect(ensureDBConnection()).rejects.toThrow("transient failure");
        await ensureDBConnection();
        expect(connectSpy).toHaveBeenCalledTimes(2);
    });

    it("shares the connectDB mechanism used by local server.ts startup", async () => {
        connectSpy = spyOn(mongoose, "connect").mockImplementationOnce(async () => {
            readyState = 1;
            return mongoose;
        });

        await connectDB();
        expect(connectSpy).toHaveBeenCalledTimes(1);

        // Vercel request path reuses the same live Mongoose connection.
        await ensureDBConnection();
        expect(connectSpy).toHaveBeenCalledTimes(1);
    });
});
