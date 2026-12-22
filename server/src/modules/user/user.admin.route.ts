import { Router } from "express";
import { UserController } from "./user.controller.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
    idParamSchema,
    listQuerySchema,
    roleUpdateSchema,
    statusUpdateSchema,
} from "./user.validation.js";

const router = Router();

// Admin user management: list/search users (pagination, search, role/status
// filters), promote/demote roles (BR-03), block/unblock (BR-06).
router.get("/", authenticate, authorizeRoles("admin"), validateRequest({ query: listQuerySchema }), UserController.listUsers);
router.patch("/:id/role", authenticate, authorizeRoles("admin"), validateRequest({ params: idParamSchema, body: roleUpdateSchema }), UserController.updateUserRole);
router.patch("/:id/status", authenticate, authorizeRoles("admin"), validateRequest({ params: idParamSchema, body: statusUpdateSchema }), UserController.updateUserStatus);

export const AdminUserRoutes = router;
