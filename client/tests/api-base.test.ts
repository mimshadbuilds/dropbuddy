import { describe, it, expect } from "bun:test";
import { DEV_API_BASE, resolveApiBase } from "../src/lib/api-base";

describe("resolveApiBase", () => {
    it("keeps the localhost:8080 default in development when unset", () => {
        expect(resolveApiBase(undefined, "development")).toBe(DEV_API_BASE);
    });

    it("uses a configured origin and strips trailing slashes", () => {
        expect(resolveApiBase("https://api.example.com/", "production")).toBe(
            "https://api.example.com",
        );
    });

    it("fails clearly in production when NEXT_PUBLIC_API_BASE_URL is missing", () => {
        expect(() => resolveApiBase(undefined, "production")).toThrow(
            "NEXT_PUBLIC_API_BASE_URL is required in production",
        );
    });

    it("rejects localhost, http, and invalid production URLs", () => {
        expect(() => resolveApiBase("http://localhost:8080", "production")).toThrow(
            "must use HTTPS in production",
        );
        expect(() => resolveApiBase("https://127.0.0.1:8080", "production")).toThrow(
            "must not point to localhost in production",
        );
        expect(() => resolveApiBase("not-a-url", "production")).toThrow(
            "must be a valid HTTP(S) origin",
        );
    });
});
