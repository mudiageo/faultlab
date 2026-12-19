import { command, query, requested } from "$app/server";
import {
  assignmentsForClass,
  assignmentForStudent,
  joinClass,
  joinLiveSession,
  liveSessionForStudentByCode,
  markLiveParticipantSubmitted,
  saveAttempt,
} from "#lib/server/schoolData.ts";
import { normalizeJoinCode, normalizeNickname } from "#lib/server/input.ts";
import {
  clearStudentCookie,
  currentStudent,
  setStudentCookie,
} from "#lib/server/studentAuth.ts";
import { attemptCorrect, scoreFromEvents, validateAttemptEvents } from "./scoring/attemptLog.ts";

export const studentSession = query(async () => {
  const current = await currentStudent();
  if (!current) return null;
  return {
    classId: current.classId,
    className: current.className,
    nickname: current.nickname,
  };
});

export const studentAssignments = query(async () => {
  const current = await currentStudent();
  if (!current) return [];
  const rows = await assignmentsForClass(current.classId);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    circuitId: row.circuitId,
    createdAt: row.createdAt,
    settings: {
      mode: row.settings.mode,
      probeLimit: row.settings.probeLimit,
      dueAt: row.settings.dueAt,
    },
  }));
});

export const studentAssignment = query("unchecked", async ({ assignmentId }: { assignmentId: string }) => {
  const current = await currentStudent();
  if (!current) return null;
  if (typeof assignmentId !== "string") throw new Error("Invalid assignment id");
  const row = await assignmentForStudent(assignmentId, current.classId);
  return {
    id: row.id,
    title: row.title,
    circuitId: row.circuitId,
    settings: row.settings,
    faults: row.faults,
  };
});

export const joinClassWithNickname = command(
  "unchecked",
  async ({ joinCode, nickname }: { joinCode: unknown; nickname: unknown }) => {
    const code = normalizeJoinCode(joinCode);
    const name = normalizeNickname(nickname);
    if (!code || !name) throw new Error("Enter a join code and a short nickname");
    const result = await joinClass(code, name);
    setStudentCookie(result.token);
    await requested(studentSession, 1).refreshAll();
    await requested(studentAssignments, 1).refreshAll();
    return {
      classId: result.classId,
      className: result.className,
      nickname: result.student.nickname,
    };
  },
);

export const leaveStudentClass = command(async () => {
  clearStudentCookie();
  await requested(studentSession, 1).refreshAll();
  await requested(studentAssignments, 1).refreshAll();
  return { left: true };
});

export const submitStudentAttempt = command(
  "unchecked",
  async ({ assignmentId, events, liveSessionId }: { assignmentId: unknown; events: unknown; liveSessionId?: unknown }) => {
    if (typeof assignmentId !== "string") throw new Error("Invalid assignment id");
    const current = await currentStudent();
    if (!current) throw new Error("Join a class before submitting an attempt");
    await assignmentForStudent(assignmentId, current.classId);

    const log = validateAttemptEvents(events);
    const score = scoreFromEvents(log).total;
    const saved = await saveAttempt({
      assignmentId,
      studentId: current.id,
      events: log,
      score,
    });
    if (typeof liveSessionId === "string" && liveSessionId) {
      // best-effort; session/student ownership is constrained by assignment/class context above
      const correct = attemptCorrect(log);
      await markLiveParticipantSubmitted({ sessionId: liveSessionId, studentId: current.id, score, correct });
    }
    await requested(studentAssignments, 1).refreshAll();
    return saved;
  },
);

export const studentLiveSessionByCode = query("unchecked", async ({ code }: { code: string }) => {
  const current = await currentStudent();
  if (!current) return null;
  if (typeof code !== "string" || !code.trim()) return null;
  const row = await liveSessionForStudentByCode(code, current.classId);
  return {
    id: row.id,
    code: row.code,
    status: row.status,
    assignmentId: row.assignmentId,
    title: row.title,
    circuitId: row.circuitId,
    settings: row.settings,
    faults: row.faults,
  };
});

export const joinLiveSessionByCode = command("unchecked", async ({ code }: { code: unknown }) => {
  const current = await currentStudent();
  if (!current) throw new Error("Join a class before joining a live challenge");
  if (typeof code !== "string") throw new Error("Invalid live code");
  return joinLiveSession({ code, studentId: current.id, classId: current.classId });
});

