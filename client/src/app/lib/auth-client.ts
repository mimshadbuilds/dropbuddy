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

/** Issues a JWKS-verifiable JWT for Express requests (docs/authentication.md §3.3). */
export async function getAuthJwtToken(): Promise<string | null> {
    const { data, error } = await authClient.token();
    return error || !data?.token ? null : data.token;
}