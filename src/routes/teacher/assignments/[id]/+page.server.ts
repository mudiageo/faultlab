import { redirect } from "@sveltejs/kit";
import { teacherAssignmentDashboard } from "#lib/server/dashboardData.ts";
import { activeLiveSessionForAssignment } from "#lib/server/schoolData.ts";
import { requireTeacher } from "#lib/server/auth.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  if (!event.locals.user) redirect(303, "/teacher/login");
  const { assignment, records, stats } = await teacherAssignmentDashboard(event, event.params.id);
  const teacher = await requireTeacher(event);
  const liveSession = await activeLiveSessionForAssignment(teacher.id, event.params.id).catch(() => null);
  return { assignment, records, stats, liveSession };
};
