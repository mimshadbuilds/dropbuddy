import { z } from "zod";
import {
    districtFieldSchema,
    upazilaFieldSchema,
    locationPairRefine,
    optionalLocationPairRefine,
} from "../../utils/locationValidation.js";

// Route parameter: MongoDB ObjectId (24 hex chars).
export const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/, "Invalid id format");

export const idParamSchema = z.object({
    id: objectIdSchema,
});

// POST /requests body. Recipient district + upazila are required and must
// form a valid pair from the vendored Bangladesh geocode dataset
// (assignment; docs/database-design.md §3.3 does not list these fields —
// reported as a docs gap, frozen docs unchanged here).
const createRequestBodyBase = z.object({
    recipientName: z.string().min(1),
    recipientPhone: z.string().min(1),
    bloodGroup: z.string().min(1),
    hospital: z.string().min(1),
    address: z.string().min(1),
    district: districtFieldSchema,
    upazila: upazilaFieldSchema,
    donationDate: z.coerce.date(),
    message: z.string().nullable().optional(),
});

export const createRequestBodySchema = createRequestBodyBase.superRefine(locationPairRefine);

export type CreateRequestInput = z.infer<typeof createRequestBodySchema>;

// PATCH /requests/:id body — edit is partial (only provided fields change).
// Both schemas derive from the same base so the required-pair check never
// leaks into the partial variant: when both halves arrive they are
// pair-checked here; a payload changing only one half is pair-checked
// against the stored value in the service.
export const editRequestBodySchema = createRequestBodyBase
    .partial()
    .superRefine(optionalLocationPairRefine);

// PATCH /requests/:id/status body.
export const updateStatusBodySchema = z.object({
    status: z.enum(["done", "canceled"]),
});

// Query for the available-requests list: pagination + optional bloodGroup filter.
export const availableQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    bloodGroup: z.string().min(1).optional(),
});

// Query for the own/manage lists: pagination (+ optional status for manage).
export const paginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const manageQuerySchema = paginationQuerySchema.extend({
    status: z.enum(["pending", "inprogress", "done", "canceled"]).optional(),
});
