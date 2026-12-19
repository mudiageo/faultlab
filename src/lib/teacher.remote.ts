import { command, query, requested } from "$app/server";
import { AI_API_KEY, AI_MODEL } from "$app/env/private";
import { requireTeacher } from "#lib/server/auth.ts";
import {
  activeLiveSessionForAssignment,
  attemptForTeacher,
  createAssignment,
  createClass,
  createLiveSession,
  deleteAssignment,
  deleteClass,
  endLiveSession,
  feedbackForAttempt,
  listAssignments,
  listClasses,
  listStudents,
  liveSessionAggregateForTeacher,
  markFeedbackSent,
  saveFeedbackDraft,
} from "#lib/server/schoolData.ts";
import { draftFeedback, sanitizeFeedbackText, type FeedbackInput } from "#lib/ai/feedback.ts";
import { createGeminiFeedbackProvider } from "#lib/ai/gemini.ts";
import { attemptCorrect, attemptProbeCount, wrongGuesses } from "#lib/scoring/attemptLog.ts";
import { wrongDiagnosisLabel } from "#lib/scoring/dashboard.ts";
import { normalizeAssignmentInput, normalizeClassName } from "#lib/server/input.ts";

export const teacherClasses = query(async () => {
  const teacher = await requireTeacher();
  return listClasses(teacher.id);
});

export const classAssignments = query("unchecked", async ({ classId }: { classId: string }) => {
  const teacher = await requireTeacher();
  if (typeof classId !== "string") throw new Error("Invalid class id");
  return listAssignments(teacher.id, classId);
});

export const classStudents = query("unchecked", async ({ classId }: { classId: string }) => {
  const teacher = await requireTeacher();
  if (typeof classId !== "string") throw new Error("Invalid class id");
  return listStudents(teacher.id, classId);
});

export const createClassForTeacher = command(
  "unchecked",
  async ({ name }: { name: unknown }) => {
    const teacher = await requireTeacher();
    const clean = normalizeClassName(name);
    if (!clean) throw new Error("Enter a class name of 1-60 characters");
    const created = await createClass(teacher.id, clean);
    await requested(teacherClasses, 10).refreshAll();
    return created;
  },
);

export const removeClassForTeacher = command(
  "unchecked",
  async ({ classId }: { classId: unknown }) => {
    const teacher = await requireTeacher();
    if (typeof classId !== "string") throw new Error("Invalid class id");
    await deleteClass(teacher.id, classId);
    await requested(teacherClasses, 10).refreshAll();
    await requested(classAssignments, 20).refreshAll();
    return { deleted: true };
  },
);

export const createAssignmentForTeacher = command(
  "unchecked",
  async ({ classId, input }: { classId: unknown; input: unknown }) => {
    const teacher = await requireTeacher();
    if (typeof classId !== "string") throw new Error("Invalid class id");
    const clean = normalizeAssignmentInput(input);
    if (!clean) throw new Error("Check the circuit, faults and assignment settings");
    const created = await createAssignment(teacher.id, classId, clean);
    await requested(classAssignments, 20).refreshAll();
    return created;
  },
);

export const removeAssignmentForTeacher = command(
  "unchecked",
  async ({ assignmentId }: { assignmentId: unknown }) => {
    const teacher = await requireTeacher();
    if (typeof assignmentId !== "string") throw new Error("Invalid assignment id");
    await deleteAssignment(teacher.id, assignmentId);
    await requested(classAssignments, 20).refreshAll();
    return { deleted: true };
  },
);

export const attemptFeedback = query("unchecked", async ({ attemptId }: { attemptId: string }) => {
  const teacher = await requireTeacher();
  if (typeof attemptId !== "string") throw new Error("Invalid attempt id");
  return feedbackForAttempt(teacher.id, attemptId);
});

export const draftAttemptFeedback = command(
  "unchecked",
  async ({ attemptId }: { attemptId: unknown }) => {
    const teacher = await requireTeacher();
    if (typeof attemptId !== "string") throw new Error("Invalid attempt id");
    const attempt = await attemptForTeacher(teacher.id, attemptId);
    const input: FeedbackInput = {
      nickname: attempt.nickname,
      score: attempt.score,
      correct: attemptCorrect(attempt.events),
      probeCount: attemptProbeCount(attempt.events),
      wrongGuesses: wrongGuesses(attempt.events).map(wrongDiagnosisLabel),
    };
    let draft = draftFeedback(input);
    if (AI_API_KEY) {
      try {
        draft = await createGeminiFeedbackProvider({ apiKey: AI_API_KEY, model: AI_MODEL }).draft(
          input,
        );
      } catch {
        // AI is optional; keep the local draft if the provider fails.
      }
    }
    const saved = await saveFeedbackDraft(teacher.id, attemptId, draft);
    await requested(attemptFeedback, 10).refreshAll();
    return saved;
  },
);

export const saveAttemptFeedback = command(
  "unchecked",
  async ({ attemptId, text }: { attemptId: unknown; text: unknown }) => {
    const teacher = await requireTeacher();
    if (typeof attemptId !== "string") throw new Error("Invalid attempt id");
    const draft = sanitizeFeedbackText(text);
    if (!draft) throw new Error("Feedback cannot be empty");
    const saved = await saveFeedbackDraft(teacher.id, attemptId, draft);
    await requested(attemptFeedback, 10).refreshAll();
    return saved;
  },
);

export const sendAttemptFeedback = command(
  "unchecked",
  async ({ attemptId, text }: { attemptId: unknown; text: unknown }) => {
    const teacher = await requireTeacher();
    if (typeof attemptId !== "string") throw new Error("Invalid attempt id");
    const finalText = sanitizeFeedbackText(text);
    if (!finalText) throw new Error("Feedback cannot be empty");
    const saved = await markFeedbackSent(teacher.id, attemptId, finalText);
    await requested(attemptFeedback, 10).refreshAll();
    return saved;
  },
);


export const teacherLiveSession = query("unchecked", async ({ assignmentId }: { assignmentId: string }) => {
  const teacher = await requireTeacher();
  if (typeof assignmentId !== "string") throw new Error("Invalid assignment id");
  return activeLiveSessionForAssignment(teacher.id, assignmentId);
});

export const startLiveSession = command("unchecked", async ({ assignmentId }: { assignmentId: unknown }) => {
  const teacher = await requireTeacher();
  if (typeof assignmentId !== "string") throw new Error("Invalid assignment id");
  const session = await createLiveSession(teacher.id, assignmentId);
  await requested(teacherLiveSession, 5).refreshAll();
  return session;
});

export const stopLiveSession = command("unchecked", async ({ assignmentId }: { assignmentId: unknown }) => {
  const teacher = await requireTeacher();
  if (typeof assignmentId !== "string") throw new Error("Invalid assignment id");
  await endLiveSession(teacher.id, assignmentId);
  await requested(teacherLiveSession, 5).refreshAll();
  return { ended: true };
});
