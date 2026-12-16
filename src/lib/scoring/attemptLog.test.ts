import { describe, expect, it } from "vite-plus/test";
import { c4RcLowPass } from "../circuit/analogPresets";
import { LabAttempt } from "../circuit/attempt.svelte";
import {
  attemptCorrect,
  attemptProbeCount,
  replaySteps,
  scoreFromEvents,
  validateAttemptEvents,
  wrongGuesses,
  type AttemptEvent,
} from "./attemptLog";
import { scoreAttempt } from "./score";

const events: AttemptEvent[] = [
  {
    type: "start",
    t: 0,
    circuitId: "test",
    mode: "test",
    initialSuspects: 4,
    bestProbeCount: 2,
  },
  { type: "probe", t: 10, node: "out", inputs: { a: 0 }, value: 1, remaining: 2 },
  { type: "probe", t: 20, node: "out", inputs: { a: 1 }, value: 0, remaining: 1 },
  { type: "guess", t: 30, target: "g1", kind: "sa0", correct: false },
  { type: "guess", t: 40, target: "g2", kind: "sa1", correct: true },
  { type: "complete", t: 40, correct: true },
];

describe("attempt event log", () => {
  it("recomputes the score without trusting a submitted score", () => {
    const expected = scoreAttempt({
      initialSuspects: 4,
      remainingAfterProbes: [2, 1],
      bestProbeCount: 2,
      probeCount: 2,
      correctDiagnosis: true,
      wrongGuesses: 1,
    });
    const supplied = [...events, { type: "complete", t: 50, correct: false }] as AttemptEvent[];
    expect(scoreFromEvents(supplied)).toEqual(expected);
    expect(scoreFromEvents(events).total).toBeGreaterThan(0);
  });

  it("rejects malformed or untrusted events", () => {
    expect(() => validateAttemptEvents(events)).not.toThrow();
    expect(() => validateAttemptEvents([])).toThrow();
    expect(() =>
      validateAttemptEvents([{ type: "start", t: 0, circuitId: "x", mode: "nope" }]),
    ).toThrow();
    expect(() =>
      validateAttemptEvents([events[0], { type: "probe", t: 1, node: "", inputs: {}, value: 1, remaining: 0 }]),
    ).toThrow();
  });

  it("extracts attempt facts for the teacher dashboard", () => {
    expect(attemptProbeCount(events)).toBe(2);
    expect(attemptCorrect(events)).toBe(true);
    expect(wrongGuesses(events)).toEqual([{ target: "g1", kind: "sa0" }]);
  });

  it("keeps probe order and readings for replay", () => {
    expect(replaySteps(events)).toEqual([
      { t: 10, node: "out", inputs: { a: 0 }, value: 1, remaining: 2 },
      { t: 20, node: "out", inputs: { a: 1 }, value: 0, remaining: 1 },
    ]);
  });

  it("records guesses and completion from a real attempt", () => {
    const attempt = new LabAttempt(c4RcLowPass, { faultIndex: 0 });
    attempt.probe("vout");
    const correct = attempt.guess({
      target: attempt.hiddenFault.target,
      kind: attempt.hiddenFault.kind,
    });
    const log = validateAttemptEvents(attempt.eventLog());

    expect(correct).toBe(true);
    expect(log[0]).toMatchObject({ type: "start", circuitId: c4RcLowPass.circuit.id });
    expect(log.filter((event) => event.type === "probe")).toHaveLength(1);
    expect(log.filter((event) => event.type === "guess")).toHaveLength(1);
    expect(log.at(-1)).toEqual({ type: "complete", t: expect.any(Number), correct: true });
    expect(scoreFromEvents(log)).toEqual(attempt.score());
  });
});
