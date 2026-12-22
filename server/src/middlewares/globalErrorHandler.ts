import { ErrorRequestHandler, NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import env from "../config/env.js";
import { AppError, ErrorDetail } from "../errors/AppError.js";
import { ERROR_CODES, ErrorCode } from "../constants/errorCodes.js";

interface MongoDuplicateKeyError {
    code?: number;
    keyValue?: Record<string, unknown>;
    keyPattern?: Record<string, unknown>;
}

interface NormalizedError {
    statusCode: number;
    code: ErrorCode;
    message: string;
    details?: ErrorDetail[];
}

const isJsonSyntaxError = (err: unknown): err is SyntaxError & { status: number } => {
    return (
        err instanceof SyntaxError &&
        "status" in err &&
        (err as { status?: unknown }).status === 400 &&
        "body" in err
    );
};

const extractDuplicateKeyError = (err: unknown): MongoDuplicateKeyError | null => {
    if (typeof err !== "object" || err === null) {
        return null;
    }

    const direct = err as MongoDuplicateKeyError & { cause?: unknown };
    if (direct.code === 11000) {
        return direct;
    }

    if (typeof direct.cause === "object" && direct.cause !== null) {
        const nested = direct.cause as MongoDuplicateKeyError;
        if (nested.code === 11000) {
            return nested;
        }
    }

    return null;
};

// Framework client errors (e.g. body-parser 413 payload-too-large, 400 bad
// request) carry their own HTTP status. Map only the statuses that have an
// approved code (docs/api-design.md §4) — no new codes are invented.
const APPROVED_STATUS_CODES: Record<number, ErrorCode> = {
    400: ERROR_CODES.VALIDATION_ERROR,
    401: ERROR_CODES.AUTH_UNAUTHORIZED,
    403: ERROR_CODES.FORBIDDEN,
    404: ERROR_CODES.NOT_FOUND,
    409: ERROR_CODES.DUPLICATE_RESOURCE,
};

const getApprovedClientStatus = (err: unknown): number | undefined => {
    if (typeof err !== "object" || err === null) {
        return undefined;
    }
    const candidate = err as { status?: unknown; statusCode?: unknown };
    const status =
        typeof candidate.status === "number"
            ? candidate.status
            : typeof candidate.statusCode === "number"
              ? candidate.statusCode
              : undefined;
    return status !== undefined && status in APPROVED_STATUS_CODES ? status : undefined;
};

const normalizeError = (err: unknown): NormalizedError => {
    if (err instanceof AppError) {
        return {
            statusCode: err.statusCode,
            code: err.code,
            message: err.message,
            details: err.details,
        };
    }

    if (err instanceof mongoose.Error.ValidationError) {
        const details: ErrorDetail[] = Object.values(err.errors).map((fieldError) => ({
            field: fieldError.path,
            message: fieldError.message,
        }));
        return {
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: "Validation failed",
            details,
        };
    }

    if (err instanceof mongoose.Error.CastError) {
        return {
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: "Invalid identifier format",
        };
    }

    const duplicateErr = extractDuplicateKeyError(err);
    if (duplicateErr) {
        return {
            statusCode: 409,
            code: ERROR_CODES.DUPLICATE_RESOURCE,
            message: "Duplicate resource value",
        };
    }

    if (isJsonSyntaxError(err)) {
        return {
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: "Invalid JSON request body",
        };
    }

    const clientStatus = getApprovedClientStatus(err);
    if (clientStatus !== undefined) {
        const message =
            err instanceof Error && err.message ? err.message : "Bad request";
        return {
            statusCode: clientStatus,
            code: APPROVED_STATUS_CODES[clientStatus],
            message,
        };
    }

    // Unexpected error: never expose internal details in production.
    const fallbackMessage =
        env.NODE_ENV !== "production" && err instanceof Error
            ? err.message
            : "Internal server error";

    return {
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: fallbackMessage,
    };
};

/**
 * Centralized Express error handler formatting all errors into the approved
 * error envelope (docs/api-design.md §2.2). No requestId — that middleware
 * is not approved (AP-14 excludes it).
 */
export const globalErrorHandler: ErrorRequestHandler = (
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
): void => {
    const normalized = normalizeError(err);

    if (normalized.statusCode >= 500) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        console.error("Unhandled error:", errorMessage);
        if (env.NODE_ENV !== "production" && err instanceof Error && err.stack) {
            console.error(err.stack);
        }
    }

    res.status(normalized.statusCode).json({
        success: false,
        message: normalized.message,
        error: {
            code: normalized.code,
            ...(normalized.details && normalized.details.length > 0
                ? { details: normalized.details }
                : {}),
        },
    });
};

export default globalErrorHandler;
