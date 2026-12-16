import { describe, expect, it } from "vite-plus/test";
import { c1And, c3Dff } from "./presets";
import { LabAttempt } from "./attempt.svelte.ts";
import { containsFault } from "../scoring/suspects";

describe("LabAttempt", () => {
  it("starts with a valid hidden fault and suspects", () => {
    const attempt = new LabAttempt(c1And);
    expect(attempt.suspectCount).toBeGreaterThan(1);
    expect(attempt.initialSuspectCount).toBe(attempt.suspectCount);
    expect(attempt.hiddenFault.target).toBeTruthy();
    expect(attempt.bestProbeCount).toBeGreaterThan(0);
    expect(attempt.inputs).toEqual({ "sw-a": 0, "sw-b": 0 });
    expect(attempt.reveal()).toBeNull();
  });

  it("logs probes, shrinks suspects and keeps the true group", () => {
    const attempt = new LabAttempt(c1And);
    attempt.setInput("sw-a", 1);
    attempt.setInput("sw-b", 1);
    attempt.prediction = 0;
    const before = attempt.suspectCount;
    const observation = attempt.probe("lamp-out");
    expect(observation.node).toBe("lamp-out");
    expect([0, 1, "X"]).toContain(observation.value);
    expect(attempt.probeCount).toBe(1);
    expect(attempt.suspectCount).toBeLessThanOrEqual(before);
    expect(attempt.remainingCounts).toEqual([attempt.suspectCount]);
    expect(containsFault(attempt.remaining, attempt.hiddenFault.id)).toBe(true);
    expect(attempt.predictionRecords.length).toBe(1);
    expect(attempt.prediction).toBeNull();
  });

  it("accepts the hidden answer and rejects wrong guesses", () => {
    const attempt = new LabAttempt(c1And);
    const wrong = attempt.guess({ target: "not-a-real-node", kind: "sa0" });
    expect(wrong).toBe(false);
    expect(attempt.wrongGuesses).toBe(1);
    expect(attempt.done).toBe(false);

    const correct = attempt.guess({
      target: attempt.hiddenFault.target,
      kind: attempt.hiddenFault.kind,
      to: typeof attempt.hiddenFault.params?.to === "string" ? attempt.hiddenFault.params.to : undefined,
    });
    expect(correct).toBe(true);
    expect(attempt.done).toBe(true);
    expect(attempt.reveal()).toEqual(attempt.hiddenFault);
    expect(attempt.score().breakdown.diagnosis).toBe(50);
  });

  it("exposes candidate locations and fault kinds", () => {
    const attempt = new LabAttempt(c1And);
    expect(attempt.candidateTargets()).toContain("g1.out");
    expect(attempt.candidateTargets()).toContain("lamp-out.in");
    expect(attempt.candidateKinds()).toEqual(expect.arrayContaining(["sa0", "sa1", "open", "wrongGate"]));
  });

  it("replays input history when probing a sequential circuit", () => {
    const attempt = new LabAttempt(c3Dff, { faultIndex: 6 });
    expect(attempt.hiddenFault.id).toBe("sa0-dff.d");
    attempt.setInput("sw-d", 1);
    expect(attempt.readNode("lamp-q")).toBe(0);
    attempt.probe("lamp-q");
    expect(containsFault(attempt.remaining, attempt.hiddenFault.id)).toBe(true);
  });

  it("probes a chosen analyzer time and keeps observations ordered", () => {
    const attempt = new LabAttempt(c3Dff, { faultIndex: 6 });
    attempt.setInput("sw-d", 1);
    const observation = attempt.probe("lamp-q", 15);
    expect(observation.t).toBe(15);
    expect(observation.inputs).toEqual({ "sw-d": 1 });
    expect(attempt.currentTime).toBe(25);
    attempt.probe("lamp-q", 5);
    expect(attempt.observations.map((entry) => entry.t)).toEqual([5, 15]);
    expect(containsFault(attempt.remaining, attempt.hiddenFault.id)).toBe(true);
  });
});
