import { Router } from "express";
import { DonorSearchController } from "./donorSearch.controller.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { donorSearchSchema } from "./donorSearch.validation.js";

const router = Router();

// Public (guests allowed): donor search — all three criteria required,
// exact match, blocked donors included (no authenticate middleware).
router.get("/search", validateRequest({ query: donorSearchSchema }), DonorSearchController.search);

export const DonorSearchRoutes = router;
