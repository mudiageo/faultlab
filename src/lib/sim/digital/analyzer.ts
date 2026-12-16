import type { Circuit, LogicValue } from "../../circuit/types";
import {
  DigitalSimulator,
  type DigitalChange,
  type InputValues,
  type SimOptions,
} from "./simulator";

export type AnalyzerOptions = {
  /** Last time shown, in abstract simulator time units. */
  duration?: number;
  /** Time between displayed samples. */
  step?: number;
  /** Safety limit for long traces. */
  maxTime?: number;
  sim?: SimOptions;
};

export type AnalyzerChannel = {
  node: string;
  label: string;
  values: LogicValue[];
};

export type AnalyzerTrace = {
  times: number[];
  channels: AnalyzerChannel[];
  duration: number;
  step: number;
};

export type AnalyzerNode = { node: string; label: string };

/** Latest input value at or before `time`, starting from `defaults`. */
export function inputsAtTime(
  changes: DigitalChange[],
  time: number,
  defaults: InputValues = {},
): InputValues {
  const values: InputValues = { ...defaults };
  for (const change of [...changes].sort((a, b) => a.t - b.t)) {
    if (change.t > time) break;
    Object.assign(values, change.inputs);
  }
  return values;
}

/** Probe-friendly nodes for a circuit, in display order. */
export function analyzerNodes(circuit: Circuit): AnalyzerNode[] {
  const nodes: AnalyzerNode[] = [];
  for (const component of circuit.components) {
    const label = component.label ?? component.id;
    if (component.type === "switch") {
      nodes.push({ node: component.id, label: `IN ${label}` });
      continue;
    }
    for (const pin of component.pins) {
      nodes.push({
        node: `${component.id}.${pin.id}`,
        label: `${label}.${pin.label ?? pin.id}`,
      });
    }
  }
  for (const net of circuit.nets) {
    nodes.push({ node: net.id, label: `NET ${net.label ?? net.id}` });
  }
  return nodes;
}

/**
 * Sample selected nodes over time with a set of scheduled input changes.
 * Pure TypeScript: the caller supplies an already-faulted circuit.
 */
export function buildAnalyzerTrace(
  circuit: Circuit,
  changes: DigitalChange[],
  nodes: AnalyzerNode[],
  options: AnalyzerOptions = {},
): AnalyzerTrace {
  const step = Math.max(1, options.step ?? 5);
  const duration = Math.max(step, options.duration ?? 80);
  const times: number[] = [];
  for (let time = 0; time <= duration; time += step) times.push(time);

  const sim = new DigitalSimulator(circuit, {
    ...options.sim,
    maxTime: Math.max(options.maxTime ?? 1_000_000, duration + step),
  });
  for (const change of [...changes].sort((a, b) => a.t - b.t)) {
    sim.setInputs(change.inputs, change.t);
  }

  const values = new Map<string, LogicValue[]>(nodes.map(({ node }) => [node, []]));
  for (const time of times) {
    for (const { node } of nodes) {
      values.get(node)!.push(sim.observe(node, time));
    }
  }

  return {
    times,
    channels: nodes.map(({ node, label }) => ({ node, label, values: values.get(node)! })),
    duration,
    step,
  };
}
