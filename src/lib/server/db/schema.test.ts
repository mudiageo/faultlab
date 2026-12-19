import { describe, expect, it } from "vite-plus/test";
import { getTableConfig } from "drizzle-orm/pg-core";
import { assignment, attempt, classroom, feedback, liveParticipant, liveSession, student, teacher } from "./schema";

describe("school schema", () => {
  it("cascades class deletion to all dependent data", () => {
    for (const table of [classroom, student, assignment, attempt, feedback, liveSession, liveParticipant]) {
      const foreignKeys = getTableConfig(table).foreignKeys;
      expect(foreignKeys.length, `${getTableConfig(table).name} has no foreign key`).toBeGreaterThan(0);
      expect(
        foreignKeys.every((key) => key.onDelete === "cascade"),
        `${getTableConfig(table).name} has a non-cascading foreign key`,
      ).toBe(true);
    }
  });

  it("gives classes a unique join code and students a unique token hash", () => {
    const classConfig = getTableConfig(classroom);
    const studentConfig = getTableConfig(student);
    expect(
      [...classConfig.indexes, ...classConfig.uniqueConstraints].some((entry) =>
        "config" in entry && String(entry.config?.name ?? "").includes("join_code"),
      ),
    ).toBe(true);
    expect(studentConfig.columns.find((column) => column.name === "token_hash")?.isUnique).toBe(true);
    expect(getTableConfig(teacher).name).toBe("teacher");
  });
});
