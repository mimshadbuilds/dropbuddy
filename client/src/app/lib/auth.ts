import { betterAuth } from "better-auth";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";

const client = new MongoClient(process.env.MONGODB_URI as string);
const db = client.db('dropbuddyDB');

export const auth = betterAuth({
    emailAndPassword: { 
    enabled: true, 
    // Sign-up never creates a session — the user is sent to /login to sign in.
    autoSignIn: false,
    },

    user: {
        additionalFields: {
            role: {
                type: ["donor", "volunteer", "admin"],
                input: false,
                defaultValue: 'donor'
            },
            // Server-controlled (BR-01 pattern): registrations are always
            // `active`; `blocked` only via the admin block/unblock endpoint.
            status: {
                type: "string",
                input: false,
                defaultValue: "active",
            },
            // Registration location — both must be present in the sign-up
            // payload (required: true → Better Auth rejects a missing field).
            district: {
                type: "string",
                input: true,
                required: true,
            },
            upazila: {
                type: "string",
                input: true,
                required: true,
            },
            // Donor blood group — lowercase enum values (AP-18); required at
            // sign-up and stored on the shared `users` collection.
            bloodGroup: {
                type: "string",
                input: true,
                required: true,
            },
        }
    },

    plugins: [
        jwt({ sessionCookieCache: true })
    ],
    session: {
        cookieCache: {
            enabled: true,
            strategy: 'jwt',
            maxAge: 7 * 24 * 60 * 60
        }
    },

    database: mongodbAdapter(db, {
    client,
    // usePlural: true → Better Auth stores users in the shared `users`
    // collection the Express backend reads (docs/authentication.md V-1).
    usePlural: true,
    }),
});