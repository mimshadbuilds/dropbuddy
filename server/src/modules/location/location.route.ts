import { Router } from "express";
import { LocationController } from "./location.controller.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { districtIdParamSchema } from "./location.validation.js";

const router = Router();

// Public (guests allowed): read-only Bangladesh location dataset for the
// registration form — no authenticate middleware, no writes.
router.get("/districts", LocationController.getDistricts);
router.get(
    "/districts/:districtId/upazilas",
    validateRequest({ params: districtIdParamSchema }),
    LocationController.getUpazilas,
);

export const LocationRoutes = router;
