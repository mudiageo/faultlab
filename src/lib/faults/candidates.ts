import type { Circuit, CircuitPreset, Fault } from "../circuit/types";
import { TWO_INPUT_GATES, applyFault } from "./apply";
import { firstDifference, faultSignature, outputTable, type ValidityOptions } from "./validity";

/** Every F1-F3 fault that can be described for this circuit, valid or not. */
export function rawFaultCandidates(circuit: Circuit): Fault[] {
  const faults: Fault[] = [];

  for (const component of circuit.components) {
    for (const pin of component.pins) {
      const ref = `${component.id}.${pin.id}`;
      faults.push({ id: `sa0-${ref}`, kind: "sa0", target: ref, label: `Stuck at 0: ${ref}` });
      faults.push({ id: `sa1-${ref}`, kind: "sa1", target: ref, label: `Stuck at 1: ${ref}` });
      faults.push({ id: `open-${ref}`, kind: "open", target: ref, label: `Floating input: ${ref}` });
    }

    const inputCount = component.pins.filter((p) => p.dir === "in").length;
    if (inputCount === 2 && TWO_INPUT_GATES.includes(component.type as (typeof TWO_INPUT_GATES)[number])) {
      for (const to of TWO_INPUT_GATES) {
        if (to === component.type) continue;
        faults.push({
          id: `wrongGate-${component.id}-${to}`,
          kind: "wrongGate",
          target: component.id,
          params: { to },
          label: `${component.type} becomes ${to}`,
        });
      }
    }
  }

  for (const net of circuit.nets) {
    faults.push({ id: `open-${net.id}`, kind: "open", target: net.id, label: `Open wire: ${net.id}` });
  }

  return faults;
}

/** Keep only faults that change at least one output for at least one input. */
export function observableFaults(
  circuit: Circuit,
  inputs: string[],
  outputs: string[],
  options: ValidityOptions = {},
): Fault[] {
  const healthy = outputTable(circuit, inputs, outputs, options);
  return rawFaultCandidates(circuit).filter((fault) => {
    const faulty = applyFault(circuit, fault);
    return firstDifference(faulty, healthy, inputs, outputs, options) !== null;
  });
}

export function observablePresetFaults(preset: CircuitPreset, options: ValidityOptions = {}): Fault[] {
  return observableFaults(preset.circuit, preset.inputs, preset.outputs, options);
}

export type FaultGroup = { signature: string; faults: Fault[] };

/** Faults in one group produce identical output tables (spec S1). */
export function groupBySignature(
  circuit: Circuit,
  faults: Fault[],
  inputs: string[],
  outputs: string[],
  options: ValidityOptions = {},
): FaultGroup[] {
  const groups = new Map<string, Fault[]>();
  for (const fault of faults) {
    const signature = faultSignature(circuit, fault, inputs, outputs, options);
    const group = groups.get(signature) ?? [];
    group.push(fault);
    groups.set(signature, group);
  }
  return [...groups.entries()].map(([signature, group]) => ({ signature, faults: group }));
}
