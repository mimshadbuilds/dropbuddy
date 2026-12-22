import { Router } from "express";
import { UserController } from "./user.controller.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { profileUpdateSchema } from "./user.validation.js";

const router = Router();

// Profile (any authenticated user). Blocked users are not rejected here
// (BR-06: the block applies only to request creation).
router.get("/me", authenticate, UserController.getMe);
router.patch("/me", authenticate, validateRequest({ body: profileUpdateSchema }), UserController.updateMe);

export const UserRoutes = router;
