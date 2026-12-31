import mongoose from "mongoose";
import env from "./env.js";

export type DatabaseStatus = "CONNECTED" | "CONNECTING" | "DISCONNECTING" | "DISCONNECTED";

const READY_STATE_MAP: Record<number, DatabaseStatus> = {
    0: "DISCONNECTED",
    1: "CONNECTED",
    2: "CONNECTING",
    3: "DISCONNECTING",
};

let listenersRegistered = false;

const registerConnectionListeners = (): void => {
    if (listenersRegistered) {
        return;
    }
    listenersRegistered = true;

    mongoose.connection.on("error", (error: unknown) => {
        const message = error instanceof Error ? error.message : "Unknown Mongoose error";
        console.error("MongoDB connection error:", message);
    });

    mongoose.connection.on("disconnected", () => {
        console.warn("MongoDB disconnected");
    });
};

/**
 * Establishes the Mongoose connection to MongoDB.
 * Throws on failure so the startup process can exit without listening.
 */
export const connectDB = async (): Promise<void> => {
    registerConnectionListeners();

    try {
        await mongoose.connect(env.DATABASE_URL, {
            serverSelectionTimeoutMS: 5000,
        });
        console.log(`MongoDB connected (db: ${mongoose.connection.name || "default"})`);
    } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown connection error";
        console.error("MongoDB connection failed:", message);
        throw error;
    }
};

/**
 * Ensures a live Mongoose connection for serverless execution paths that import
 * `app.ts` directly (e.g. Vercel's native Express integration) without running
 * `server.ts` startup. Caches the in-flight promise so concurrent warm
 * invocations share one connection attempt, clears it on settlement, and lets
 * later requests retry after a failure. Never disconnects between requests.
 */
let connectionPromise: Promise<void> | null = null;

export const ensureDBConnection = async (): Promise<void> => {
    if (mongoose.connection.readyState === 1) {
        return;
    }
    if (!connectionPromise) {
        connectionPromise = connectDB().finally(() => {
            connectionPromise = null;
        });
    }
    return connectionPromise;
};

/**
 * Gracefully closes the active Mongoose connection if open.
 */
export const disconnectDB = async (): Promise<void> => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
};

/**
 * Returns the current MongoDB connection state (for future health checks).
 */
export const getDatabaseStatus = (): { status: DatabaseStatus; isConnected: boolean } => {
    const status = READY_STATE_MAP[mongoose.connection.readyState] ?? "DISCONNECTED";
    return {
        status,
        isConnected: status === "CONNECTED",
    };
};
