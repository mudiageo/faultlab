import type { Level } from "./levels";

export type LevelProgressEntry = {
  completed: boolean;
  bestScore: number;
  attempts: number;
  updatedAt: number;
};

export type LevelProgress = Record<string, LevelProgressEntry>;

const clampScore = (score: number) => Math.min(100, Math.max(0, Math.round(score)));

/** Merge one finished attempt into on-device progress (pure function). */
export function recordResult(
  progress: LevelProgress,
  levelId: string,
  score: number,
  now = Date.now(),
): LevelProgress {
  const previous = progress[levelId];
  return {
    ...progress,
    [levelId]: {
      completed: true,
      bestScore: Math.max(previous?.bestScore ?? 0, clampScore(score)),
      attempts: (previous?.attempts ?? 0) + 1,
      updatedAt: now,
    },
  };
}

/** Levels unlock in order; the first level is always available. */
export function isLevelUnlocked(
  levels: Level[],
  progress: LevelProgress,
  levelId: string,
): boolean {
  const index = levels.findIndex((level) => level.id === levelId);
  if (index < 0) return false;
  if (index === 0) return true;
  return progress[levels[index - 1].id]?.completed === true;
}

export function completedCount(levels: Level[], progress: LevelProgress): number {
  return levels.filter((level) => progress[level.id]?.completed === true).length;
}

/** First unfinished unlocked level, or null when the graded set is complete. */
export function nextLevel(levels: Level[], progress: LevelProgress): Level | null {
  return levels.find((level) => !progress[level.id]?.completed && isLevelUnlocked(levels, progress, level.id)) ?? null;
}
