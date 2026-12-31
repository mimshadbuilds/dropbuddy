/**
 * Resolves the Express API base URL for the browser API helpers.
 *
 * - Development (NODE_ENV !== "production"): keeps the existing localhost:8080
 *   default when NEXT_PUBLIC_API_BASE_URL is unset.
 * - Production: NEXT_PUBLIC_API_BASE_URL is mandatory and must be a public
 *   HTTPS origin (the deployed Express backend), never localhost.
 */

export const DEV_API_BASE = "http://localhost:8080";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1", "[::1]"]);

export function resolveApiBase(
    configured: string | undefined,
    nodeEnv: string | undefined,
): string {
    const isProduction = nodeEnv === "production";
    const raw = configured?.trim();

    if (!raw) {
        if (isProduction) {
            throw new Error(
                "NEXT_PUBLIC_API_BASE_URL is required in production. Set it to the deployed Express backend HTTPS origin (e.g. https://<your-backend-host>).",
            );
        }
        return DEV_API_BASE;
    }

    let parsed: URL;
    try {
        parsed = new URL(raw);
    } catch {
        throw new Error(
            "NEXT_PUBLIC_API_BASE_URL must be a valid HTTP(S) origin for the deployed Express backend.",
        );
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error(
            "NEXT_PUBLIC_API_BASE_URL must use http:// or https:// (https:// in production).",
        );
    }

    if (isProduction) {
        if (parsed.protocol !== "https:") {
            throw new Error(
                "NEXT_PUBLIC_API_BASE_URL must use HTTPS in production (the deployed Express backend origin).",
            );
        }
        if (LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
            throw new Error(
                "NEXT_PUBLIC_API_BASE_URL must not point to localhost in production. Set it to the deployed Express backend HTTPS origin.",
            );
        }
    }

    return raw.replace(/\/+$/, "");
}
