import type { FaultKind, LogicValue } from "../circuit/types";
import { scoreAttempt } from "./score";

/** Serializable attempt record. Only these fields cross the network. */
export type AttemptEvent =
  | {
      type: "start";
      t: number;
      circuitId: string;
      mode: "practice" | "test";
      initialSuspects: number;
      bestProbeCount: number;
    }
  | {
      type: "probe";
      t: number;
      node: string;
      inputs: Record<string, number | string | boolean>;
      value: LogicValue | number | boolean | number[];
      remaining: number;
    }
  | {
      type: "guess";
      t: number;
      target: string;
      kind: FaultKind;
      to?: string;
      correct: boolean;
    }
  | { type: "complete"; t: number; correct: boolean };

export type ReplayStep = {
  t: number;
  node: string;
  inputs: Record<string, number | string | boolean>;
  value: LogicValue | number | boolean | number[];
  remaining: number;
};

/** Wrong diagnosis as stored in the event log; target is a circuit node/component id. */
export type WrongGuess = {
  target: string;
  kind: FaultKind;
  to?: string;
};

const FAULT_KINDS = new Set<FaultKind>([
  "sa0",
  "sa1",
  "open",
  "wrongGate",
  "delay",
  "floatGnd",
  "loading",
]);

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function plainInputs(value: unknown): Record<string, number | string | boolean> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const inputs: Record<string, number | string | boolean> = {};
  for (const [id, entry] of Object.entries(value)) {
    if (typeof entry === "boolean") {
      inputs[id] = entry;
    } else if (typeof entry === "string") {
      if (entry.length > 100) return null;
      inputs[id] = entry;
    } else {
      const number = finiteNumber(entry);
      if (number === null) return null;
      inputs[id] = number;
    }
  }
  return inputs;
}

function eventValue(value: unknown): LogicValue | number | boolean | number[] | null {
  if (typeof value === "boolean") return value;
  if (value === 0 || value === 1 || value === "X") return value;
  const number = finiteNumber(value);
  if (number !== null) return number;
  if (Array.isArray(value) && value.length <= 64 && value.every((part) => finiteNumber(part) !== null)) {
    return value as number[];
  }
  return null;
}

/** Validate untrusted event JSON before storing or replaying it. */
export function validateAttemptEvents(raw: unknown): AttemptEvent[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 500) {
    throw new Error("Attempt log must contain between 1 and 500 events");
  }

  return raw.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`Event ${index} is not an object`);
    }
    const item = entry as Record<string, unknown>;
    const t = finiteNumber(item.t);
    if (t === null || t < 0) throw new Error(`Event ${index} has an invalid time`);

    if (item.type === "start") {
      const initial = finiteNumber(item.initialSuspects);
      const best = finiteNumber(item.bestProbeCount);
      if (
        initial === null ||
        best === null ||
        !Number.isInteger(initial) ||
        !Number.isInteger(best) ||
        initial < 0 ||
        best < 0 ||
        typeof item.circuitId !== "string" ||
        item.circuitId.length > 100 ||
        (item.mode !== "practice" && item.mode !== "test")
      ) {
        throw new Error(`Event ${index} has invalid start data`);
      }
      return {
        type: "start",
        t,
        circuitId: item.circuitId,
        mode: item.mode,
        initialSuspects: initial,
        bestProbeCount: best,
      };
    }

    if (item.type === "probe") {
      const inputs = plainInputs(item.inputs);
      const value = eventValue(item.value);
      const remaining = finiteNumber(item.remaining);
      if (
        typeof item.node !== "string" ||
        item.node.length === 0 ||
        item.node.length > 100 ||
        !inputs ||
        value === null ||
        remaining === null ||
        !Number.isInteger(remaining) ||
        remaining < 0
      ) {
        throw new Error(`Event ${index} has invalid probe data`);
      }
      return { type: "probe", t, node: item.node, inputs, value, remaining };
    }

    if (item.type === "guess") {
      if (
        typeof item.target !== "string" ||
        item.target.length === 0 ||
        item.target.length > 100 ||
        typeof item.kind !== "string" ||
        !FAULT_KINDS.has(item.kind as FaultKind) ||
        typeof item.correct !== "boolean" ||
        (item.to !== undefined &&
          (typeof item.to !== "string" || item.to.length > 100))
      ) {
        throw new Error(`Event ${index} has invalid guess data`);
      }
      return {
        type: "guess",
        t,
        target: item.target,
        kind: item.kind as FaultKind,
        ...(typeof item.to === "string" ? { to: item.to } : {}),
        correct: item.correct,
      };
    }

    if (item.type === "complete") {
      if (typeof item.correct !== "boolean") {
        throw new Error(`Event ${index} has invalid completion data`);
      }
      return { type: "complete", t, correct: item.correct };
    }

    throw new Error(`Event ${index} has an unknown type`);
  });
}

/**
 * Recompute the score from the event log. Client-supplied scores are ignored.
 */
export function scoreFromEvents(events: AttemptEvent[]) {
  const start = events.find((event) => event.type === "start");
  if (!start || start.type !== "start") {
    throw new Error("Attempt log has no start event");
  }
  const probes = events.filter((event) => event.type === "probe");
  const guesses = events.filter((event) => event.type === "guess");
  const complete = events.find((event) => event.type === "complete");

  return scoreAttempt({
    initialSuspects: start.initialSuspects,
    remainingAfterProbes: probes.map((event) =>
      event.type === "probe" ? event.remaining : 0,
    ),
    bestProbeCount: start.bestProbeCount,
    probeCount: probes.length,
    correctDiagnosis: complete?.type === "complete" ? complete.correct : false,
    wrongGuesses: guesses.filter((event) => event.type === "guess" && !event.correct).length,
  });
}

/** Wrong diagnoses from an attempt, in the order they were guessed. */
export function wrongGuesses(events: AttemptEvent[]): WrongGuess[] {
  return events.flatMap((event) =>
    event.type === "guess" && !event.correct
      ? [
          {
            target: event.target,
            kind: event.kind,
            ...(event.to === undefined ? {} : { to: event.to }),
          },
        ]
      : [],
  );
}

export function attemptProbeCount(events: AttemptEvent[]): number {
  return events.filter((event) => event.type === "probe").length;
}

export function attemptCorrect(events: AttemptEvent[]): boolean {
  return events.some((event) => event.type === "complete" && event.correct);
}

/** Ordered readings for teacher replay (T15 uses the same ordered list). */
export function replaySteps(events: AttemptEvent[]): ReplayStep[] {
  return events
    .filter((event) => event.type === "probe")
    .map((event) => {
      if (event.type !== "probe") throw new Error("Not a probe event");
      return {
        t: event.t,
        node: event.node,
        inputs: event.inputs,
        value: event.value,
        remaining: event.remaining,
      };
    });
}
