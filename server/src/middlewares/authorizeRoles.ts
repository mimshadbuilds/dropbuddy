import { NextFunction, Request, RequestHandler, Response } from "express";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";
import type { UserRole } from "../constants/roles.js";

/**
 * Deny-by-default role guard: requires an authenticated user whose live
 * role is in the allowed list. Never reads roles from client input.
 */
export const authorizeRoles = (...allowedRoles: UserRole[]): RequestHandler => {
    return (req: Request, _res: Response, next: NextFunction): void => {
        if (!req.user) {
            next(new AppError(401, "Authentication required", ERROR_CODES.AUTH_UNAUTHORIZED));
            return;
        }

        if (!allowedRoles.includes(req.user.role)) {
            next(
                new AppError(
                    403,
                    "You do not have permission to access this resource",
                    ERROR_CODES.FORBIDDEN
                )
            );
            return;
        }

        next();
    };
};
