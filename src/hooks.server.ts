import { auth } from "#lib/server/auth.ts";
import { svelteKitHandler } from "better-auth/svelte-kit";
import { building } from "$app/env";
import { DATABASE_URL } from "$app/env/private";
import type { Handle } from "@sveltejs/kit/hooks";

export const handle: Handle = async ({ event, resolve }) => {
  if (DATABASE_URL) {
    try {
      const session = await auth.api.getSession({ headers: event.request.headers });
      if (session) {
        event.locals.session = session.session;
        event.locals.user = session.user;
      }
    } catch {
      // Auth tables may not exist yet on a fresh database; public pages still load.
    }
  }

  return svelteKitHandler({ event, resolve, auth, building });
};
