import { Router } from "express";
import { DonationRequestController } from "./donationRequest.controller.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
    idParamSchema,
    createRequestBodySchema,
    editRequestBodySchema,
    updateStatusBodySchema,
    availableQuerySchema,
    paginationQuerySchema,
    manageQuerySchema,
} from "./donationRequest.validation.js";

const router = Router();

// Public: available (pending) requests.
router.get("/", validateRequest({ query: availableQuerySchema }), DonationRequestController.listAvailable);

// Authenticated: own requests / confirmed history.
router.get("/mine", authenticate, validateRequest({ query: paginationQuerySchema }), DonationRequestController.listMine);
router.get("/confirmed", authenticate, validateRequest({ query: paginationQuerySchema }), DonationRequestController.listConfirmed);

// Volunteer, admin: all requests with status filters.
router.get("/manage", authenticate, authorizeRoles("volunteer", "admin"), validateRequest({ query: manageQuerySchema }), DonationRequestController.listManage);

// :id — public for pending only; visibility enforced in the service.
router.get("/:id", validateRequest({ params: idParamSchema }), DonationRequestController.getById);

// Create: donor (not blocked), volunteer. Admins cannot create.
router.post("/", authenticate, authorizeRoles("donor", "volunteer"), validateRequest({ body: createRequestBodySchema }), DonationRequestController.create);

// Edit / delete: owner donors and admins.
router.patch("/:id", authenticate, authorizeRoles("donor", "admin"), validateRequest({ params: idParamSchema, body: editRequestBodySchema }), DonationRequestController.update);
router.delete("/:id", authenticate, authorizeRoles("donor", "admin"), validateRequest({ params: idParamSchema }), DonationRequestController.remove);

// Confirm: donor (incl. blocked), volunteer, admin — never the requester.
router.post("/:id/confirm", authenticate, authorizeRoles("donor", "volunteer", "admin"), validateRequest({ params: idParamSchema }), DonationRequestController.confirm);

// Status transitions: volunteer, admin; owner (donor) for own request while pending.
router.patch("/:id/status", authenticate, authorizeRoles("volunteer", "admin", "donor"), validateRequest({ params: idParamSchema, body: updateStatusBodySchema }), DonationRequestController.updateStatus);

export const DonationRequestRoutes = router;
