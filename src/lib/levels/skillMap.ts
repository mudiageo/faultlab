import type { Level } from "./levels";
import type { LevelProgress } from "./progress";

export type SkillCategory = "fault" | "circuit";

export type SkillRow = {
  skill: string;
  category: SkillCategory;
  levels: number;
  completed: number;
  attempts: number;
  bestScore: number;
};

const FAULT_SKILLS = new Set([
  "stuck-at",
  "floating",
  "wrong-gate",
  "delay",
  "float-ground",
  "loading",
]);

export function skillCategory(skill: string): SkillCategory {
  return FAULT_SKILLS.has(skill.toLowerCase()) ? "fault" : "circuit";
}

/** Skill coverage derived only from shipped levels and on-device progress. */
export function skillMap(levels: Level[], progress: LevelProgress): SkillRow[] {
  const rows = new Map<string, SkillRow>();
  for (const level of levels) {
    for (const skill of level.skills) {
      const entry = progress[level.id];
      const row = rows.get(skill) ?? {
        skill,
        category: skillCategory(skill),
        levels: 0,
        completed: 0,
        attempts: 0,
        bestScore: 0,
      };
      row.levels += 1;
      if (entry?.completed) row.completed += 1;
      row.attempts += entry?.attempts ?? 0;
      row.bestScore = Math.max(row.bestScore, entry?.bestScore ?? 0);
      rows.set(skill, row);
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      a.category.localeCompare(b.category) ||
      b.levels - a.levels ||
      a.skill.localeCompare(b.skill),
  );
}
