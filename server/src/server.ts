import app from "./app.js"
import env from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";

const startServer = async (): Promise<void> => {
    // 1. Environment configuration was validated on import (config/env.ts).
    // 2. Connect to MongoDB first — the HTTP server never starts without it.
    try {
        await connectDB();
    } catch {
        console.error(
            "Startup failed: could not connect to MongoDB. The HTTP server was not started.",
        );
        process.exit(1);
    }

    // 3. Only now accept HTTP requests.
    const server = app.listen(env.PORT, () => {
        console.log(
            `DropBuddy app is listening on http://localhost:${env.PORT}`,
        );
    });

    const shutdown = (signal: string) => {
        console.log(`${signal} received. Shutting down server...`);

        server.close(() => {
            console.log('HTTP server closed');

            void disconnectDB()
                .catch((error: unknown) => {
                    const message =
                        error instanceof Error ? error.message : "unknown error";
                    console.error("MongoDB disconnect failed:", message);
                })
                .finally(() => process.exit(0));
        });
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
};

void startServer();
