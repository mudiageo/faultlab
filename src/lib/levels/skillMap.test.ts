import { describe, expect, it } from "vite-plus/test";
import { levels } from "./levels";
import { skillCategory, skillMap } from "./skillMap";

describe("skill map", () => {
  it("separates fault types from circuit types", () => {
    expect(skillCategory("stuck-at")).toBe("fault");
    expect(skillCategory("DELAY")).toBe("fault");
    expect(skillCategory("adder")).toBe("circuit");
  });

  it("aggregates level coverage and progress by skill", () => {
    const rows = skillMap(levels.slice(0, 2), {
      "l01-and": { completed: true, bestScore: 90, attempts: 2, updatedAt: 1 },
      "l02-or": { completed: false, bestScore: 40, attempts: 3, updatedAt: 1 },
    });

    const stuck = rows.find((row) => row.skill === "stuck-at");
    expect(stuck).toMatchObject({ category: "fault", levels: 2, completed: 1, attempts: 5, bestScore: 90 });
    expect(rows.find((row) => row.skill === "AND")).toMatchObject({
      category: "circuit",
      levels: 1,
      completed: 1,
    });
    expect(rows.some((row) => row.category === "fault")).toBe(true);
  });

  it("works with no progress", () => {
    const rows = skillMap(levels, {});
    expect(rows.length).toBeGreaterThan(3);
    expect(rows.every((row) => row.completed === 0 && row.bestScore === 0)).toBe(true);
  });
});
