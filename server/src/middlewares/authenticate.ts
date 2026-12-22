import { NextFunction, Request, Response } from "express";
import env from "../config/env.js";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";
import { User } from "../modules/user/user.model.js";
import type { UserRole, UserStatus } from "../constants/roles.js";

type JoseModule = typeof import("jose");
type RemoteJwksFn = ReturnType<JoseModule["createRemoteJWKSet"]>;

let joseModulePromise: Promise<JoseModule> | null = null;
let cachedJwks: RemoteJwksFn | null = null;

// Lazily import jose and cache the remote JWKS (docs/authentication.md §4).
const getJoseAndJwks = async (): Promise<{
    jwtVerify: JoseModule["jwtVerify"];
    jwks: RemoteJwksFn;
}> => {
    if (!joseModulePromise) {
        joseModulePromise = import("jose");
    }
    const jose = await joseModulePromise;
    if (!cachedJwks) {
        cachedJwks = jose.createRemoteJWKSet(new URL(env.BETTER_AUTH_JWKS_URL));
    }
    return {
        jwtVerify: jose.jwtVerify,
        jwks: cachedJwks,
    };
};

const extractBearerJwt = (req: Request): string | null => {
    const authHeader = req.header("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return null;
    }
    const token = authHeader.slice(7).trim();
    return token.length > 0 ? token : null;
};

/**
 * Verifies the Better Auth JWT via remote JWKS, then loads the live user
 * from MongoDB. Only the verified identity and the live user record are
 * attached to req.user — role/status are never taken from the token.
 */
export const authenticate = async (
    req: Request,
    _res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const token = extractBearerJwt(req);
        if (!token) {
            throw new AppError(401, "Authentication required", ERROR_CODES.AUTH_UNAUTHORIZED);
        }

        let userId: string | undefined;
        try {
            const { jwtVerify, jwks } = await getJoseAndJwks();
            const { payload } = await jwtVerify(token, jwks, {
                issuer: env.BETTER_AUTH_URL,
                audience: env.BETTER_AUTH_URL,
            });
            if (typeof payload.sub !== "string") {
                throw new Error("JWT subject missing");
            }
            userId = payload.sub;
        } catch {
            throw new AppError(401, "Invalid or expired JWT token", ERROR_CODES.AUTH_UNAUTHORIZED);
        }

        if (!userId) {
            throw new AppError(401, "Invalid JWT subject", ERROR_CODES.AUTH_UNAUTHORIZED);
        }

        const user = await User.findById(userId).lean();
        if (!user) {
            throw new AppError(401, "Authenticated user not found", ERROR_CODES.AUTH_UNAUTHORIZED);
        }

        // `image` is a Better Auth-owned field not declared in the Mongoose
        // schema, so it is read defensively.
        const record = user as typeof user & { image?: string | null };

        req.user = {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            phone: user.phone ?? null,
            image: record.image ?? null,
            role: user.role as UserRole,
            status: user.status as UserStatus,
        };

        next();
    } catch (error) {
        next(error);
    }
};
