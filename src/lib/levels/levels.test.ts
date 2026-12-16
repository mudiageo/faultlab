import { describe, expect, it } from "vite-plus/test";
import { LabAttempt } from "../circuit/attempt.svelte.ts";
import { getLevel, levels, tutorialLevelId } from "./levels";
import { completedCount, isLevelUnlocked, nextLevel, recordResult } from "./progress";
import { tutorialSteps } from "./tutorial";

describe("levels", () => {
  it("ships ten unique graded levels", () => {
    expect(levels.length).toBeGreaterThanOrEqual(10);
    expect(new Set(levels.map((level) => level.id)).size).toBe(levels.length);
    expect(levels[0].id).toBe(tutorialLevelId);
    expect(levels.every((level) => level.prompt.length > 0 && level.skills.length > 0)).toBe(true);
  });

  it("starts every level with an observable hidden fault", () => {
    for (const level of levels) {
      const attempt = new LabAttempt(level.preset, {
        mode: "practice",
        faultIndex: level.faultIndex,
        strategyOptions: { maxPatterns: 16 },
      });
      expect(attempt.hiddenFault).toBeTruthy();
      expect(attempt.initialSuspectCount).toBeGreaterThan(0);
      expect(attempt.bestProbeCount).toBeGreaterThanOrEqual(0);
    }
  });

  it("ships sequential levels including a race fault", () => {
    const ids = levels.map((level) => level.id);
    expect(ids).toEqual(
      expect.arrayContaining(["l11-sr-latch", "l12-dff", "l13-jkff", "l14-counter"]),
    );
    const raceLevel = getLevel("l14-counter");
    expect(raceLevel).toBeTruthy();
    const attempt = new LabAttempt(raceLevel!.preset, { faultIndex: raceLevel!.faultIndex });
    expect(attempt.hiddenFault.kind).toBe("delay");
  });

  it("unlocks levels in order", () => {
    expect(isLevelUnlocked(levels, {}, levels[0].id)).toBe(true);
    expect(isLevelUnlocked(levels, {}, levels[1].id)).toBe(false);
    const progress = recordResult({}, levels[0].id, 80, 1);
    expect(isLevelUnlocked(levels, progress, levels[1].id)).toBe(true);
    expect(completedCount(levels, progress)).toBe(1);
    expect(nextLevel(levels, progress)?.id).toBe(levels[1].id);
    expect(getLevel("missing")).toBeUndefined();
  });

  it("keeps the best score and counts attempts", () => {
    const first = recordResult({}, "l01-and", 40, 1);
    const second = recordResult(first, "l01-and", 90, 2);
    const third = recordResult(second, "l01-and", 60, 3);
    expect(third["l01-and"].bestScore).toBe(90);
    expect(third["l01-and"].attempts).toBe(3);
    expect(third["l01-and"].updatedAt).toBe(3);
  });

  it("provides a short tutorial", () => {
    expect(tutorialSteps.length).toBeGreaterThanOrEqual(3);
    expect(tutorialSteps.every((step) => step.title && step.body)).toBe(true);
  });
});
