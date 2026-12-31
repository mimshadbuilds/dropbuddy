import { GoogleGenAI } from "@google/genai";
import env from "../../config/env.js";
import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../constants/errorCodes.js";

export interface GeminiHistoryTurn {
    role: "user" | "model";
    text: string;
}

export interface GenerateGeminiReplyInput {
    systemInstruction: string;
    history: GeminiHistoryTurn[];
    message: string;
}

const DEFAULT_MODEL = "gemini-2.5-flash";
const REQUEST_TIMEOUT_MS = 15_000;

let client: GoogleGenAI | null = null;

const getGeminiClient = (): GoogleGenAI => {
    if (!env.GEMINI_API_KEY) {
        throw new AppError(502, "AI assistant is not configured", ERROR_CODES.INTERNAL_ERROR);
    }
    if (!client) {
        client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    }
    return client;
};

/**
 * Sends a stateless conversation (bounded history + current message) to Gemini
 * using the official @google/genai SDK. Provider errors and credentials are
 * never exposed to clients.
 */
export const generateGeminiReply = async (
    input: GenerateGeminiReplyInput,
): Promise<string> => {
    const ai = getGeminiClient();

    const contents = [
        ...input.history.map((turn) => ({
            role: turn.role,
            parts: [{ text: turn.text }],
        })),
        {
            role: "user" as const,
            parts: [{ text: input.message }],
        },
    ];

    try {
        const response = await ai.models.generateContent({
            model: DEFAULT_MODEL,
            contents,
            config: {
                systemInstruction: input.systemInstruction,
                httpOptions: { timeout: REQUEST_TIMEOUT_MS },
            },
        });
        const text = response.text?.trim();
        if (!text) {
            throw new AppError(502, "AI assistant returned an empty response", ERROR_CODES.INTERNAL_ERROR);
        }
        return text;
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }
        throw new AppError(502, "AI assistant is temporarily unavailable", ERROR_CODES.INTERNAL_ERROR);
    }
};
