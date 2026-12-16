import type { Circuit, Fault } from "../circuit/types";
import { AnalogSimulator, type AnalogInputs } from "../sim/analog/simulator";
import { applyFault } from "./apply";

export type { AnalogInputs };

export type AnalogValidityOptions = {
  /** Voltage levels tried at each input component. */
  levels?: number[];
  /** Non-zero analyses use phasor magnitude rather than DC voltage. */
  frequency?: number;
  /** Relative tolerance for "same analog value" (default 2%). */
  tolerance?: number;
  maxInputs?: number;
  maxPatterns?: number;
};

export type AnalogInputAssignment = Record<string, number>;
export type AnalogOutputTable = number[][];
export type AnalogDifference = {
  index: number;
  inputs: AnalogInputAssignment;
  healthy: number[];
  faulty: number[];
};

/** Deterministic input vectors for analog validity and strategy checks. */
export function analogInputAssignments(
  inputs: string[],
  options: AnalogValidityOptions = {},
): AnalogInputAssignment[] {
  const maxInputs = options.maxInputs ?? 6;
  if (inputs.length > maxInputs) {
    throw new Error(`Too many analog inputs: ${inputs.length} > ${maxInputs}`);
  }
  const levels = options.levels ?? [-1, 0, 1];
  const limit = Math.min(levels.length ** inputs.length, options.maxPatterns ?? 64);
  const assignments: AnalogInputAssignment[] = [];

  function visit(depth: number, current: AnalogInputAssignment): void {
    if (assignments.length >= limit) return;
    if (depth === inputs.length) {
      assignments.push({ ...current });
      return;
    }
    for (const level of levels) {
      current[inputs[depth]] = level;
      visit(depth + 1, current);
    }
  }

  visit(0, {});
  return assignments;
}

function readForValidity(
  sim: AnalogSimulator,
  node: string,
  inputs: AnalogInputs,
  options: AnalogValidityOptions,
): number {
  const frequency = options.frequency ?? 0;
  return frequency > 0
    ? sim.magnitude(node, inputs, { frequency })
    : sim.voltage(node, inputs);
}

/** Output magnitudes or DC voltages, in assignment order. */
export function analogOutputTable(
  circuit: Circuit,
  inputs: string[],
  outputs: string[],
  options: AnalogValidityOptions = {},
): AnalogOutputTable {
  const sim = new AnalogSimulator(circuit);
  return analogInputAssignments(inputs, options).map((assignment) =>
    outputs.map((node) => readForValidity(sim, node, assignment, options)),
  );
}

/** Relative-plus-absolute tolerance, so zero volts also has a small margin. */
export function analogTolerance(reference: number, relative = 0.02): number {
  return Math.max(1e-6, Math.abs(reference) * relative, 0.001 * relative);
}

export function analogValuesMatch(
  actual: number,
  expected: number,
  relative = 0.02,
): boolean {
  return Math.abs(actual - expected) <= Math.max(analogTolerance(actual, relative), analogTolerance(expected, relative));
}

export function analogFirstDifference(
  faulty: Circuit,
  healthy: AnalogOutputTable,
  inputs: string[],
  outputs: string[],
  options: AnalogValidityOptions = {},
): AnalogDifference | null {
  const assignments = analogInputAssignments(inputs, options);
  const sim = new AnalogSimulator(faulty);
  for (let index = 0; index < assignments.length; index += 1) {
    const assignment = assignments[index];
    const faultyValues = outputs.map((node) => readForValidity(sim, node, assignment, options));
    const healthyValues = healthy[index];
    if (
      faultyValues.some((value, output) => !analogValuesMatch(value, healthyValues[output], options.tolerance))
    ) {
      return { index, inputs: assignment, healthy: healthyValues, faulty: faultyValues };
    }
  }
  return null;
}

export function isValidAnalogFault(
  circuit: Circuit,
  fault: Fault,
  inputs: string[],
  outputs: string[],
  options: AnalogValidityOptions = {},
): boolean {
  const healthy = analogOutputTable(circuit, inputs, outputs, options);
  return analogFirstDifference(applyFault(circuit, fault), healthy, inputs, outputs, options) !== null;
}

/** Quantised signature: faults within 1 mV count as indistinguishable. */
export function analogFaultSignature(
  circuit: Circuit,
  fault: Fault,
  inputs: string[],
  outputs: string[],
  options: AnalogValidityOptions = {},
): string {
  return analogOutputTable(applyFault(circuit, fault), inputs, outputs, options)
    .flat()
    .map((value) => Math.round(value * 1000))
    .join(",");
}

export function analogHealthySignature(
  circuit: Circuit,
  inputs: string[],
  outputs: string[],
  options: AnalogValidityOptions = {},
): string {
  return analogOutputTable(circuit, inputs, outputs, options)
    .flat()
    .map((value) => Math.round(value * 1000))
    .join(",");
}

/** Read one analog node for a probe observation. */
export function analogNodeValue(
  circuit: Circuit,
  node: string,
  inputs: AnalogInputs,
  options: AnalogValidityOptions & { time?: number } = {},
): number {
  const frequency = options.frequency ?? 0;
  const sim = new AnalogSimulator(circuit);
  if (frequency > 0 && options.time !== undefined) {
    return sim.sample(node, options.time, inputs, { frequency });
  }
  return readForValidity(sim, node, inputs, options);
}
