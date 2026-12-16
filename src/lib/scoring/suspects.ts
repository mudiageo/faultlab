import type { Circuit, Fault, LogicValue, Observation } from "../circuit/types";
import { groupBySignature } from "../faults/candidates";
import { applyFault } from "../faults/apply";
import type { ValidityOptions } from "../faults/validity";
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

export type SuspectOptions = ValidityOptions;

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

/**
 * Keep suspects consistent with every probe so far.
 *
 * Observations are replayed in array order; `t` is display metadata. Each
 * vector is settled before the next, so the rule also works for latches.
 */
export function filterSuspects(
  suspects: Suspect[],
  observations: ProbeObservation[],
  circuit: Circuit,
  options: SuspectOptions = {},
): Suspect[] {
  if (observations.length === 0) return [...suspects];
  const gap = options.gap ?? 10;
  const maxTime = Math.max(options.sim?.maxTime ?? 1_000_000, observations.length * gap + gap);

  return suspects.filter((suspect) => {
    const faulty = applyFault(circuit, suspect.representative);
    const sim = new DigitalSimulator(faulty, { ...options.sim, maxTime });
    for (let i = 0; i < observations.length; i += 1) {
      const observation = observations[i];
      const time = i * gap;
      sim.setInputs(
        Object.fromEntries(
          Object.entries(observation.inputs).map(([id, value]) => [id, toLogicValue(value)]),
        ),
        time,
      );
      sim.advanceTo(time + gap - 1);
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
