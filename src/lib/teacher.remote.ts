import { command, query, requested } from "$app/server";
import { requireTeacher } from "#lib/server/auth.ts";
import {
  createAssignment,
  createClass,
  deleteAssignment,
  deleteClass,
  listAssignments,
  listClasses,
  listStudents,
} from "#lib/server/schoolData.ts";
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
