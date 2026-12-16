import { error, redirect } from "@sveltejs/kit";
import { flags } from "#lib/flags";
import { requireTeacher } from "#lib/server/auth.ts";

export const load = async () => {
  if (!flags.teacherMode) error(404, "Not found");

  let allowed = false;
  try {
    await requireTeacher();
    allowed = true;
  } catch {
    allowed = false;
  }
  if (!allowed) redirect(303, "/teacher/login");

  return {};
};
