import type { Circuit, Fault, LogicValue, Observation } from "../circuit/types";
import { groupBySignature, type CandidateOptions } from "../faults/candidates";
import { applyFault } from "../faults/apply";
import {
  analogNodeValue,
  analogValuesMatch,
  type AnalogInputs,
} from "../faults/analogValidity";
import { DigitalSimulator } from "../sim/digital/simulator";
import { toLogicValue } from "../sim/digital/logic";

/** One answer: a set of faults that behave identically under every input. */
export type Suspect = {
  id: string;
  signature: string;
  representative: Fault;
  faults: Fault[];
};

export type ProbeObservation = {
  t?: number;
  inputs: Record<string, number | LogicValue | boolean>;
  node: string;
  value: number | LogicValue | boolean;
};

export type SuspectOptions = CandidateOptions;

/** Group candidate faults into answer classes (spec S1). */
export function createSuspects(
  circuit: Circuit,
  faults: Fault[],
  inputs: string[],
  outputs: string[],
  options?: SuspectOptions,
): Suspect[] {
  return groupBySignature(circuit, faults, inputs, outputs, options).map((group, index) => ({
    id: `suspect-${index}`,
    signature: group.signature,
    representative: group.faults[0],
    faults: group.faults,
  }));
}

function matchesValue(actual: LogicValue, expected: ProbeObservation["value"]): boolean {
  return actual === toLogicValue(expected);
}

function analogInputsFor(observation: ProbeObservation): AnalogInputs {
  return Object.fromEntries(
    Object.entries(observation.inputs)
      .map(([id, value]) => [id, typeof value === "boolean" ? (value ? 1 : 0) : Number(value)])
      .filter(([, value]) => Number.isFinite(value)),
  );
}

function filterAnalogSuspects(
  suspects: Suspect[],
  observations: ProbeObservation[],
  circuit: Circuit,
  options: SuspectOptions,
): Suspect[] {
  return suspects.filter((suspect) => {
    const faulty = applyFault(circuit, suspect.representative);
    for (const observation of observations) {
      if (Array.isArray(observation.value)) continue;
      const expected = Number(observation.value);
      if (!Number.isFinite(expected)) return false;
      const actual = analogNodeValue(faulty, observation.node, analogInputsFor(observation), {
        frequency: options.frequency,
        tolerance: options.tolerance,
        time: observation.t,
      });
      if (!analogValuesMatch(actual, expected, options.tolerance)) return false;
    }
    return true;
  });
}

/**
 * Keep suspects consistent with every probe so far.
 *
 * Digital observations are replayed in time order. Analog observations use
 * a relative tolerance (spec C4) and the same hidden-fault replay.
 */
export function filterSuspects(
  suspects: Suspect[],
  observations: ProbeObservation[],
  circuit: Circuit,
  options: SuspectOptions = {},
): Suspect[] {
  if (observations.length === 0) return [...suspects];
  if (circuit.kind === "analog") {
    return filterAnalogSuspects(suspects, observations, circuit, options);
  }
  const gap = options.gap ?? 10;
  const timed = observations.map((observation, index) => ({
    observation,
    time: observation.t ?? index * gap,
  }));
  timed.sort((a, b) => a.time - b.time);
  const maxTime = Math.max(
    options.sim?.maxTime ?? 1_000_000,
    ...timed.map(({ time }) => time + gap),
  );

  return suspects.filter((suspect) => {
    const faulty = applyFault(circuit, suspect.representative);
    const sim = new DigitalSimulator(faulty, { ...options.sim, maxTime });
    for (const { observation, time } of timed) {
      sim.setInputs(
        Object.fromEntries(
          Object.entries(observation.inputs).map(([id, value]) => [id, toLogicValue(value)]),
        ),
        time,
      );
      sim.advanceTo(time);
      if (!matchesValue(sim.read(observation.node), observation.value)) return false;
    }
    return true;
  });
}

/** Convenience wrapper for the observation type already used by the circuit store. */
export function filterFromObservations(
  suspects: Suspect[],
  observations: Observation[],
  circuit: Circuit,
  options?: SuspectOptions,
): Suspect[] {
  const probeObservations: ProbeObservation[] = observations.flatMap((observation) =>
    Array.isArray(observation.value)
      ? []
      : [{ t: observation.t, inputs: observation.inputs, node: observation.node, value: observation.value }],
  );
  return filterSuspects(suspects, probeObservations, circuit, options);
}

export function containsFault(suspects: Suspect[], faultId: string): boolean {
  return suspects.some((suspect) => suspect.faults.some((fault) => fault.id === faultId));
}
