import { z } from "zod";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../constants/errorCodes.js";
import {
    isKnownDistrict,
    isKnownUpazila,
    upazilaBelongsToDistrict,
} from "../constants/bangladeshLocations.js";

// Shared district/upazila validation (assignment: these fields are collected
// in registration, profile updates, donation requests and donor search).
// Values must exist in the vendored Bangladesh geocode dataset
// (constants/bangladeshLocations.ts — nuhil/bangladesh-geocode, MIT) and a
// district/upazila pair must match that dataset's hierarchy. Every backend
// schema accepting these fields reuses this module — do not re-declare the
// rules per feature.

/** Required district: present, non-empty, a known district name. */
export const districtFieldSchema = z
    .string()
    .min(1, "district is required")
    .refine((value) => isKnownDistrict(value), "Unknown district");

/** Required upazila: present, non-empty, a known upazila name. */
export const upazilaFieldSchema = z
    .string()
    .min(1, "upazila is required")
    .refine((value) => isKnownUpazila(value), "Unknown upazila");

interface LocationPair {
    district: string;
    upazila: string;
}

/**
 * Object-level refine for schemas where both values arrive together
 * (donor-search query, request creation): the upazila must belong to the
 * district per the dataset hierarchy.
 */
export const locationPairRefine = (data: LocationPair, ctx: z.RefinementCtx): void => {
    if (!upazilaBelongsToDistrict(data.district, data.upazila)) {
        ctx.addIssue({
            code: "custom",
            path: ["upazila"],
            message: "Upazila does not belong to the selected district",
        });
    }
};

/**
 * Pair refine for partial payloads where either half may be absent or null
 * (profile PATCH, request edit): only checked when both values are present.
 * When a payload changes just one half, the service validates the effective
 * pair against the stored value via `assertLocationPair`.
 */
export const optionalLocationPairRefine = (
    data: { district?: string | null; upazila?: string | null },
    ctx: z.RefinementCtx
): void => {
    if (data.district && data.upazila) {
        locationPairRefine({ district: data.district, upazila: data.upazila }, ctx);
    }
};

/**
 * Service-side guard for partial updates (profile PATCH, request edit),
 * where only one half of the pair may be changing: validates the effective
 * combination of stored value + provided change. Throws `400
 * VALIDATION_ERROR` — the same envelope a schema failure produces.
 */
export const assertLocationPair = (district: string | null, upazila: string | null): void => {
    if (district !== null && upazila !== null && !upazilaBelongsToDistrict(district, upazila)) {
        throw new AppError(
            400,
            "Validation failed",
            ERROR_CODES.VALIDATION_ERROR,
            [{ field: "body.upazila", message: "Upazila does not belong to the selected district" }]
        );
    }
};
