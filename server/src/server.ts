import app from "./app.js"
import env from "./config/env.js";

const port = env.PORT

const server = app.listen(port, () => {
    console.log(
        `DropBuddy app is listening on http://localhost:${port}`,
    );
});

const shutdown = (signal: string) => {
    console.log(`${signal} received. Shutting down server...`);

    server.close(() => {
    console.log('HTTP server closed');

    process.exit(0);
    });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));