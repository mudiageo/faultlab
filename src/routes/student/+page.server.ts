import { error } from "@sveltejs/kit";
import { flags } from "#lib/flags";

export const load = () => {
  if (!flags.teacherMode) error(404, "Not found");
  return {};
};
