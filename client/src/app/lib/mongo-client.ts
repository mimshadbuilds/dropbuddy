import { MongoClient } from "mongodb";

// Reuse one native MongoClient across warm Next.js serverless invocations in
// the same process instead of opening a new pool on every Better Auth init.
type CachedGlobal = typeof globalThis & {
    __dropbuddyAuthMongoClient?: MongoClient;
};

export function getAuthMongoClient(): MongoClient {
    const globalForAuth = globalThis as CachedGlobal;
    if (!globalForAuth.__dropbuddyAuthMongoClient) {
        globalForAuth.__dropbuddyAuthMongoClient = new MongoClient(process.env.MONGODB_URI as string);
    }
    return globalForAuth.__dropbuddyAuthMongoClient;
}
