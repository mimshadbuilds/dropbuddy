import express, { Request, Response } from 'express'
import cors, { CorsOptions } from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import apiV1Router from './routes/index.js';
import { ensureDBConnection } from './config/db.js';
import { notFoundHandler } from './middlewares/notFoundHandler.js';
import globalErrorHandler from './middlewares/globalErrorHandler.js';
import { sendResponse } from './utils/sendResponse.js';

const app = express();

// 1. Helmet — registered before CORS (docs/backend-architecture.md §4.1;
//    requestId middleware is not approved, so Helmet is first).
app.use(helmet());

// 2. Strict CORS allow-list from validated env (AP-11 pipeline — replaces the
//    former open cors()). No wildcard; non-browser clients (no Origin header)
//    are allowed; listed origins are allowed; everything else is blocked.
const corsOptions: CorsOptions = {
    origin: (origin, callback) => {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
            callback(null, true);
            return;
        }
        callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));

// 3./4. Body parsers with 100kb limits — urlencoded must be preserved for
//       SSLCommerz gateway callbacks (docs/api-design.md §6.1), and the Stripe
//       webhook needs the exact raw JSON bytes before express.json parses them.
app.use('/api/v1/payments/webhook/stripe', express.raw({ type: 'application/json', limit: '100kb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// 5. Existing root route, adapted to the approved success envelope.
app.get('/', (req: Request, res: Response) => {
    sendResponse(res, {
        statusCode: 200,
        message: 'Express TypeScript API is running',
        data: {
            service: 'dropbuddy-api',
            environment: env.NODE_ENV,
        },
    });
});

// 6. Ensure Mongoose is connected on serverless entry paths that import app.ts
//    directly (Vercel native Express integration). /health is skipped so it can
//    report its own meaningful 503 database-disconnected status.
app.use('/api/v1', (req, _res, next) => {
    if (env.NODE_ENV !== 'production' || req.path === '/health') {
        next();
        return;
    }
    void ensureDBConnection().then(() => next(), next);
});

// 7./8. Error boundary — the /api/v1 router is mounted above (routes/index.ts).
app.use("/api/v1", apiV1Router);
app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
