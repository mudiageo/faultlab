import { redirect } from "@sveltejs/kit";
import { wrongDiagnosisLabel } from "#lib/scoring/dashboard.ts";
import { attemptsCsv } from "#lib/scoring/export.ts";
import { teacherAssignmentDashboard } from "#lib/server/dashboardData.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async (event) => {
  if (!event.locals.user) redirect(303, "/teacher/login");
  const { assignment, records } = await teacherAssignmentDashboard(event, event.params.id);

  const csv = attemptsCsv(
    records.map((record) => ({
      assignment: assignment.title,
      nickname: record.nickname,
      score: record.score,
      completedAt: record.completedAt ?? "",
      probes: record.probeCount,
      correct: record.correct,
      wrongGuesses: record.wrongGuesses.map(wrongDiagnosisLabel).join("; "),
    })),
  );

  const fileName = `faultlab-${assignment.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "attempts"}.csv`;
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${fileName}"`,
      "cache-control": "no-store",
    },
  });
};
