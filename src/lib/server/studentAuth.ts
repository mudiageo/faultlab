import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import { getRequestEvent } from "$app/server";
import { db } from "#lib/server/db/index.ts";
import { classroom, student } from "#lib/server/db/school.schema.ts";

export const STUDENT_COOKIE = "fl-student";

/** Students receive an opaque token; only its hash is stored. */
export function hashStudentToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newStudentToken(): string {
  return randomBytes(24).toString("base64url");
}

export function newJoinCode(): string {
  return randomBytes(4).toString("base64url").toUpperCase().replace(/[^A-Z0-9]/g, "X");
}

export function setStudentCookie(token: string): void {
  getRequestEvent().cookies.set(STUDENT_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export function clearStudentCookie(): void {
  getRequestEvent().cookies.delete(STUDENT_COOKIE, { path: "/" });
}

export async function currentStudent() {
  const token = getRequestEvent().cookies.get(STUDENT_COOKIE);
  if (!token) return null;
  if (!db) error(503, "Database is not configured");

  const rows = await db
    .select({
      id: student.id,
      nickname: student.nickname,
      classId: student.classId,
      className: classroom.name,
    })
    .from(student)
    .innerJoin(classroom, eq(student.classId, classroom.id))
    .where(eq(student.tokenHash, hashStudentToken(token)))
    .limit(1);
  return rows[0] ?? null;
}
