import { redirect } from "@sveltejs/kit";
import { teacherAssignmentDashboard } from "#lib/server/dashboardData.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  if (!event.locals.user) redirect(303, "/teacher/login");
  const { assignment, records, stats } = await teacherAssignmentDashboard(event, event.params.id);
  return { assignment, records, stats };
};
