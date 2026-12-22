import { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";

/**
 * Handles unmatched routes with the approved 404 error envelope
 * (docs/api-design.md §4 — NOT_FOUND), forwarded through globalErrorHandler.
 */
export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
    next(
        new AppError(
            404,
            `Route not found: ${req.method} ${req.originalUrl}`,
            ERROR_CODES.NOT_FOUND
        )
    );
};

export default notFoundHandler;
