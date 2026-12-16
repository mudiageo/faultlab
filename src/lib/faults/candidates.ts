import type { Circuit, CircuitPreset, Fault } from "../circuit/types";
import {
  ANALOG_RESISTIVE_TYPES,
  RACE_TARGET_TYPES,
  TWO_INPUT_GATES,
  applyFault,
} from "./apply";
import {
  analogFaultSignature,
  analogFirstDifference,
  analogOutputTable,
  type AnalogValidityOptions,
} from "./analogValidity";
import { firstDifference, faultSignature, outputTable, type ValidityOptions } from "./validity";

function raceDelay(component: Circuit["components"][number]): number {
  const raw = component.params?.delay;
  const existing = typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, raw) : 0;
  return Math.max(12, existing * 4 + 8);
}

export type CandidateOptions = ValidityOptions & AnalogValidityOptions;

/** F5/F6 faults that can be described for an analog circuit, valid or not. */
function analogFaultCandidates(circuit: Circuit): Fault[] {
  const faults: Fault[] = [];
  for (const component of circuit.components) {
    if (component.type === "ground") {
      faults.push({
        id: `floatGnd-${component.id}`,
        kind: "floatGnd",
        target: component.id,
        label: `Floating ground: ${component.id}`,
      });
      continue;
    }
    const resistive = component.type as (typeof ANALOG_RESISTIVE_TYPES)[number];
    if (ANALOG_RESISTIVE_TYPES.includes(resistive)) {
      const raw = component.params?.resistance;
      const current = typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 1_000;
      const resistance = Math.max(100, current / 10);
      faults.push({
        id: `loading-${component.id}`,
        kind: "loading",
        target: component.id,
        params: { resistance },
        label: `Impedance mismatch: ${component.id} loaded to ${resistance}Ω`,
      });
    }
  }
  return faults;
}

/** Every fault that can be described for this circuit, valid or not. */
export function rawFaultCandidates(circuit: Circuit): Fault[] {
  if (circuit.kind === "analog") return analogFaultCandidates(circuit);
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

    const raceTarget = component.type as (typeof RACE_TARGET_TYPES)[number];
    const sequentialTarget =
      component.type === "srLatch" ||
      component.type === "dff" ||
      component.type === "jkff" ||
      component.type === "counter2";
    const hasExplicitDelay = typeof component.params?.delay === "number";
    if (RACE_TARGET_TYPES.includes(raceTarget) && (sequentialTarget || hasExplicitDelay)) {
      const delay = raceDelay(component);
      faults.push({
        id: `delay-${component.id}`,
        kind: "delay",
        target: component.id,
        params: { ns: delay },
        label: `Race delay: ${component.id} (${delay} ns)`,
      });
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
  options: CandidateOptions = {},
): Fault[] {
  if (circuit.kind === "analog") {
    const healthy = analogOutputTable(circuit, inputs, outputs, options);
    return analogFaultCandidates(circuit).filter((fault) => {
      const faulty = applyFault(circuit, fault);
      return analogFirstDifference(faulty, healthy, inputs, outputs, options) !== null;
    });
  }
  const healthy = outputTable(circuit, inputs, outputs, options);
  return rawFaultCandidates(circuit).filter((fault) => {
    const faulty = applyFault(circuit, fault);
    return firstDifference(faulty, healthy, inputs, outputs, options) !== null;
  });
}

export function observablePresetFaults(preset: CircuitPreset, options: CandidateOptions = {}): Fault[] {
  return observableFaults(preset.circuit, preset.inputs, preset.outputs, options);
}

export type FaultGroup = { signature: string; faults: Fault[] };

/** Faults in one group produce identical output tables (spec S1). */
export function groupBySignature(
  circuit: Circuit,
  faults: Fault[],
  inputs: string[],
  outputs: string[],
  options: CandidateOptions = {},
): FaultGroup[] {
  const groups = new Map<string, Fault[]>();
  for (const fault of faults) {
    const signature =
      circuit.kind === "analog"
        ? analogFaultSignature(circuit, fault, inputs, outputs, options)
        : faultSignature(circuit, fault, inputs, outputs, options);
    const group = groups.get(signature) ?? [];
    group.push(fault);
    groups.set(signature, group);
  }
  return [...groups.entries()].map(([signature, group]) => ({ signature, faults: group }));
}
