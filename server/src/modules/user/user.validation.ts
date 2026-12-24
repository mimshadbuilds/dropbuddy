import { z } from "zod";
import {
    districtFieldSchema,
    upazilaFieldSchema,
    optionalLocationPairRefine,
} from "../../utils/locationValidation.js";

// Route parameter: MongoDB ObjectId (24 hex chars).
export const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/, "Invalid id format");
export const idParamSchema = z.object({
    id: objectIdSchema,
});

// Approved ImgBB image host (docs/external-services.md §2, AP-16). ImgBB
// serves image URLs from `https://i.ibb.co/...` — verified against the
// official ImgBB API response format (`url`, `display_url`, `image.url`).
const isValidImgbbUrl = (value: string): boolean => {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && url.hostname === "i.ibb.co";
    } catch {
        return false;
    }
};

// PATCH /auth/me body — only permitted profile fields. Email, role and
// status are never accepted here (email is read-only; role/status are
// server-controlled via the admin endpoints). district/upazila must exist
// in the vendored Bangladesh geocode dataset; when both are provided in
// one payload they must form a valid pair (a payload changing only one
// half is pair-checked against the stored value in user.service).
export const profileUpdateSchema = z
    .object({
        name: z.string().min(2).max(100).optional(),
        phone: z.string().nullable().optional(),
        bloodGroup: z.string().nullable().optional(),
        district: districtFieldSchema.nullable().optional(),
        upazila: upazilaFieldSchema.nullable().optional(),
        imageUrl: z.string().refine(isValidImgbbUrl, "Image URL must be HTTPS on an approved ImgBB domain").nullable().optional(),
    })
    .superRefine(optionalLocationPairRefine);

// GET /users query: pagination + search + role/status filters.
export const listQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().max(100).optional(),
    role: z.enum(["donor", "volunteer", "admin"]).optional(),
    status: z.enum(["active", "blocked"]).optional(),
});

// PATCH /users/:id/role body.
export const roleUpdateSchema = z.object({
    role: z.enum(["donor", "volunteer", "admin"]),
});

// PATCH /users/:id/status body.
export const statusUpdateSchema = z.object({
    status: z.enum(["active", "blocked"]),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
export type RoleUpdateInput = z.infer<typeof roleUpdateSchema>;
export type StatusUpdateInput = z.infer<typeof statusUpdateSchema>;
