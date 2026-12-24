import { Router } from "express";
import { PaymentController } from "./payment.controller.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { paginationQuerySchema } from "./payment.validation.js";

const router = Router();

// Admin payments: all records (docs/api-design.md §7.4 — Ad). Financial
// data stays admin-only; no endpoint exposes it to other roles.
router.get("/", authenticate, authorizeRoles("admin"), validateRequest({ query: paginationQuerySchema }), PaymentController.listAll);

export const PaymentAdminRoutes = router;
