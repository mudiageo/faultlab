import { and, desc, eq, sql } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import { db } from "#lib/server/db/index.ts";
import {
  assignment,
  attempt,
  classroom,
  feedback,
  liveParticipant,
  liveSession,
  student,
} from "#lib/server/db/school.schema.ts";
import {
  attemptCorrect,
  attemptProbeCount,
  wrongGuesses,
  type AttemptEvent,
} from "../scoring/attemptLog";
import type { AttemptRecord } from "../scoring/dashboard";
import type { AssignmentInput } from "./input";
import { hashStudentToken, newJoinCode, newStudentToken } from "./studentAuth";

function database() {
  if (!db) error(503, "Database is not configured");
  return db;
}

async function ownedClass(teacherId: string, classId: string) {
  const rows = await database()
    .select({ id: classroom.id })
    .from(classroom)
    .where(and(eq(classroom.id, classId), eq(classroom.teacherId, teacherId)))
    .limit(1);
  if (rows.length === 0) error(404, "Class not found");
  return rows[0]!;
}

export async function listClasses(teacherId: string) {
  return database()
    .select({
      id: classroom.id,
      name: classroom.name,
      joinCode: classroom.joinCode,
      createdAt: classroom.createdAt,
    })
    .from(classroom)
    .where(eq(classroom.teacherId, teacherId))
    .orderBy(desc(classroom.createdAt));
}

export async function createClass(teacherId: string, name: string) {
  const connection = database();
  for (let attemptNumber = 0; attemptNumber < 8; attemptNumber += 1) {
    const rows = await connection
      .insert(classroom)
      .values({ teacherId, name, joinCode: newJoinCode() })
      .onConflictDoNothing()
      .returning({ id: classroom.id, joinCode: classroom.joinCode });
    if (rows[0]) return rows[0];
  }
  error(500, "Could not create a unique join code");
}

export async function deleteClass(teacherId: string, classId: string): Promise<void> {
  await ownedClass(teacherId, classId);
  await database().delete(classroom).where(eq(classroom.id, classId));
}

export async function listStudents(teacherId: string, classId: string) {
  await ownedClass(teacherId, classId);
  return database()
    .select({ id: student.id, nickname: student.nickname, createdAt: student.createdAt })
    .from(student)
    .where(eq(student.classId, classId))
    .orderBy(student.nickname);
}

export async function listAssignments(teacherId: string, classId: string) {
  await ownedClass(teacherId, classId);
  return database()
    .select({
      id: assignment.id,
      title: assignment.title,
      circuitId: assignment.circuitId,
      faults: assignment.faults,
      settings: assignment.settings,
      createdAt: assignment.createdAt,
    })
    .from(assignment)
    .where(eq(assignment.classId, classId))
    .orderBy(desc(assignment.createdAt));
}

export async function createAssignment(teacherId: string, classId: string, input: AssignmentInput) {
  await ownedClass(teacherId, classId);
  const rows = await database()
    .insert(assignment)
    .values({
      classId,
      title: input.title,
      circuitId: input.circuitId,
      faults: input.faults,
      settings: input.settings,
    })
    .returning({ id: assignment.id });
  return rows[0]!;
}

export async function deleteAssignment(teacherId: string, assignmentId: string): Promise<void> {
  const rows = await database()
    .select({ id: assignment.id })
    .from(assignment)
    .innerJoin(classroom, eq(assignment.classId, classroom.id))
    .where(and(eq(assignment.id, assignmentId), eq(classroom.teacherId, teacherId)))
    .limit(1);
  if (rows.length === 0) error(404, "Assignment not found");
  await database().delete(assignment).where(eq(assignment.id, assignmentId));
}

export async function joinClass(joinCode: string, nickname: string) {
  const classes = await database()
    .select({ id: classroom.id, name: classroom.name })
    .from(classroom)
    .where(eq(classroom.joinCode, joinCode))
    .limit(1);
  const joinedClass = classes[0];
  if (!joinedClass) error(404, "Join code not found");

  const token = newStudentToken();
  const rows = await database()
    .insert(student)
    .values({
      classId: joinedClass.id,
      nickname,
      tokenHash: hashStudentToken(token),
    })
    .returning({ id: student.id, nickname: student.nickname });
  return { token, classId: joinedClass.id, className: joinedClass.name, student: rows[0]! };
}

export async function assignmentsForClass(classId: string) {
  return database()
    .select({
      id: assignment.id,
      title: assignment.title,
      circuitId: assignment.circuitId,
      settings: assignment.settings,
      createdAt: assignment.createdAt,
    })
    .from(assignment)
    .where(eq(assignment.classId, classId))
    .orderBy(desc(assignment.createdAt));
}

