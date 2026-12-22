import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { getDatabaseStatus } from "../../config/db.js";
import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../constants/errorCodes.js";

// GET /health — public liveness + database status (docs/api-design.md §7.1).
// The database-down case uses an AppError with an approved code (INTERNAL_ERROR)
// because no service-unavailable code exists in the approved set (AP-14 scope).
const checkHealth = catchAsync(async (_req: Request, res: Response): Promise<void> => {
    const db = getDatabaseStatus();

    if (!db.isConnected) {
        throw new AppError(
            503,
            "Service unavailable: database disconnected",
            ERROR_CODES.INTERNAL_ERROR,
        );
    }

    sendResponse(res, {
        statusCode: 200,
        message: "Service is healthy",
        data: {
            status: "UP",
            database: db.status,
            timestamp: new Date().toISOString(),
        },
    });
});

export const HealthController = {
    checkHealth,
};
