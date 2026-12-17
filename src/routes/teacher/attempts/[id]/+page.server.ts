import { error, redirect } from "@sveltejs/kit";
import { flags } from "#lib/flags";
import {
  attemptCorrect,
  replaySteps,
  wrongGuesses,
} from "#lib/scoring/attemptLog.ts";
import { requireTeacher } from "#lib/server/auth.ts";
import { attemptForTeacher, feedbackForAttempt } from "#lib/server/schoolData.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  if (!flags.teacherMode) error(404, "Not found");
  if (!/^[0-9a-f-]{36}$/i.test(event.params.id)) error(404, "Attempt not found");
  if (!event.locals.user) redirect(303, "/teacher/login");

  const teacher = await requireTeacher(event);
  const attempt = await attemptForTeacher(teacher.id, event.params.id);
  const feedback = await feedbackForAttempt(teacher.id, event.params.id);
  return {
    attempt: {
      id: attempt.id,
      nickname: attempt.nickname,
      score: attempt.score,
      assignmentId: attempt.assignmentId,
    },
    steps: replaySteps(attempt.events),
    wrongGuesses: wrongGuesses(attempt.events),
    correct: attemptCorrect(attempt.events),
    feedback,
  };
};
