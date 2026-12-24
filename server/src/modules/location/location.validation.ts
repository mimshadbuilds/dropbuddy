import { z } from "zod";

// Route parameter: the dataset's district id (a non-empty string such as
// "38"). Existence is checked in the service (404 for an unknown id); this
// schema only guarantees a well-formed parameter.
export const districtIdParamSchema = z.object({
    districtId: z.string().min(1, "districtId is required"),
});
