import { createAuthClient } from "better-auth/svelte";

/** Browser client for teacher sign-in/out. Students never need an account. */
export const authClient = createAuthClient();
