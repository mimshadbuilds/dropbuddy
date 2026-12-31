import { describe, it, expect, beforeEach, mock } from "bun:test";
import { AppError } from "../src/errors/AppError.js";
import { ERROR_CODES } from "../src/constants/errorCodes.js";

const mockEnv: { GEMINI_API_KEY: string | undefined } = {
    GEMINI_API_KEY: "test-gemini-key",
};

const mockGenerateContent = mock(async (_args: any) => ({
    text: "Mocked Gemini reply.",
}));

let capturedApiKey: string | undefined;

mock.module("../src/config/env.js", () => ({
    default: mockEnv,
}));

mock.module("@google/genai", () => ({
    GoogleGenAI: class MockGoogleGenAI {
        models = {
            generateContent: mockGenerateContent,
        };
        constructor(options: { apiKey?: string }) {
            capturedApiKey = options.apiKey;
        }
    },
}));

const { generateGeminiReply } = await import("../src/modules/chat/gemini.service.js");

describe("gemini.service.ts", () => {
    beforeEach(() => {
        mockEnv.GEMINI_API_KEY = "test-gemini-key";
        mockGenerateContent.mockReset();
        mockGenerateContent.mockResolvedValue({ text: "Mocked Gemini reply." });
    });

    it("throws a safe 502 AppError when GEMINI_API_KEY is missing", async () => {
        mockEnv.GEMINI_API_KEY = undefined;
        try {
            await generateGeminiReply({
                systemInstruction: "Be helpful.",
                history: [],
                message: "Hi",
            });
            throw new Error("Expected AppError for missing API key");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(502);
            expect((error as AppError).code).toBe(ERROR_CODES.INTERNAL_ERROR);
            expect((error as AppError).message).toBe("AI assistant is not configured");
        }
    });

    it("passes model, systemInstruction, ordered history, and current message to the SDK", async () => {
        const reply = await generateGeminiReply({
            systemInstruction: "DropBuddy system instruction",
            history: [
                { role: "user", text: "Hello" },
                { role: "model", text: "Hi there!" },
            ],
            message: "How does funding work?",
        });

        expect(reply).toBe("Mocked Gemini reply.");
        expect(capturedApiKey).toBe("test-gemini-key");
        expect(mockGenerateContent).toHaveBeenCalledTimes(1);

        const callArg = mockGenerateContent.mock.calls[0]?.[0];
        expect(callArg.model).toBe("gemini-2.5-flash");
        expect(callArg.config).toEqual({
            systemInstruction: "DropBuddy system instruction",
            httpOptions: { timeout: 15_000 },
        });
        expect(callArg.contents).toEqual([
            { role: "user", parts: [{ text: "Hello" }] },
            { role: "model", parts: [{ text: "Hi there!" }] },
            { role: "user", parts: [{ text: "How does funding work?" }] },
        ]);
    });

    it("throws a safe 502 AppError on empty or whitespace-only provider response", async () => {
        mockGenerateContent.mockResolvedValueOnce({ text: "   " });

        try {
            await generateGeminiReply({
                systemInstruction: "Be helpful.",
                history: [],
                message: "Hi",
            });
            throw new Error("Expected AppError for empty response");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(502);
            expect((error as AppError).code).toBe(ERROR_CODES.INTERNAL_ERROR);
            expect((error as AppError).message).toBe("AI assistant returned an empty response");
        }
    });

    it("throws a generic safe 502 AppError on provider exception without leaking secrets", async () => {
        mockGenerateContent.mockRejectedValueOnce(new Error("Upstream failure with key AIzaSecret123"));

        try {
            await generateGeminiReply({
                systemInstruction: "Be helpful.",
                history: [],
                message: "Hi",
            });
            throw new Error("Expected AppError for provider error");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(502);
            expect((error as AppError).code).toBe(ERROR_CODES.INTERNAL_ERROR);
            expect((error as AppError).message).toBe("AI assistant is temporarily unavailable");
            expect((error as AppError).message).not.toContain("AIzaSecret123");
            expect((error as AppError).message).not.toContain("Upstream failure");
        }
    });

    it("returns the generic safe 502 AppError when the SDK request times out", async () => {
        const timeoutError = Object.assign(new Error("The operation was aborted due to timeout"), {
            name: "AbortError",
        });
        mockGenerateContent.mockRejectedValueOnce(timeoutError);

        try {
            await generateGeminiReply({
                systemInstruction: "Be helpful.",
                history: [],
                message: "Hi",
            });
            throw new Error("Expected AppError for timeout");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(502);
            expect((error as AppError).code).toBe(ERROR_CODES.INTERNAL_ERROR);
            expect((error as AppError).message).toBe("AI assistant is temporarily unavailable");
            expect((error as AppError).message).not.toContain("timeout");
        }

        const callArg = mockGenerateContent.mock.calls[0]?.[0];
        expect(callArg.config.httpOptions.timeout).toBe(15_000);
    });
});
