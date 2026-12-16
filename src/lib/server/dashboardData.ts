import { error, type RequestEvent } from "@sveltejs/kit";
import { flags } from "#lib/flags";
import { requireTeacher } from "#lib/server/auth.ts";
import { assignmentForTeacher, attemptsForAssignment } from "#lib/server/schoolData.ts";
import { dashboardStats } from "../scoring/dashboard";

const UUID = /^[0-9a-f-]{36}$/i;

/** Shared guard and aggregation for dashboard, report and CSV export. */
export async function teacherAssignmentDashboard(event: RequestEvent, assignmentId: string) {
  if (!flags.teacherMode) error(404, "Not found");
  if (!UUID.test(assignmentId)) error(404, "Assignment not found");

  const teacher = await requireTeacher(event);
  const [assignment, records] = await Promise.all([
    assignmentForTeacher(teacher.id, assignmentId),
    attemptsForAssignment(teacher.id, assignmentId),
  ]);
  return { assignment, records, stats: dashboardStats(records) };
}
