import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { getRequestEvent } from "$app/server";
import {
  BETTER_AUTH_SECRET,
  DATABASE_URL,
  GITHUB_CLIENT_ID,
  GITHUB_CLIENT_SECRET,
  ORIGIN,
  TEACHER_EMAILS,
} from "$app/env/private";
import { db } from "#lib/server/db/index.ts";
import { teacher } from "#lib/server/db/school.schema.ts";

export const auth = betterAuth({
  baseURL: ORIGIN || "http://localhost:5173",
  secret: BETTER_AUTH_SECRET || "dev-only-secret-change-me-before-real-auth-32chars",
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true },
  socialProviders: {
    github: {
      clientId: GITHUB_CLIENT_ID || "",
      clientSecret: GITHUB_CLIENT_SECRET || "",
    },
  },
  plugins: [
    sveltekitCookies(getRequestEvent), // make sure this is the last plugin in the array
  ],
});

/** Emails configured as teachers live in env, never in the repository. */
export function configuredTeacherEmails(): string[] {
  return TEACHER_EMAILS.split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isTeacherEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return configuredTeacherEmails().includes(normalized);
}

export function currentUser() {
  return getRequestEvent().locals.user ?? null;
}

function requireDb() {
  if (!db) error(503, "Database is not configured");
  return db;
}

/**
 * Teacher access check for every teacher remote function. Allowlisted emails
 * get a teacher row on first use; everyone else needs an existing row.
 */
export async function requireTeacher() {
  const user = currentUser();
  if (!user) error(401, "Sign in as a teacher first");
  const database = requireDb();

  if (isTeacherEmail(user.email)) {
    await database.insert(teacher).values({ userId: user.id }).onConflictDoNothing();
    return user;
  }

  const rows = await database
    .select({ userId: teacher.userId })
    .from(teacher)
    .where(eq(teacher.userId, user.id))
    .limit(1);
  if (rows.length === 0) error(403, "This account is not a teacher");
  return user;
}
