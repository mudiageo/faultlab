import { describe, expect, it } from "vite-plus/test";
import type { Fault } from "../circuit/types";
import { allPresets, c1And } from "../circuit/presets";
import { evaluateDigital } from "../sim/digital/simulator";
import { applyFault, cloneCircuit } from "./apply";
import {
  groupBySignature,
  observableFaults,
  rawFaultCandidates,
} from "./candidates";
import {
  faultSignature,
  firstDifference,
  isValidFault,
  outputTable,
} from "./validity";

const sa0G1: Fault = { id: "f1", kind: "sa0", target: "g1.out" };
const sa1G1: Fault = { id: "f2", kind: "sa1", target: "g1.out" };

describe("applyFault", () => {
  it("does not mutate the source circuit", () => {
    const before = JSON.stringify(c1And.circuit);
    const faulty = applyFault(c1And.circuit, sa1G1);
    expect(JSON.stringify(c1And.circuit)).toBe(before);
    expect(faulty).not.toBe(c1And.circuit);
    expect(faulty.components[2].pins[2].stuck).toBe(1);
  });

  it("F1: stuck-at on an output pin overrides the gate", () => {
    const sa0Circuit = applyFault(c1And.circuit, sa0G1);
    const sa1Circuit = applyFault(c1And.circuit, sa1G1);
    expect(evaluateDigital(sa0Circuit, { "sw-a": 1, "sw-b": 1 }, ["lamp-out"])).toEqual({
      "lamp-out": 0,
    });
    expect(evaluateDigital(sa1Circuit, { "sw-a": 0, "sw-b": 0 }, ["lamp-out"])).toEqual({
      "lamp-out": 1,
    });
  });

  it("F1: stuck-at on an input pin overrides the switch", () => {
    const faulty = applyFault(c1And.circuit, {
      id: "f3",
      kind: "sa0",
      target: "sw-a.out",
    });
    expect(evaluateDigital(faulty, { "sw-a": 1, "sw-b": 1 }, ["lamp-out"])).toEqual({
      "lamp-out": 0,
    });
  });

  it("F2: opening a net or pin floats the affected input", () => {
    const cutNet = applyFault(c1And.circuit, { id: "f4", kind: "open", target: "n-b" });
    const cutPin = applyFault(c1And.circuit, { id: "f5", kind: "open", target: "g1.b" });
    const inputs = { "sw-a": 1, "sw-b": 1 };
    expect(evaluateDigital(cutNet, inputs, ["lamp-out"])).toEqual({ "lamp-out": "X" });
    expect(evaluateDigital(cutPin, inputs, ["lamp-out"])).toEqual({ "lamp-out": "X" });
  });

  it("F3: wrong gate swaps the component type", () => {
    const faulty = applyFault(c1And.circuit, {
      id: "f6",
      kind: "wrongGate",
      target: "g1",
      params: { to: "or" },
    });
    expect(evaluateDigital(faulty, { "sw-a": 1, "sw-b": 0 }, ["lamp-out"])).toEqual({
      "lamp-out": 1,
    });
  });

  it("applies F4 delay and rejects incompatible faults", () => {
    const race = applyFault(c1And.circuit, {
      id: "race",
      kind: "delay",
      target: "g1",
      params: { ns: 12 },
    });
    expect(race.components.find((component) => component.id === "g1")?.params?.delay).toBe(12);
    expect(() =>
      applyFault(c1And.circuit, {
        id: "bad",
        kind: "wrongGate",
        target: "g1",
        params: { to: "buffer" },
      }),
    ).toThrow(/supported gate type/);
  });
});

describe("validity check", () => {
  it("accepts a fault visible for some input and reports a witness", () => {
    expect(
      isValidFault(c1And.circuit, sa1G1, c1And.inputs, c1And.outputs),
    ).toBe(true);
    const healthy = outputTable(c1And.circuit, c1And.inputs, c1And.outputs);
    const difference = firstDifference(
      applyFault(c1And.circuit, sa1G1),
      healthy,
      c1And.inputs,
      c1And.outputs,
    );
    expect(difference).not.toBeNull();
    expect(difference?.inputs).toEqual({ "sw-a": 0, "sw-b": 0 });
    expect(difference?.healthy).toEqual([0]);
    expect(difference?.faulty).toEqual([1]);
  });

  it("rejects a fault that never changes an output", () => {
    const circuit = cloneCircuit(c1And.circuit);
    circuit.components.push({
      id: "g-unused",
      type: "and",
      pos: { x: 500, y: 0 },
      pins: [
        { id: "a", dir: "in" },
        { id: "b", dir: "in" },
        { id: "out", dir: "out" },
      ],
    });
    const fault: Fault = {
      id: "unused",
      kind: "wrongGate",
      target: "g-unused",
      params: { to: "or" },
    };
    expect(isValidFault(circuit, fault, c1And.inputs, c1And.outputs)).toBe(false);
  });

  it("groups indistinguishable faults by output signature", () => {
    const lampStuck: Fault = { id: "lamp", kind: "sa0", target: "lamp-out.in" };
    expect(
      faultSignature(c1And.circuit, sa0G1, c1And.inputs, c1And.outputs, { maxPatterns: 4 }),
    ).toBe(
      faultSignature(c1And.circuit, lampStuck, c1And.inputs, c1And.outputs, { maxPatterns: 4 }),
    );
    const groups = groupBySignature(
      c1And.circuit,
      [sa0G1, lampStuck, sa1G1],
      c1And.inputs,
      c1And.outputs,
      { maxPatterns: 4 },
    );
    expect(groups.some((group) => group.faults.length === 2)).toBe(true);
  });
});

describe("candidate generation", () => {
  it("keeps every observable fault on a simple gate preset", () => {
    const raw = rawFaultCandidates(c1And.circuit);
    const valid = observableFaults(c1And.circuit, c1And.inputs, c1And.outputs);
    expect(raw.length).toBeGreaterThan(20);
    expect(valid.length).toBe(raw.length);
  });

  it("produces only observable faults for every shipped preset", () => {
    for (const preset of allPresets) {
      const valid = observablePresetFaultsFor(preset);
      expect(valid.length, preset.id).toBeGreaterThan(0);
      const healthy = outputTable(preset.circuit, preset.inputs, preset.outputs);
      for (const fault of valid) {
        const difference = firstDifference(
          applyFault(preset.circuit, fault),
          healthy,
          preset.inputs,
          preset.outputs,
        );
        expect(difference, `${preset.id}: ${fault.id}`).not.toBeNull();
      }
    }
  });
});

function observablePresetFaultsFor(preset: (typeof allPresets)[number]) {
  return observableFaults(preset.circuit, preset.inputs, preset.outputs, { maxPatterns: 256 });
}
