import { describe, expect, it } from "vite-plus/test";
import { dashboardStats, STUCK_SCORE, wrongDiagnosisLabel, type AttemptRecord } from "./dashboard";

const record = (
  nickname: string,
  score: number,
  correct: boolean,
  wrong: AttemptRecord["wrongGuesses"] = [],
  completedAt: string = "2026-12-16T10:00:00Z",
): AttemptRecord => ({
  id: `${nickname}-${completedAt}`,
  nickname,
  score,
  completedAt,
  probeCount: 3,
  correct,
  wrongGuesses: wrong,
});

describe("teacher dashboard aggregation", () => {
  it("handles an empty class", () => {
    expect(dashboardStats([])).toEqual({
      attempts: 0,
      students: 0,
      averageScore: 0,
      correct: 0,
      commonWrong: [],
      stuck: [],
    });
  });

  it("matches attempt data for scores and completion", () => {
    const stats = dashboardStats([
      record("Ada", 80, true),
      record("Ada", 40, false),
      record("Bo", 90, true),
    ]);
    expect(stats.attempts).toBe(3);
    expect(stats.students).toBe(2);
    expect(stats.averageScore).toBe(70);
    expect(stats.correct).toBe(2);
  });

  it("counts common wrong diagnoses across attempts", () => {
    const stats = dashboardStats([
      record("Ada", 20, false, [
        { target: "u1", kind: "sa0" },
        { target: "u2", kind: "open" },
      ]),
      record("Bo", 30, false, [{ target: "u1", kind: "sa0" }]),
      record("Cy", 60, true, [{ target: "u1", kind: "sa0" }]),
    ]);
    expect(stats.commonWrong).toEqual([
      { label: "sa0 at u1", count: 3 },
      { label: "open at u2", count: 1 },
    ]);
    expect(wrongDiagnosisLabel({ target: "u1", kind: "sa0" })).toBe("sa0 at u1");
  });

  it("flags students whose latest attempt needs help", () => {
    const stats = dashboardStats([
      record("Ada", 95, true, [], "2026-12-16T10:00:00Z"),
      record("Ada", STUCK_SCORE - 1, false, [], "2026-12-16T11:00:00Z"),
      record("Bo", 92, true),
    ]);
    expect(stats.stuck).toEqual([{ nickname: "Ada", attempts: 2, latestScore: 49 }]);
  });

  it("uses the latest attempt for each student", () => {
    const stats = dashboardStats([
      record("Ada", 10, false, [], "2026-12-15T10:00:00Z"),
      record("Ada", 70, true, [], "2026-12-16T10:00:00Z"),
    ]);
    expect(stats.stuck).toEqual([]);

    const stillStuck = dashboardStats([
      record("Ada", 70, true, [], "2026-12-15T10:00:00Z"),
      record("Ada", 10, false, [], "2026-12-16T10:00:00Z"),
    ]);
    expect(stillStuck.stuck).toEqual([{ nickname: "Ada", attempts: 2, latestScore: 10 }]);
  });
});
