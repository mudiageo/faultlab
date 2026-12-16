import { describe, expect, it } from "vite-plus/test";
import { attemptsCsv, csvCell, type AttemptCsvRow } from "./export";

const row: AttemptCsvRow = {
  assignment: "Week 1, inverter",
  nickname: 'O"Neil',
  score: 85,
  completedAt: "2026-12-16T10:00:00Z",
  probes: 4,
  correct: true,
  wrongGuesses: "sa0 at u1",
};

describe("teacher CSV export", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(csvCell("a\nb")).toBe('"a\nb"');
  });

  it("writes a header and one row per attempt", () => {
    const csv = attemptsCsv([row]);
    expect(csv.split("\r\n")[0]).toBe(
      "Assignment,Nickname,Score,Completed,Probes,Correct,Wrong diagnoses",
    );
    expect(csv).toContain('"Week 1, inverter"');
    expect(csv).toContain('"O""Neil"');
    expect(csv).toContain(",85,2026-12-16T10:00:00Z,4,yes,sa0 at u1");
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("still produces a header with no attempts", () => {
    expect(attemptsCsv([])).toBe(
      "Assignment,Nickname,Score,Completed,Probes,Correct,Wrong diagnoses\r\n",
    );
  });
});
