import { z } from "zod";

// POST /payments/init body. `amount` is an INTEGER IN POISHA (1 BDT =
// 100 poisha) — docs/database-design.md §3.4; `currency` must be BDT,
// the only approved settlement currency (docs/external-services.md §3).
// Identity (userId) is NEVER accepted here — it comes from req.user.
export const initBodySchema = z.object({
    amount: z.number().int().min(1, "amount must be a positive integer (poisha)"),
    currency: z.enum(["BDT"]),
});

export type InitBody = z.infer<typeof initBodySchema>;

// GET /payments/me, GET /payments — pagination per docs/api-design.md §5
// (page ≥ 1, limit ≤ 100, defaults 1/10).
export const paginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
});

export type PaymentPageQueryInput = z.infer<typeof paginationQuerySchema>;

// GET /payments/verify/:tranId — server-generated transaction references
// are UUID-based (`DB-<uuid>`); anything else can never match a record.
export const tranIdParamSchema = z.object({
    tranId: z
        .string()
        .min(1)
        .max(128)
        .regex(/^[A-Za-z0-9._-]+$/, "Invalid transaction id"),
});

export type TranIdParam = z.infer<typeof tranIdParamSchema>;
