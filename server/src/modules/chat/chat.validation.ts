import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_HISTORY_TURNS = 10;

export const chatHistoryTurnSchema = z.object({
    role: z.enum(["user", "model"]),
    text: z.string().trim().min(1, "History text is required").max(MAX_MESSAGE_LENGTH),
});

export const chatBodySchema = z.object({
    message: z
        .string()
        .trim()
        .min(1, "Message is required")
        .max(MAX_MESSAGE_LENGTH, `Message must be at most ${MAX_MESSAGE_LENGTH} characters`),
    history: z
        .array(chatHistoryTurnSchema)
        .max(MAX_HISTORY_TURNS, `History must contain at most ${MAX_HISTORY_TURNS} turns`)
        .optional()
        .default([]),
});

export type ChatBody = z.infer<typeof chatBodySchema>;
