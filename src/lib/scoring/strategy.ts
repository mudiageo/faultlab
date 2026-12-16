import type { Circuit, LogicValue } from "../circuit/types";
import { applyFault } from "../faults/apply";
import { inputPatterns, type ValidityOptions } from "../faults/validity";
import {
  analogInputAssignments,
  type AnalogInputs,
} from "../faults/analogValidity";
import type { CandidateOptions } from "../faults/candidates";
import { AnalogSimulator } from "../sim/analog/simulator";
import { DigitalSimulator, type SimOptions } from "../sim/digital/simulator";
import type { InputAssignment } from "../faults/validity";
import type { Suspect } from "./suspects";

export type StrategyProbe = {
  node: string;
  inputs: Record<string, LogicValue | number | boolean>;
};
export type StrategyResult = {
  probeCount: number;
  remaining: number;
  probes: StrategyProbe[];
};

function assignmentAt(inputs: string[], bits: number[]): InputAssignment {
  return Object.fromEntries(inputs.map((id, i) => [id, bits[i] as LogicValue]));
}

/** Default probe points for a level when the UI has not supplied a shorter list. */
export function defaultProbeNodes(circuit: Circuit): string[] {
  const nodes = new Set<string>();
  for (const net of circuit.nets) nodes.add(net.id);
  for (const component of circuit.components) {
    for (const pin of component.pins) nodes.add(`${component.id}.${pin.id}`);
    if (component.pins.some((p) => p.dir === "in")) nodes.add(component.id);
  }
  return [...nodes];
}

function simOptionsFor(patterns: number[][], gap: number, base?: SimOptions): SimOptions {
  return {
    ...base,
    maxTime: Math.max(base?.maxTime ?? 1_000_000, patterns.length * gap + gap),
  };
}

function analogBestStrategy(
  suspects: Suspect[],
  circuit: Circuit,
  inputs: string[],
  probeNodes: string[],
  options: CandidateOptions,
): StrategyResult {
  if (suspects.length <= 1 || probeNodes.length === 0) {
    return { probeCount: 0, remaining: suspects.length, probes: [] };
  }

  const assignments = analogInputAssignments(inputs, options);
  const frequency = options.frequency ?? 0;
  const table: number[][] = suspects.map((suspect) => {
    const faulty = applyFault(circuit, suspect.representative);
    const sim = new AnalogSimulator(faulty);
    return assignments.flatMap((assignment) =>
      probeNodes.map((node) =>
        frequency > 0
          ? sim.magnitude(node, assignment as AnalogInputs, { frequency })
          : sim.voltage(node, assignment as AnalogInputs),
      ),
    );
  });

  let remaining = suspects.map((_, index) => index);
  const used = new Set<number>();
  const probes: StrategyProbe[] = [];

  while (remaining.length > 1) {
    let best: { key: number; expected: number; largest: number[] } | undefined;
    for (let key = 0; key < assignments.length * probeNodes.length; key += 1) {
      if (used.has(key)) continue;
      const groups = new Map<number, number[]>();
      for (const suspectIndex of remaining) {
        const bucket = Math.round(table[suspectIndex][key] * 1000);
        const group = groups.get(bucket) ?? [];
        group.push(suspectIndex);
        groups.set(bucket, group);
      }
      const expected =
        [...groups.values()].reduce((sum, group) => sum + group.length ** 2, 0) /
        remaining.length;
      const largest = [...groups.values()].sort((a, b) => b.length - a.length)[0];
      if (
        !best ||
        expected < best.expected ||
        (expected === best.expected && largest.length < best.largest.length)
      ) {
        best = { key, expected, largest };
      }
    }
    if (!best || best.largest.length >= remaining.length) break;
    used.add(best.key);
    probes.push({
      node: probeNodes[best.key % probeNodes.length],
      inputs: assignments[Math.floor(best.key / probeNodes.length)],
    });
    remaining = best.largest;
  }

  return { probeCount: probes.length, remaining: remaining.length, probes };
}

/**
 * Greedy best strategy used only as a scoring benchmark (ARCHITECTURE).
 * At each step we pick the (input, node) probe with the lowest expected
 * remaining suspect count, then follow the largest branch (worst case).
 */
export function bestStrategy(
  suspects: Suspect[],
  circuit: Circuit,
  inputs: string[],
  probeNodes: string[],
  options: CandidateOptions = {},
): StrategyResult {
  if (suspects.length <= 1) return { probeCount: 0, remaining: suspects.length, probes: [] };
  if (circuit.kind === "analog") {
    return analogBestStrategy(suspects, circuit, inputs, probeNodes, options);
  }

  const gap = options.gap ?? 10;
  const patterns = inputPatterns(inputs.length, options);
  const simOptions = simOptionsFor(patterns, gap, options.sim);
  const slot = (pattern: number, node: number) => pattern * probeNodes.length + node;

  // One simulation per suspect gives a reusable table of probe outcomes.
  const table: LogicValue[][] = suspects.map((suspect) => {
    const faulty = applyFault(circuit, suspect.representative);
    const sim = new DigitalSimulator(faulty, simOptions);
    const row: LogicValue[] = [];
    for (let p = 0; p < patterns.length; p += 1) {
      sim.setInputs(assignmentAt(inputs, patterns[p]), p * gap);
      sim.advanceTo(p * gap + gap - 1);
      for (const node of probeNodes) row.push(sim.read(node));
    }
    return row;
  });

  let remaining = suspects.map((_, index) => index);
  const used = new Set<number>();
  const probes: StrategyProbe[] = [];

  while (remaining.length > 1) {
    let best:
      | { key: number; expected: number; largest: number[] }
      | undefined;

    for (let p = 0; p < patterns.length; p += 1) {
      for (let n = 0; n < probeNodes.length; n += 1) {
        const key = slot(p, n);
        if (used.has(key)) continue;
        const groups = new Map<LogicValue, number[]>();
        for (const suspectIndex of remaining) {
          const value = table[suspectIndex][key];
          const group = groups.get(value) ?? [];
          group.push(suspectIndex);
          groups.set(value, group);
        }
        const expected =
          [...groups.values()].reduce((sum, group) => sum + group.length ** 2, 0) /
          remaining.length;
        const largest = [...groups.values()].sort((a, b) => b.length - a.length)[0];
        if (
          !best ||
          expected < best.expected ||
          (expected === best.expected && largest.length < best.largest.length)
        ) {
          best = { key, expected, largest };
        }
      }
    }

    if (!best || best.largest.length >= remaining.length) break;
    used.add(best.key);
    probes.push({
      node: probeNodes[best.key % probeNodes.length],
      inputs: assignmentAt(inputs, patterns[Math.floor(best.key / probeNodes.length)]),
    });
    remaining = best.largest;
  }

  return { probeCount: probes.length, remaining: remaining.length, probes };
}
