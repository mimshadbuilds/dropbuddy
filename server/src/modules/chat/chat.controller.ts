import type { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { sendChatMessage } from "./chat.service.js";
import type { ChatBody } from "./chat.validation.js";

const sendMessage = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const body = req.validated?.body as ChatBody;
    const data = await sendChatMessage(body);
    sendResponse(res, {
        statusCode: 200,
        message: "Chat response generated",
        data,
    });
});

export const ChatController = { sendMessage };
