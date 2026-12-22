import { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";
import type { ValidatedRequestData } from "../types/express.js";

export interface RequestValidators {
    params?: z.ZodType;
    query?: z.ZodType;
    body?: z.ZodType;
}

/**
 * Validates req.params, req.query and req.body using the supplied Zod
 * schemas (only the sections with a schema are validated). Parsed data is
 * stored in req.validated; validation failures go through the error
 * envelope with details (docs/api-design.md §2.2).
 */
export const validateRequest = (validators: RequestValidators): RequestHandler => {
    return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        const details: Array<{ field: string; message: string }> = [];
        const validated: ValidatedRequestData = {};

        for (const part of ["params", "query", "body"] as const) {
            const schema = validators[part];
            if (!schema) {
                continue;
            }
            const result = await schema.safeParse(req[part]);
            if (!result.success) {
                for (const issue of result.error.issues) {
                    details.push({
                        field: `${part}.${issue.path.join(".")}`,
                        message: issue.message,
                    });
                }
            } else {
                (validated as Record<string, unknown>)[part] = result.data;
            }
        }

        if (details.length > 0) {
            next(
                new AppError(400, "Validation failed", ERROR_CODES.VALIDATION_ERROR, details)
            );
            return;
        }

        req.validated = validated;
        next();
    };
};