export async function assignmentForStudent(assignmentId: string, classId: string) {
  const rows = await database()
    .select({
      id: assignment.id,
      title: assignment.title,
      circuitId: assignment.circuitId,
      settings: assignment.settings,
      faults: assignment.faults,
    })
    .from(assignment)
    .where(and(eq(assignment.id, assignmentId), eq(assignment.classId, classId)))
    .limit(1);
  if (rows.length === 0) error(404, "Assignment not found");
  return rows[0]!;
}

export async function saveAttempt(input: {
  assignmentId: string;
  studentId: string;
  events: AttemptEvent[];
  score: number;
}) {
  const rows = await database()
    .insert(attempt)
    .values({
      assignmentId: input.assignmentId,
      studentId: input.studentId,
      events: input.events,
      score: input.score,
      completedAt: new Date(),
    })
    .returning({ id: attempt.id, score: attempt.score });
  return rows[0]!;
}

export async function assignmentForTeacher(teacherId: string, assignmentId: string) {
  const rows = await database()
    .select({
      id: assignment.id,
      title: assignment.title,
      circuitId: assignment.circuitId,
      settings: assignment.settings,
      className: classroom.name,
      classId: classroom.id,
    })
    .from(assignment)
    .innerJoin(classroom, eq(assignment.classId, classroom.id))
    .where(and(eq(assignment.id, assignmentId), eq(classroom.teacherId, teacherId)))
    .limit(1);
  if (rows.length === 0) error(404, "Assignment not found");
  return rows[0]!;
}

/** Only compact, aggregated facts leave the server; raw events stay for replay. */
export async function attemptsForAssignment(
  teacherId: string,
  assignmentId: string,
): Promise<AttemptRecord[]> {
  await assignmentForTeacher(teacherId, assignmentId);

  const rows = await database()
    .select({
      id: attempt.id,
      nickname: student.nickname,
      score: attempt.score,
      completedAt: attempt.completedAt,
      events: attempt.events,
    })
    .from(attempt)
    .innerJoin(student, eq(attempt.studentId, student.id))
    .where(eq(attempt.assignmentId, assignmentId))
    .orderBy(desc(attempt.completedAt));

  return rows.map((row) => ({
    id: row.id,
    nickname: row.nickname,
    score: row.score,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    probeCount: attemptProbeCount(row.events),
    correct: attemptCorrect(row.events),
    wrongGuesses: wrongGuesses(row.events),
  }));
}

export async function attemptForTeacher(teacherId: string, attemptId: string) {
  const rows = await database()
    .select({
      id: attempt.id,
      events: attempt.events,
      score: attempt.score,
      nickname: student.nickname,
      assignmentId: attempt.assignmentId,
    })
    .from(attempt)
    .innerJoin(student, eq(attempt.studentId, student.id))
    .innerJoin(assignment, eq(attempt.assignmentId, assignment.id))
    .innerJoin(classroom, eq(assignment.classId, classroom.id))
    .where(and(eq(attempt.id, attemptId), eq(classroom.teacherId, teacherId)))
    .limit(1);
  if (rows.length === 0) error(404, "Attempt not found");
  return rows[0]!;
}


function newLiveCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)]!;
  return code;
}

export async function createLiveSession(teacherId: string, assignmentId: string) {
  await assignmentForTeacher(teacherId, assignmentId);
  // end previous active sessions for this assignment to keep one active session simple
  await database()
    .update(liveSession)
    .set({ status: "ended", endsAt: new Date() })
    .where(and(eq(liveSession.assignmentId, assignmentId), eq(liveSession.status, "active")));
  for (let i = 0; i < 8; i += 1) {
    const rows = await database()
      .insert(liveSession)
      .values({ assignmentId, code: newLiveCode(), status: "active" })
      .onConflictDoNothing()
      .returning({ id: liveSession.id, code: liveSession.code, assignmentId: liveSession.assignmentId, status: liveSession.status, createdAt: liveSession.createdAt });
    if (rows[0]) return rows[0];
  }
  error(500, "Could not create a unique live session code");
}

