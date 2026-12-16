import type { Circuit } from "../../circuit/types";
import {
  AnalogSimulator,
  type AnalogInputs,
  type AnalogWaveform,
} from "./simulator";

export type ScopeNode = { node: string; label: string };

/** Probe-friendly nodes for an analog circuit, in display order. */
export function scopeNodes(circuit: Circuit): ScopeNode[] {
  const nodes: ScopeNode[] = [];
  for (const component of circuit.components) {
    if (component.type === "source" || component.type === "vsource") {
      nodes.push({ node: component.id, label: `IN ${component.label ?? component.id}` });
    } else if (component.type === "probe") {
      nodes.push({ node: component.id, label: `OUT ${component.label ?? component.id}` });
    }
  }
  for (const net of circuit.nets) {
    nodes.push({ node: net.id, label: `NET ${net.label ?? net.id}` });
  }
  return nodes;
}

export type ScopeOptions = {
  /** Input sinusoid frequency in hertz. Zero gives a DC trace. */
  frequency?: number;
  /** Total displayed time in seconds. */
  duration?: number;
  /** Sample spacing in seconds. */
  step?: number;
  /** Display scaling, stored with the trace for the grid and readouts. */
  voltsPerDiv?: number;
  timePerDiv?: number;
  /** Safety cap for long captures. */
  maxSamples?: number;
};

export type ScopeMeasurement = {
  /** Peak-to-peak voltage of the captured samples. */
  vpp: number;
  /** Frequency estimated from rising mean crossings, or zero for DC. */
  frequency: number;
  /** Mean voltage, which is the DC offset for a sine wave. */
  mean: number;
};

export type ScopeChannel = AnalogWaveform & ScopeNode & { measurement: ScopeMeasurement };

export type ScopeTrace = {
  channels: ScopeChannel[];
  times: number[];
  duration: number;
  step: number;
  frequency: number;
  voltsPerDiv: number;
  timePerDiv: number;
};

/** Measure Vpp, DC mean and frequency from rising crossings of the mean. */
export function measureSignal(times: number[], values: number[]): ScopeMeasurement {
  if (times.length === 0 || values.length === 0) {
    return { vpp: 0, frequency: 0, mean: 0 };
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const vpp = Math.max(...values) - Math.min(...values);
  const crossings: number[] = [];

  for (let i = 1; i < times.length; i += 1) {
    const before = values[i - 1] - mean;
    const after = values[i] - mean;
    if (before <= 0 && after > 0 && after !== before) {
      const fraction = -before / (after - before);
      crossings.push(times[i - 1] + fraction * (times[i] - times[i - 1]));
    }
  }

  if (crossings.length < 2) return { vpp, frequency: 0, mean };
  const periods = crossings.slice(1).map((time, index) => time - crossings[index]);
  const period = periods.reduce((sum, value) => sum + value, 0) / periods.length;
  return { vpp, frequency: period > 0 ? 1 / period : 0, mean };
}

/**
 * Build two-channel oscilloscope samples with the hidden fault already
 * applied by the caller. Pure TypeScript, safe to call from any view.
 */
export function buildScopeTrace(
  circuit: Circuit,
  nodes: ScopeNode[],
  inputs: AnalogInputs,
  options: ScopeOptions = {},
): ScopeTrace {
  if (circuit.kind !== "analog") {
    throw new Error(`Oscilloscope requires an analog circuit: ${circuit.id}`);
  }
  const frequency = Math.max(0, Number.isFinite(options.frequency) ? options.frequency! : 0);
  const requestedStep = options.step ?? (options.timePerDiv ?? 0.002) / 20;
  const maxSamples = options.maxSamples ?? 2_000;
  const step = Math.max(1e-9, requestedStep, (options.duration ?? 0.01) / maxSamples);
  const duration = Math.max(step, options.duration ?? 0.01);
  const timePerDiv = Math.max(step, options.timePerDiv ?? duration / 10);
  const voltsPerDiv = Math.max(1e-6, options.voltsPerDiv ?? 1);

  const sim = new AnalogSimulator(circuit);
  const channels = nodes.slice(0, 2).map(({ node, label }) => {
    const waveform = sim.waveform(node, inputs, { frequency, duration, step });
    return {
      node,
      label,
      ...waveform,
      measurement: measureSignal(waveform.times, waveform.values),
    };
  });

  return {
    channels,
    times: channels[0]?.times ?? [],
    duration,
    step,
    frequency,
    voltsPerDiv,
    timePerDiv,
  };
}
