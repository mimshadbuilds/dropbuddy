import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

// ---------------------------------------------------------------------------
// Helpers — validation messages never include environment values (secrets).
// ---------------------------------------------------------------------------

const trimmedOrUndefined = (value: string | undefined): string | undefined => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
};

const stripTrailingSlashes = (value: string): string => value.replace(/\/+$/, "");

const isHttpUrl = (value: string): boolean => {
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
};

// A CORS origin is scheme://host[:port] only: no path, query, fragment,
// username or password (docs/api-design.md §6.1 — strict origin allow-list).
const isHttpOrigin = (value: string): boolean => {
    try {
        const url = new URL(value);
        return (
            (url.protocol === "http:" || url.protocol === "https:") &&
            url.pathname === "/" &&
            url.search === "" &&
            url.hash === "" &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
};

// Format schemas (Zod). Presence and production rules are handled per variable
// below so that every issue is reported by name only.
const nodeEnvSchema = z.enum(["development", "production", "test"]);
const portSchema = z.coerce.number().int().min(1).max(65535);

// Accepts both Atlas URI formats: mongodb+srv:// (SRV, single host) and
// mongodb:// with a comma-separated shard host list. The host list must contain
// only Atlas hostnames (*.mongodb.net) — arbitrary non-Atlas hosts are
// rejected. The connection string itself is never logged or included in
// error messages.
const ATLAS_HOST_SUFFIX = ".mongodb.net";

const isAtlasMongoUri = (value: string): boolean => {
    const match = /^(mongodb|mongodb\+srv):\/\/([^/?#]*)/.exec(value);
    if (match === null) {
        return false;
    }
    const scheme = match[1];
    let authority = match[2];
    const atIndex = authority.lastIndexOf("@"); // strip userinfo (user:pass@)
    if (atIndex !== -1) {
        authority = authority.slice(atIndex + 1);
    }
    if (authority.length === 0) {
        return false;
    }
    const hosts = authority.split(",");
    if (scheme === "mongodb+srv" && hosts.length !== 1) {
        return false; // SRV URIs must carry exactly one host
    }
    return hosts.every((host) => {
        const hostName = host.replace(/:\d{1,5}$/, ""); // drop optional port
        if (!/^[a-zA-Z0-9.-]+$/.test(hostName)) {
            return false;
        }
        return hostName.toLowerCase().endsWith(ATLAS_HOST_SUFFIX);
    });
};

const databaseUrlSchema = z
    .string()
    .refine(isAtlasMongoUri, {
        message: "must be a valid MongoDB Atlas connection URI (mongodb:// or mongodb+srv://)",
    });
const urlSchema = z.string().refine(isHttpUrl, {
    message: "must be a valid http(s) URL",
});

const issues: string[] = [];

// --- Raw values: missing/blank counts as missing ----------------------------

const rawPort = trimmedOrUndefined(process.env.PORT);
const rawNodeEnv = trimmedOrUndefined(process.env.NODE_ENV);
const rawDatabaseUrl = trimmedOrUndefined(process.env.DATABASE_URL);
const rawCorsOrigins = trimmedOrUndefined(process.env.CORS_ORIGINS);
const rawBetterAuthUrl = trimmedOrUndefined(process.env.BETTER_AUTH_URL);
const rawJwksUrl = trimmedOrUndefined(process.env.BETTER_AUTH_JWKS_URL);
const rawWebUrl = trimmedOrUndefined(process.env.WEB_URL);

// --- NODE_ENV (default development) -----------------------------------------

let NODE_ENV: "development" | "production" | "test" = "development";
if (rawNodeEnv !== undefined) {
    const result = nodeEnvSchema.safeParse(rawNodeEnv);
    if (result.success) {
        NODE_ENV = result.data;
    } else {
        issues.push("NODE_ENV: must be one of development, production, test");
    }
}

// --- PORT (default 5000) -----------------------------------------------------

let PORT = 5000;
if (rawPort !== undefined) {
    const result = portSchema.safeParse(rawPort);
    if (result.success) {
        PORT = result.data;
    } else {
        issues.push("PORT: must be an integer between 1 and 65535");
    }
}

// --- DATABASE_URL (required immediately: the server connects before listen) --

let DATABASE_URL = "";
if (rawDatabaseUrl === undefined) {
    issues.push("DATABASE_URL: is required");
} else {
    const result = databaseUrlSchema.safeParse(rawDatabaseUrl);
    if (result.success) {
        DATABASE_URL = result.data;
    } else {
        issues.push(
            "DATABASE_URL: must be a valid MongoDB Atlas connection URI (mongodb:// or mongodb+srv:// with an Atlas host)",
        );
    }
}

// --- CORS_ORIGINS (dev default http://localhost:3000; explicit in production) -

const DEV_CORS_ORIGINS: readonly string[] = ["http://localhost:3000"];
let CORS_ORIGINS: readonly string[] = DEV_CORS_ORIGINS;
if (rawCorsOrigins === undefined) {
    if (NODE_ENV === "production") {
        issues.push("CORS_ORIGINS: must be explicitly configured in production");
    }
} else {
    const origins = rawCorsOrigins
        .split(",")
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0);
    if (origins.length === 0) {
        issues.push("CORS_ORIGINS: must contain at least one origin");
    } else if (!origins.every(isHttpOrigin)) {
        issues.push(
            "CORS_ORIGINS: every entry must be a valid HTTP(S) origin (no path, query, fragment or credentials)",
        );
    } else {
        CORS_ORIGINS = origins;
    }
}

// --- BETTER_AUTH_URL (Next.js origin; JWT iss/aud — docs/authentication.md §8)
// Dev fallback matches the documented dev origin; production must be explicit.

const DEV_ORIGIN = "http://localhost:3000";
let BETTER_AUTH_URL = DEV_ORIGIN;
if (rawBetterAuthUrl === undefined) {
    if (NODE_ENV === "production") {
        issues.push("BETTER_AUTH_URL: must be explicitly configured in production");
    }
} else {
    const result = urlSchema.safeParse(rawBetterAuthUrl);
    if (result.success) {
        BETTER_AUTH_URL = stripTrailingSlashes(result.data);
    } else {
        issues.push("BETTER_AUTH_URL: must be a valid http(s) URL");
    }
}

// --- BETTER_AUTH_JWKS_URL (default derived: <BETTER_AUTH_URL>/api/auth/jwks) --

let BETTER_AUTH_JWKS_URL = `${BETTER_AUTH_URL}/api/auth/jwks`;
if (rawJwksUrl !== undefined) {
    const result = urlSchema.safeParse(rawJwksUrl);
    if (result.success) {
        BETTER_AUTH_JWKS_URL = stripTrailingSlashes(result.data);
    } else {
        issues.push("BETTER_AUTH_JWKS_URL: must be a valid http(s) URL");
    }
}

// --- WEB_URL (frontend origin for payment result redirects; defaults to the
// auth origin so production never inherits a silent development default) ------

let WEB_URL = BETTER_AUTH_URL;
if (rawWebUrl !== undefined) {
    const result = urlSchema.safeParse(rawWebUrl);
    if (result.success) {
        WEB_URL = stripTrailingSlashes(result.data);
    } else {
        issues.push("WEB_URL: must be a valid http(s) URL");
    }
}

// --- SSLCOMMERZ_* (docs/external-services.md §3.1) — validated by format
// when present, never required at startup: without credentials the gateway
// client fails with the safe PAYMENT_GATEWAY_ERROR envelope at call time,
// so development and deployment without payments keep working. Values are
// reported by name only (never by value) through the shared issue list. ---

const rawSslSandbox = trimmedOrUndefined(process.env.SSLCOMMERZ_IS_SANDBOX);
const rawSslStoreId = trimmedOrUndefined(process.env.SSLCOMMERZ_STORE_ID);
const rawSslStorePassword = trimmedOrUndefined(process.env.SSLCOMMERZ_STORE_PASSWORD);
const rawSslSuccessUrl = trimmedOrUndefined(process.env.SSLCOMMERZ_SUCCESS_URL);
const rawSslFailUrl = trimmedOrUndefined(process.env.SSLCOMMERZ_FAIL_URL);
const rawSslCancelUrl = trimmedOrUndefined(process.env.SSLCOMMERZ_CANCEL_URL);
const rawSslIpnUrl = trimmedOrUndefined(process.env.SSLCOMMERZ_IPN_URL);

let sslcommerzIsSandbox: boolean | undefined;
if (rawSslSandbox !== undefined) {
    if (rawSslSandbox === "true") {
        sslcommerzIsSandbox = true;
    } else if (rawSslSandbox === "false") {
        sslcommerzIsSandbox = false;
    } else {
        issues.push("SSLCOMMERZ_IS_SANDBOX: must be true or false");
    }
}

const parseOptionalCallbackUrl = (name: string, value: string | undefined): string | undefined => {
    if (value === undefined) {
        return undefined;
    }
    const result = urlSchema.safeParse(value);
    if (!result.success) {
        issues.push(`${name}: must be a valid http(s) URL`);
        return undefined;
    }
    return stripTrailingSlashes(result.data);
};

const sslcommerzSuccessUrl = parseOptionalCallbackUrl("SSLCOMMERZ_SUCCESS_URL", rawSslSuccessUrl);
const sslcommerzFailUrl = parseOptionalCallbackUrl("SSLCOMMERZ_FAIL_URL", rawSslFailUrl);
const sslcommerzCancelUrl = parseOptionalCallbackUrl("SSLCOMMERZ_CANCEL_URL", rawSslCancelUrl);
const sslcommerzIpnUrl = parseOptionalCallbackUrl("SSLCOMMERZ_IPN_URL", rawSslIpnUrl);

const SSLCOMMERZ = {
    isSandbox: sslcommerzIsSandbox,
    storeId: rawSslStoreId,
    storePassword: rawSslStorePassword,
    successUrl: sslcommerzSuccessUrl,
    failUrl: sslcommerzFailUrl,
    cancelUrl: sslcommerzCancelUrl,
    ipnUrl: sslcommerzIpnUrl,
} as const;

// --- STRIPE_* (docs/external-services.md §4) — validated by format when
// present, never required at startup: the app must still run without payment
// credentials. Keys are reported by name only (never by value) on failure. ---

const stripeSecretKeySchema = z.string().regex(/^sk_(test|live)_[A-Za-z0-9]+$/);
const stripeWebhookSecretSchema = z.string().regex(/^whsec_[A-Za-z0-9]+$/);

const rawStripeSecretKey = trimmedOrUndefined(process.env.STRIPE_SECRET_KEY);
const rawStripeWebhookSecret = trimmedOrUndefined(process.env.STRIPE_WEBHOOK_SECRET);

let stripeSecretKey: string | undefined;
if (rawStripeSecretKey !== undefined) {
    const result = stripeSecretKeySchema.safeParse(rawStripeSecretKey);
    if (result.success) {
        stripeSecretKey = result.data;
    } else {
        issues.push("STRIPE_SECRET_KEY: must be a Stripe secret key (sk_test_ or sk_live_)");
    }
}

let stripeWebhookSecret: string | undefined;
if (rawStripeWebhookSecret !== undefined) {
    const result = stripeWebhookSecretSchema.safeParse(rawStripeWebhookSecret);
    if (result.success) {
        stripeWebhookSecret = result.data;
    } else {
        issues.push("STRIPE_WEBHOOK_SECRET: must be a Stripe webhook signing secret (whsec_)");
    }
}

const STRIPE = {
    secretKey: stripeSecretKey,
    webhookSecret: stripeWebhookSecret,
} as const;

// --- GEMINI_API_KEY (docs/external-services.md §5, AP-17) — optional at
// startup so the server still boots without AI credentials; never logged. ---

const GEMINI_API_KEY = trimmedOrUndefined(process.env.GEMINI_API_KEY);

// --- Fail fast: report every issue by name, never by value -------------------

if (issues.length > 0) {
    console.error("Invalid environment configuration:");
    for (const issue of issues) {
        console.error(` - ${issue}`);
    }
    console.error("Configure the variables above in the hosting environment and restart.");
    process.exit(1);
}

const env = {
    PORT,
    NODE_ENV,
    DATABASE_URL,
    CORS_ORIGINS,
    BETTER_AUTH_URL,
    BETTER_AUTH_JWKS_URL,
    WEB_URL,
    SSLCOMMERZ,
    STRIPE,
    GEMINI_API_KEY,
} as const;

export type Env = typeof env;

export default env;
