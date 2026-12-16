import { error, redirect } from "@sveltejs/kit";
import { flags } from "#lib/flags";
import { requireTeacher } from "#lib/server/auth.ts";
import { listAssignments } from "#lib/server/schoolData.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  if (!flags.teacherMode) error(404, "Not found");
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) error(404, "Class not found");

  let teacherId = "";
  try {
    teacherId = (await requireTeacher()).id;
  } catch {
    redirect(303, "/teacher/login");
  }

  await listAssignments(teacherId, params.id);
  return { classId: params.id };
};
