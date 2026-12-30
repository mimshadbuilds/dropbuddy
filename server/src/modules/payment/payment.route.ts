import { Router } from "express";
import { PaymentController } from "./payment.controller.js";
import { PaymentAdminRoutes } from "./payment.admin.route.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
    initBodySchema,
    paginationQuerySchema,
    tranIdParamSchema,
} from "./payment.validation.js";

const router = Router();

// Contribution initiation — authentication required; all three roles may
// contribute (BR-11, AP-24). Guests may view the funding page but never
// reach this endpoint.
router.post(
    "/init",
    authenticate,
    authorizeRoles("donor", "volunteer", "admin"),
    validateRequest({ body: initBodySchema }),
    PaymentController.init
);

// Own payment history and on-demand re-validation (self-scoped).
router.get("/me", authenticate, validateRequest({ query: paginationQuerySchema }), PaymentController.listMine);
router.get(
    "/verify/:tranId",
    authenticate,
    validateRequest({ params: tranIdParamSchema }),
    PaymentController.verify
);

// SSLCommerz gateway callbacks — PUBLIC (no JWT): the gateway cannot carry
// our tokens. Each callback is confirmed server-to-server (validateByValId /
// queryByTranId) before any state change, and answers `303` to the fixed
// client result pages. Bodies are application/x-www-form-urlencoded, parsed
// by express.urlencoded in app.ts (docs/api-design.md §6.1).
router.post("/sslcommerz/success", PaymentController.sslcommerzSuccess);
router.post("/sslcommerz/fail", PaymentController.sslcommerzFail);
router.post("/sslcommerz/cancel", PaymentController.sslcommerzCancel);
router.post("/sslcommerz/ipn", PaymentController.sslcommerzIpn);

// Stripe webhook — PUBLIC; the raw body is preserved by express.raw in app.ts
// before express.json, and authenticity comes solely from the signature check.
router.post("/webhook/stripe", PaymentController.stripeWebhook);

// Admin listing (GET /payments — Ad, docs/api-design.md §7.4) mounted on
// the same /payments prefix so the registry keeps a single entry.
router.use(PaymentAdminRoutes);

export const PaymentRoutes = router;
