import { describe, it, expect } from "bun:test";
import { proxy, config } from "../src/proxy";
import { NextRequest } from "next/server";

describe("dashboard proxy", () => {
    it("matches /dashboard and its subroutes", () => {
        expect(config.matcher).toEqual(["/dashboard/:path*"]);
    });

    it("redirects unauthenticated dashboard navigation to /login", async () => {
        const res = proxy(new NextRequest("http://localhost:3000/dashboard"));
        expect(res.status).toBe(307);
        const location = res.headers.get("location") ?? "";
        expect(location).toContain("/login");
        expect(location).toContain("reason=session-required");
    });
});
