import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { ChatController } from "./chat.controller.js";
import { chatBodySchema } from "./chat.validation.js";

const router = Router();

// Authenticated users across all roles may use the chatbot (AP-24).
router.post("/", authenticate, validateRequest({ body: chatBodySchema }), ChatController.sendMessage);

export const ChatRoutes = router;
