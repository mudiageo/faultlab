import { describe, expect, it } from "vite-plus/test";
import { c1And, c3Counter2 } from "../circuit/presets";
import { observableFaults } from "../faults/candidates";
import { informationGain, predictionAccuracy, scoreAttempt } from "./score";
import { bestStrategy } from "./strategy";
import { containsFault, createSuspects, filterSuspects } from "./suspects";

function suspectsForC1And() {
  const faults = observableFaults(c1And.circuit, c1And.inputs, c1And.outputs);
  return { faults, suspects: createSuspects(c1And.circuit, faults, c1And.inputs, c1And.outputs) };
}

describe("suspect counting", () => {
  it("groups indistinguishable faults into one answer", () => {
    const { faults, suspects } = suspectsForC1And();
    expect(suspects.length).toBeGreaterThan(1);
    expect(suspects.length).toBeLessThan(faults.length);
    expect(containsFault(suspects, "sa0-g1.out")).toBe(true);
    expect(containsFault(suspects, "sa0-lamp-out.in")).toBe(true);
    const g1Group = suspects.find((suspect) =>
      suspect.faults.some((fault) => fault.id === "sa0-g1.out"),
    );
    expect(g1Group?.faults.some((fault) => fault.id === "sa0-lamp-out.in")).toBe(true);
  });

  it("never increases the suspect count and never eliminates the true group", () => {
    const { suspects } = suspectsForC1And();
    const probe = { inputs: { "sw-a": 1, "sw-b": 1 }, node: "lamp-out", value: 0 };
    const afterFirst = filterSuspects(suspects, [probe], c1And.circuit);
    expect(afterFirst.length).toBeLessThan(suspects.length);
    expect(containsFault(afterFirst, "sa0-g1.out")).toBe(true);

    const afterSecond = filterSuspects(afterFirst, [probe, probe], c1And.circuit);
    expect(afterSecond.length).toBeLessThanOrEqual(afterFirst.length);
    expect(containsFault(afterSecond, "sa0-g1.out")).toBe(true);
  });

  it("replays explicit observation times for sequential circuits", () => {
    const faults = observableFaults(c3Counter2.circuit, c3Counter2.inputs, c3Counter2.outputs);
    const suspects = createSuspects(
      c3Counter2.circuit,
      faults,
      c3Counter2.inputs,
      c3Counter2.outputs,
    );
    const early = filterSuspects(
      suspects,
      [{ t: 5, inputs: {}, node: "counter.q0", value: 1 }],
      c3Counter2.circuit,
    );
    const later = filterSuspects(
      suspects,
      [{ t: 15, inputs: {}, node: "counter.q0", value: 1 }],
      c3Counter2.circuit,
    );
    expect(early.length).toBeGreaterThan(0);
    expect(later.length).toBe(0);
  });

  it("computes a greedy best-strategy probe count", () => {
    const { suspects } = suspectsForC1And();
    const strategy = bestStrategy(suspects, c1And.circuit, c1And.inputs, ["lamp-out"]);
    expect(strategy.probeCount).toBeGreaterThan(0);
    expect(strategy.probeCount).toBeLessThanOrEqual(4);
    expect(strategy.remaining).toBe(1);
    expect(strategy.probes.length).toBe(strategy.probeCount);
  });
});

describe("score", () => {
  it("awards full marks for a perfect attempt", () => {
    const result = scoreAttempt({
      initialSuspects: 8,
      remainingAfterProbes: [4, 2, 1],
      bestProbeCount: 3,
      probeCount: 3,
      correctDiagnosis: true,
    });
    expect(result.total).toBe(100);
    expect(result.breakdown).toEqual({
      diagnosis: 50,
      information: 30,
      efficiency: 20,
      wrongGuessPenalty: 0,
    });
  });

  it("penalises extra probes and wrong guesses", () => {
    const slow = scoreAttempt({
      initialSuspects: 8,
      remainingAfterProbes: [4, 2, 1],
      bestProbeCount: 3,
      probeCount: 6,
      correctDiagnosis: true,
    });
    expect(slow.breakdown.efficiency).toBe(10);
    expect(slow.total).toBe(90);

    const wrong = scoreAttempt({
      initialSuspects: 8,
      remainingAfterProbes: [4, 2, 1],
      bestProbeCount: 3,
      probeCount: 3,
      correctDiagnosis: false,
      wrongGuesses: 1,
    });
    expect(wrong.total).toBe(40);
  });

  it("handles single-suspect levels and clamps to 0-100", () => {
    const trivial = scoreAttempt({
      initialSuspects: 1,
      remainingAfterProbes: [],
      bestProbeCount: 0,
      probeCount: 0,
      correctDiagnosis: true,
    });
    expect(trivial.total).toBe(100);

    const floored = scoreAttempt({
      initialSuspects: 2,
      remainingAfterProbes: [1],
      bestProbeCount: 1,
      probeCount: 10,
      correctDiagnosis: false,
      wrongGuesses: 20,
    });
    expect(floored.total).toBe(0);
  });

  it("ignores predictions for scoring but reports accuracy", () => {
    const base = {
      initialSuspects: 8,
      remainingAfterProbes: [4, 2, 1],
      bestProbeCount: 3,
      probeCount: 3,
      correctDiagnosis: true,
    };
    expect(scoreAttempt({ ...base, predictions: [1, 0] }).total).toBe(scoreAttempt(base).total);
    expect(predictionAccuracy([{ predicted: 1, actual: 1 }, { predicted: 0, actual: 1 }])).toBe(0.5);
  });

  it("exposes information gain in bits", () => {
    expect(informationGain(8, 2)).toBe(2);
    expect(informationGain(4, 4)).toBe(0);
    expect(informationGain(2, 4)).toBe(0);
  });
});
