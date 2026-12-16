import type { WrongGuess } from "./attemptLog";

/** Compact attempt view returned by the server for teacher aggregation. */
export type AttemptRecord = {
  id: string;
  nickname: string;
  score: number;
  completedAt: string | null;
  probeCount: number;
  correct: boolean;
  wrongGuesses: WrongGuess[];
};

export type WrongDiagnosisCount = { label: string; count: number };
export type StuckStudent = { nickname: string; attempts: number; latestScore: number };

export type DashboardStats = {
  attempts: number;
  students: number;
  averageScore: number;
  correct: number;
  commonWrong: WrongDiagnosisCount[];
  stuck: StuckStudent[];
};

/** Below this score an attempt is treated as needing teacher attention. */
export const STUCK_SCORE = 50;

/** Serialized route data widens literal kinds to string, so accept plain text. */
export function wrongDiagnosisLabel(guess: { target: string; kind: string; to?: string }): string {
  return `${guess.kind} at ${guess.target}`;
}

/** Aggregate attempt records; all inputs come from the teacher's own classes. */
export function dashboardStats(records: AttemptRecord[]): DashboardStats {
  if (records.length === 0) {
    return { attempts: 0, students: 0, averageScore: 0, correct: 0, commonWrong: [], stuck: [] };
  }

  const wrongCounts = new Map<string, number>();
  const byStudent = new Map<
    string,
    { attempts: number; latestScore: number; latestAt: number; needsHelp: boolean }
  >();
  let total = 0;
  let correct = 0;

  for (const record of records) {
    total += record.score;
    if (record.correct) correct += 1;

    for (const guess of record.wrongGuesses) {
      const label = wrongDiagnosisLabel(guess);
      wrongCounts.set(label, (wrongCounts.get(label) ?? 0) + 1);
    }

    const time = record.completedAt ? Date.parse(record.completedAt) : 0;
    const needsHelp = !record.correct || record.score < STUCK_SCORE;
    const existing = byStudent.get(record.nickname);
    if (!existing) {
      byStudent.set(record.nickname, {
        attempts: 1,
        latestScore: record.score,
        latestAt: time,
        needsHelp,
      });
    } else {
      existing.attempts += 1;
      if (time >= existing.latestAt) {
        existing.latestAt = time;
        existing.latestScore = record.score;
        existing.needsHelp = needsHelp;
      }
    }
  }

  const commonWrong = [...wrongCounts]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 8);

  const stuck = [...byStudent]
    .filter(([, value]) => value.needsHelp)
    .map(([nickname, value]) => ({
      nickname,
      attempts: value.attempts,
      latestScore: value.latestScore,
    }))
    .sort(
      (a, b) =>
        b.attempts - a.attempts ||
        a.latestScore - b.latestScore ||
        a.nickname.localeCompare(b.nickname),
    )
    .slice(0, 10);

  return {
    attempts: records.length,
    students: byStudent.size,
    averageScore: Math.round(total / records.length),
    correct,
    commonWrong,
    stuck,
  };
}
