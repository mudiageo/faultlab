import { relations } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AttemptEvent } from "../../scoring/attemptLog";
import type { AssignmentFaultFilter, AssignmentSettings } from "../input";
import { user } from "./auth.schema";

/** A signed-in Better Auth user who is allowed to create classes. */
export const teacher = pgTable("teacher", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const classroom = pgTable(
  "classroom",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    teacherId: text("teacher_id")
      .notNull()
      .references(() => teacher.userId, { onDelete: "cascade" }),
    name: text("name").notNull(),
    joinCode: text("join_code").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("classroom_teacher_id_idx").on(table.teacherId),
    uniqueIndex("classroom_join_code_idx").on(table.joinCode),
  ],
);

/** Students have a nickname and an opaque token hash only — no names or emails. */
export const student = pgTable(
  "student",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classroom.id, { onDelete: "cascade" }),
    nickname: text("nickname").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("student_class_id_idx").on(table.classId)],
);

export const assignment = pgTable(
  "assignment",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classroom.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    circuitId: text("circuit_id").notNull(),
    faults: jsonb("faults").$type<AssignmentFaultFilter[]>().notNull(),
    settings: jsonb("settings").$type<AssignmentSettings>().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("assignment_class_id_idx").on(table.classId)],
);

export const attempt = pgTable(
  "attempt",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignment.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => student.id, { onDelete: "cascade" }),
    events: jsonb("events").$type<AttemptEvent[]>().notNull(),
    score: integer("score").notNull(),
    /** Server-side fault choice; never returned to students or the AI. */
    hiddenFault: jsonb("hidden_fault").$type<Record<string, unknown> | null>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    completedAt: timestamp("completed_at"),
  },
  (table) => [
    index("attempt_assignment_id_idx").on(table.assignmentId),
    index("attempt_student_id_idx").on(table.studentId),
  ],
);

export const feedback = pgTable("feedback", {
  id: uuid("id").defaultRandom().primaryKey(),
  attemptId: uuid("attempt_id")
    .notNull()
    .references(() => attempt.id, { onDelete: "cascade" }),
  draft: text("draft").notNull().default(""),
  final: text("final"),
  sentAt: timestamp("sent_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/** A live challenge session started by a teacher for an assignment. */
export const liveSession = pgTable(
  "live_session",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignment.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    status: text("status").$type<"active" | "ended">().notNull().default("active"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    endsAt: timestamp("ends_at"),
  },
  (table) => [
    index("live_session_assignment_id_idx").on(table.assignmentId),
    uniqueIndex("live_session_code_idx").on(table.code),
  ],
);

/** Anonymised participant progress for a live session. No nicknames exposed. */
export const liveParticipant = pgTable(
  "live_participant",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => liveSession.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => student.id, { onDelete: "cascade" }),
    status: text("status").$type<"joined" | "submitted">().notNull().default("joined"),
    score: integer("score"),
    correct: integer("correct"), // 0/1 for simple aggregate display
    joinedAt: timestamp("joined_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("live_participant_session_id_idx").on(table.sessionId),
    index("live_participant_student_id_idx").on(table.studentId),
    uniqueIndex("live_participant_session_student_idx").on(table.sessionId, table.studentId),
  ],
);

export const teacherRelations = relations(teacher, ({ one, many }) => ({
  user: one(user, { fields: [teacher.userId], references: [user.id] }),
  classes: many(classroom),
}));

export const classroomRelations = relations(classroom, ({ one, many }) => ({
  teacher: one(teacher, { fields: [classroom.teacherId], references: [teacher.userId] }),
  students: many(student),
  assignments: many(assignment),
}));

export const studentRelations = relations(student, ({ one, many }) => ({
  classroom: one(classroom, { fields: [student.classId], references: [classroom.id] }),
  attempts: many(attempt),
}));

export const assignmentRelations = relations(assignment, ({ one, many }) => ({
  classroom: one(classroom, { fields: [assignment.classId], references: [classroom.id] }),
  attempts: many(attempt),
  liveSessions: many(liveSession),
}));

export const liveSessionRelations = relations(liveSession, ({ one, many }) => ({
  assignment: one(assignment, { fields: [liveSession.assignmentId], references: [assignment.id] }),
  participants: many(liveParticipant),
}));

export const liveParticipantRelations = relations(liveParticipant, ({ one }) => ({
  session: one(liveSession, { fields: [liveParticipant.sessionId], references: [liveSession.id] }),
  student: one(student, { fields: [liveParticipant.studentId], references: [student.id] }),
}));

export const attemptRelations = relations(attempt, ({ one }) => ({
  assignment: one(assignment, { fields: [attempt.assignmentId], references: [assignment.id] }),
  student: one(student, { fields: [attempt.studentId], references: [student.id] }),
  feedback: one(feedback),
}));

export const feedbackRelations = relations(feedback, ({ one }) => ({
  attempt: one(attempt, { fields: [feedback.attemptId], references: [attempt.id] }),
}));
