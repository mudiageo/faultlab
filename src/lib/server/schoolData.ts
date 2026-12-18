import { and, desc, eq } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import { db } from "#lib/server/db/index.ts";
import {
  assignment,
  attempt,
  classroom,
  feedback,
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
