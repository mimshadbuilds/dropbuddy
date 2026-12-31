import { getAuthJwtToken } from "@/app/lib/auth-client";
import { resolveApiBase } from "./api-base";

// Fetch wrapper for the Express API (docs/frontend-architecture.md §4.3 —
// mentorlagbe pattern): unwrap the standard envelope, attach the Better Auth
// JWT as `Authorization: Bearer <token>` on protected calls, and throw a
// typed ApiError carrying status / code / details.

const API_BASE = resolveApiBase(
    process.env.NEXT_PUBLIC_API_BASE_URL,
    process.env.NODE_ENV,
);

export interface Pagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

interface Envelope<T> {
    success: boolean;
    message: string;
    data: T;
    pagination?: Pagination;
    error?: { code?: string; details?: unknown };
}

export class ApiError extends Error {
    status: number;
    code?: string;
    details?: unknown;

    constructor(message: string, status: number, code?: string, details?: unknown) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

async function fetchEnvelope<T>(path: string, init: RequestInit, auth: boolean): Promise<Envelope<T>> {
    const headers = new Headers(init.headers);

    if (auth) {
        const token = await getAuthJwtToken();
        if (!token) {
            throw new ApiError("Your session has expired. Please sign in again.", 401, "AUTH_UNAUTHORIZED");
        }
        headers.set("Authorization", `Bearer ${token}`);
    }

    let res: Response;
    try {
        res = await fetch(`${API_BASE}${path}`, { ...init, headers });
    } catch {
        throw new ApiError("Could not reach the server. Please try again.", 0, "NETWORK_ERROR");
    }

    const body = (await res.json().catch(() => null)) as Envelope<T> | null;
    if (!res.ok || !body?.success) {
        throw new ApiError(
            body?.message ?? "Request failed. Please try again.",
            res.status,
            body?.error?.code,
            body?.error?.details,
        );
    }
    return body;
}

/** Authenticated request — returns the unwrapped `data` payload. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    return (await fetchEnvelope<T>(path, init, true)).data;
}

/** Public request (no token) — returns the unwrapped `data` payload. */
export async function publicApiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    return (await fetchEnvelope<T>(path, init, false)).data;
}

async function fetchPaginated<T>(
    path: string,
    init: RequestInit,
    auth: boolean,
): Promise<{ data: T[]; pagination: Pagination }> {
    const body = await fetchEnvelope<T[]>(path, init, auth);
    if (!body.pagination) {
        throw new ApiError("Missing pagination info in the response.", 500, "BAD_ENVELOPE");
    }
    return { data: body.data, pagination: body.pagination };
}

/** Authenticated request to a paginated endpoint — data + `pagination` (AP-10). */
export async function apiRequestPaginated<T>(
    path: string,
    init: RequestInit = {},
): Promise<{ data: T[]; pagination: Pagination }> {
    return fetchPaginated<T>(path, init, true);
}

/** Public request (no token) to a paginated endpoint — data + `pagination`. */
export async function publicApiRequestPaginated<T>(
    path: string,
    init: RequestInit = {},
): Promise<{ data: T[]; pagination: Pagination }> {
    return fetchPaginated<T>(path, init, false);
}
