import { redirect } from "@sveltejs/kit";
import { flags } from "#lib/flags";
import { teacherAssignmentDashboard } from "#lib/server/dashboardData.ts";
import { liveSessionAggregateForTeacher } from "#lib/server/schoolData.ts";
import { requireTeacher } from "#lib/server/auth.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  if (!flags.teacherMode || !flags.liveChallenge) redirect(303, `/teacher/assignments/${event.params.id}`);
  if (!event.locals.user) redirect(303, "/teacher/login");
  const { assignment, records, stats } = await teacherAssignmentDashboard(event, event.params.id);
  // Anonymised view: no nicknames, no per-student rows, no wrong-guess targets beyond aggregates.
  const uniqueStudents = new Set(records.map((r) => r.nickname)).size;
  const correctRate = stats.attempts === 0 ? 0 : Math.round((stats.correct / stats.attempts) * 100);

  let live = null;
  try {
    const teacher = await requireTeacher();
    live = await liveSessionAggregateForTeacher(teacher.id, event.params.id);
  } catch {
    live = null;
  }

  return {
    assignment: {
      id: assignment.id,
      title: assignment.title,
      className: assignment.className,
      circuitId: assignment.circuitId,
    },
    stats: {
      averageScore: stats.averageScore,
      attempts: stats.attempts,
      uniqueStudents,
      correctRate,
      commonWrongDiagnoses: stats.commonWrong,
    },
    live: live
      ? {
          code: live.session.code,
          status: live.session.status,
          total: live.aggregate.total,
          submitted: live.aggregate.submitted,
          correct: live.aggregate.correct,
          avgScore: live.aggregate.avgScore,
        }
      : null,
    generatedAt: new Date().toISOString(),
  };
};
