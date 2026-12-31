import { describe, it, expect } from "bun:test";
import { MongoClient } from "mongodb";
import { getAuthMongoClient } from "../src/app/lib/mongo-client";

describe("getAuthMongoClient", () => {
    it("caches and reuses a single MongoClient on globalThis without connecting", () => {
        const previous = process.env.MONGODB_URI;
        process.env.MONGODB_URI = "mongodb://localhost:27017/dropbuddy-test";
        const cache = globalThis as unknown as Record<string, unknown>;
        delete cache.__dropbuddyAuthMongoClient;

        const first = getAuthMongoClient();
        const second = getAuthMongoClient();

        expect(first).toBeInstanceOf(MongoClient);
        expect(second).toBe(first);
        expect(cache.__dropbuddyAuthMongoClient).toBe(first);

        delete cache.__dropbuddyAuthMongoClient;
        if (previous === undefined) delete process.env.MONGODB_URI;
        else process.env.MONGODB_URI = previous;
    });
});
