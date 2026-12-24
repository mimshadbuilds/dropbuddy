import { createAuthClient } from "better-auth/react"
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";
import { auth } from "./auth";

export const authClient = createAuthClient({
    baseURL: process.env.NEXT_PUBLIC_BASE_URL as string,
    plugins: [
        inferAdditionalFields<typeof auth>(), 
        jwtClient()
    ],
})

export const { signIn, signUp, useSession } = authClient;