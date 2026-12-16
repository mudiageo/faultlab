import type { Circuit, Fault, LogicValue } from "../circuit/types";
import { applyFault } from "./apply";
import { DigitalSimulator, type SimOptions } from "../sim/digital/simulator";

export type ValidityOptions = {
  /** Time between input vectors; must exceed the largest gate delay. */
  gap?: number;
  /** Refuse brute force above this many inputs. */
  maxInputs?: number;
  /** Optional cap on input vectors. */
  maxPatterns?: number;
  sim?: SimOptions;
};

export type InputAssignment = Record<string, LogicValue>;
export type OutputTable = LogicValue[][];
export type Difference = {
  index: number;
  inputs: InputAssignment;
  healthy: LogicValue[];
  faulty: LogicValue[];
};

export function inputPatterns(
  inputCount: number,
  options: Pick<ValidityOptions, "maxInputs" | "maxPatterns"> = {},
): number[][] {
  const maxInputs = options.maxInputs ?? 12;
  if (inputCount > maxInputs) {
    throw new Error(`Too many inputs for exhaustive validity check: ${inputCount} > ${maxInputs}`);
  }
  const maxPatterns = options.maxPatterns ?? 2 ** maxInputs;
  const count = Math.min(2 ** inputCount, maxPatterns);
  return Array.from({ length: count }, (_, n) =>
    Array.from({ length: inputCount }, (_, bit) => (n >> bit) & 1),
  );
}

function assignmentAt(inputs: string[], bits: number[]): InputAssignment {
  return Object.fromEntries(inputs.map((id, i) => [id, bits[i] as LogicValue]));
}

function simOptionsFor(patterns: number[][], gap: number, base?: SimOptions): SimOptions {
  return {
    ...base,
    maxTime: Math.max(base?.maxTime ?? 1_000_000, patterns.length * gap + gap),
  };
}

/** Simulate every input vector once and return outputs in pattern order. */
export function outputTable(
  circuit: Circuit,
  inputs: string[],
  outputs: string[],
  options: ValidityOptions = {},
): OutputTable {
  const gap = options.gap ?? 10;
  const patterns = inputPatterns(inputs.length, options);
  const sim = new DigitalSimulator(circuit, simOptionsFor(patterns, gap, options.sim));
  const table: OutputTable = [];
  for (let i = 0; i < patterns.length; i += 1) {
    sim.setInputs(assignmentAt(inputs, patterns[i]), i * gap);
    sim.advanceTo(i * gap + gap - 1);
    table.push(outputs.map((node) => sim.read(node)));
  }
  return table;
}

/** Find the first input vector where the faulty circuit differs from `healthy`. */
export function firstDifference(
  faulty: Circuit,
  healthy: OutputTable,
  inputs: string[],
  outputs: string[],
  options: ValidityOptions = {},
): Difference | null {
  const gap = options.gap ?? 10;
  const patterns = inputPatterns(inputs.length, options);
  const sim = new DigitalSimulator(faulty, simOptionsFor(patterns, gap, options.sim));
  for (let i = 0; i < patterns.length; i += 1) {
    sim.setInputs(assignmentAt(inputs, patterns[i]), i * gap);
    sim.advanceTo(i * gap + gap - 1);
    const faultyValues = outputs.map((node) => sim.read(node));
    const healthyValues = healthy[i];
    if (faultyValues.some((value, j) => value !== healthyValues[j])) {
      return {
        index: i,
        inputs: assignmentAt(inputs, patterns[i]),
        healthy: healthyValues,
        faulty: faultyValues,
      };
    }
  }
  return null;
}

/** A level is valid when at least one input makes a fault observable. */
export function isValidFault(
  circuit: Circuit,
  fault: Fault,
  inputs: string[],
  outputs: string[],
  options: ValidityOptions = {},
): boolean {
  const healthy = outputTable(circuit, inputs, outputs, options);
  return firstDifference(applyFault(circuit, fault), healthy, inputs, outputs, options) !== null;
}

/** Full output signature; faults with the same signature are indistinguishable. */
export function faultSignature(
  circuit: Circuit,
  fault: Fault,
  inputs: string[],
  outputs: string[],
  options: ValidityOptions = {},
): string {
  return outputTable(applyFault(circuit, fault), inputs, outputs, options)
    .flat()
    .join("");
}

export function healthySignature(
  circuit: Circuit,
  inputs: string[],
  outputs: string[],
  options: ValidityOptions = {},
): string {
  return outputTable(circuit, inputs, outputs, options).flat().join("");
}