export async function activeLiveSessionForAssignment(teacherId: string, assignmentId: string) {
  await assignmentForTeacher(teacherId, assignmentId);
  const rows = await database()
    .select({ id: liveSession.id, code: liveSession.code, status: liveSession.status, createdAt: liveSession.createdAt })
    .from(liveSession)
    .where(and(eq(liveSession.assignmentId, assignmentId), eq(liveSession.status, "active")))
    .orderBy(desc(liveSession.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function endLiveSession(teacherId: string, assignmentId: string) {
  await assignmentForTeacher(teacherId, assignmentId);
  await database()
    .update(liveSession)
    .set({ status: "ended", endsAt: new Date() })
    .where(and(eq(liveSession.assignmentId, assignmentId), eq(liveSession.status, "active")));
}

export async function liveSessionForStudentByCode(code: string, studentClassId: string) {
  const normalized = code.trim().toUpperCase();
  const rows = await database()
    .select({
      id: liveSession.id,
      code: liveSession.code,
      status: liveSession.status,
      assignmentId: liveSession.assignmentId,
      title: assignment.title,
      circuitId: assignment.circuitId,
      settings: assignment.settings,
      faults: assignment.faults,
      classId: assignment.classId,
    })
    .from(liveSession)
    .innerJoin(assignment, eq(liveSession.assignmentId, assignment.id))
    .where(and(eq(liveSession.code, normalized), eq(liveSession.status, "active")))
    .limit(1);
  const row = rows[0];
  if (!row || row.classId !== studentClassId) error(404, "Live session not found");
  return row;
}

export async function joinLiveSession(input: { code: string; studentId: string; classId: string }) {
  const session = await liveSessionForStudentByCode(input.code, input.classId);
  await database()
    .insert(liveParticipant)
    .values({ sessionId: session.id, studentId: input.studentId, status: "joined" })
    .onConflictDoNothing();
  return { sessionId: session.id, assignmentId: session.assignmentId, code: session.code };
}

export async function markLiveParticipantSubmitted(input: { sessionId: string; studentId: string; score: number; correct: boolean }) {
  await database()
    .update(liveParticipant)
    .set({ status: "submitted", score: input.score, correct: input.correct ? 1 : 0, updatedAt: new Date() })
    .where(and(eq(liveParticipant.sessionId, input.sessionId), eq(liveParticipant.studentId, input.studentId)));
}

export async function liveSessionAggregateForTeacher(teacherId: string, assignmentId: string) {
  await assignmentForTeacher(teacherId, assignmentId);
  const session = await activeLiveSessionForAssignment(teacherId, assignmentId);
  if (!session) return null;
  const rows = await database()
    .select({
      total: sql<number>`count(*)::int`,
      submitted: sql<number>`count(*) filter (where ${liveParticipant.status} = 'submitted')::int`,
      correct: sql<number>`coalesce(sum(case when ${liveParticipant.correct} = 1 then 1 else 0 end),0)::int`,
      avgScore: sql<number>`coalesce(round(avg(${liveParticipant.score}))::int,0)`,
    })
    .from(liveParticipant)
    .where(eq(liveParticipant.sessionId, session.id));
  const agg = rows[0] ?? { total: 0, submitted: 0, correct: 0, avgScore: 0 };
  return { session, aggregate: agg };
}
export async function feedbackForAttempt(teacherId: string, attemptId: string) {
  await attemptForTeacher(teacherId, attemptId);
  const rows = await database()
    .select({
      id: feedback.id,
      draft: feedback.draft,
      final: feedback.final,
      sentAt: feedback.sentAt,
      updatedAt: feedback.updatedAt,
    })
    .from(feedback)
    .where(eq(feedback.attemptId, attemptId))
    .limit(1);
  return rows[0] ?? null;
}

export async function saveFeedbackDraft(teacherId: string, attemptId: string, draft: string) {
  await attemptForTeacher(teacherId, attemptId);
  const existing = await database().select({ id: feedback.id }).from(feedback).where(eq(feedback.attemptId, attemptId)).limit(1);
  if (existing[0]) {
    const rows = await database().update(feedback).set({ draft, updatedAt: new Date() }).where(eq(feedback.id, existing[0].id)).returning({ id: feedback.id, draft: feedback.draft, final: feedback.final, sentAt: feedback.sentAt });
    return rows[0]!;
  }
  const rows = await database().insert(feedback).values({ attemptId, draft }).returning({ id: feedback.id, draft: feedback.draft, final: feedback.final, sentAt: feedback.sentAt });
  return rows[0]!;
}

export async function markFeedbackSent(teacherId: string, attemptId: string, finalText: string) {
  await attemptForTeacher(teacherId, attemptId);
  const existing = await database().select({ id: feedback.id }).from(feedback).where(eq(feedback.attemptId, attemptId)).limit(1);
  const now = new Date();
  if (existing[0]) {
    const rows = await database().update(feedback).set({ draft: finalText, final: finalText, sentAt: now, updatedAt: now }).where(eq(feedback.id, existing[0].id)).returning({ id: feedback.id, draft: feedback.draft, final: feedback.final, sentAt: feedback.sentAt });
    return rows[0]!;
  }
  const rows = await database().insert(feedback).values({ attemptId, draft: finalText, final: finalText, sentAt: now }).returning({ id: feedback.id, draft: feedback.draft, final: feedback.final, sentAt: feedback.sentAt });
  return rows[0]!;
}
