import { z } from "zod";
import {
    districtFieldSchema,
    upazilaFieldSchema,
    locationPairRefine,
} from "../../utils/locationValidation.js";

// GET /donors/search query — all three search criteria are required
// (assignment donor-search requirement): a search missing any one of
// bloodGroup / district / upazila is rejected with a validation error.
// district/upazila must exist in the vendored Bangladesh geocode dataset
// and form a valid pair (utils/locationValidation.ts). Matching is exact
// on all three together; pagination follows docs/api-design.md §5
// (page ≥ 1, limit ≤ 100, defaults 1/10).
export const donorSearchSchema = z
    .object({
        bloodGroup: z.string().min(1, "bloodGroup is required"),
        district: districtFieldSchema,
        upazila: upazilaFieldSchema,
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(10),
    })
    .superRefine(locationPairRefine);

export type DonorSearchQuery = z.infer<typeof donorSearchSchema>;
