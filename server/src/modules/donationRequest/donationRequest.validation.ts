import { z } from "zod";

// Route parameter: MongoDB ObjectId (24 hex chars).
export const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/, "Invalid id format");

export const idParamSchema = z.object({
    id: objectIdSchema,
});

// POST /requests body.
export const createRequestBodySchema = z.object({
    recipientName: z.string().min(1),
    recipientPhone: z.string().min(1),
    bloodGroup: z.string().min(1),
    hospital: z.string().min(1),
    address: z.string().min(1),
    donationDate: z.coerce.date(),
    message: z.string().nullable().optional(),
});

export type CreateRequestInput = z.infer<typeof createRequestBodySchema>;

// PATCH /requests/:id body — edit is partial (only provided fields change).
export const editRequestBodySchema = createRequestBodySchema.partial();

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
