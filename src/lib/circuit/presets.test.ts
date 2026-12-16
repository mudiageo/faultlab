import { describe, expect, it } from "vite-plus/test";
import {
  allCircuitPresets,
  allPresets,
  c1GatePresets,
  c1Not,
  c2Decoder2to4,
  c2FullAdder,
  c2HalfAdder,
  c2Mux2to1,
  c2Mux4to1,
  c2Presets,
  c2RippleAdder4,
  c3Counter2,
  c4DividerLoad,
  c4Follower,
  c4Inverting,
  c4NonInverting,
  c4Presets,
  c4RcLowPass,
  c3Dff,
  c3Jkff,
  c3Presets,
  c3SrLatch,
} from "./presets";

function assertValidPreset(
  preset: { id: string; inputs: string[]; outputs: string[]; circuit: { version: number; kind: string; components: { id: string; pins: { id: string }[] }[]; nets: { id: string; pins: string[] }[] } },
  expectedKind = "digital",
) {
  expect(preset.circuit.version).toBe(1);
  expect(preset.circuit.kind).toBe(expectedKind);
  const compIds = new Set(preset.circuit.components.map((c) => c.id));
  expect(compIds.size).toBe(preset.circuit.components.length);
  const netIds = new Set(preset.circuit.nets.map((n) => n.id));
  expect(netIds.size).toBe(preset.circuit.nets.length);
  const pinRefs = new Set(
    preset.circuit.components.flatMap((c) => c.pins.map((p) => `${c.id}.${p.id}`)),
  );
  // all net refs exist
  for (const n of preset.circuit.nets) {
    expect(n.pins.length).toBeGreaterThan(1);
    for (const ref of n.pins) expect(pinRefs.has(ref), `${preset.id} missing ref ${ref}`).toBe(true);
  }
  // no pin connected to two nets
  const seen = new Set<string>();
  for (const n of preset.circuit.nets) {
    for (const ref of n.pins) {
      expect(seen.has(ref), `${preset.id} duplicate ref ${ref}`).toBe(false);
      seen.add(ref);
    }
  }
  // declared inputs/outputs exist as components
  for (const id of preset.inputs) expect(compIds.has(id), `${preset.id} missing input ${id}`).toBe(true);
  for (const id of preset.outputs) expect(compIds.has(id), `${preset.id} missing output ${id}`).toBe(true);
}

describe("C1 gate presets", () => {
  it("includes all required gate presets", () => {
    const ids = c1GatePresets.map((p) => p.id).sort();
    expect(ids).toEqual(["c1-and", "c1-nand", "c1-nor", "c1-not", "c1-or", "c1-xnor", "c1-xor"]);
  });

  it("are structurally valid", () => {
    for (const preset of c1GatePresets) assertValidPreset(preset);
  });

  it("NOT preset has one input and one output", () => {
    expect(c1Not.inputs).toEqual(["sw-a"]);
    expect(c1Not.outputs).toEqual(["lamp-out"]);
  });
});

describe("C2 presets", () => {
  it("includes required C2 presets", () => {
    const ids = c2Presets.map((p) => p.id).sort();
    expect(ids).toEqual([
      "c2-decoder-2to4",
      "c2-full-adder",
      "c2-half-adder",
      "c2-mux-2to1",
      "c2-mux-4to1",
      "c2-ripple-adder-4",
    ]);
  });

  it("are structurally valid", () => {
    for (const preset of c2Presets) assertValidPreset(preset);
  });

  it("has expected IO shapes", () => {
    expect(c2HalfAdder.inputs).toHaveLength(2);
    expect(c2HalfAdder.outputs).toHaveLength(2);
    expect(c2FullAdder.inputs).toHaveLength(3);
    expect(c2FullAdder.outputs).toHaveLength(2);
    expect(c2Mux2to1.inputs).toHaveLength(3);
    expect(c2Mux2to1.outputs).toHaveLength(1);
    expect(c2Mux4to1.inputs).toHaveLength(6);
    expect(c2Mux4to1.outputs).toHaveLength(1);
    expect(c2Decoder2to4.inputs).toHaveLength(2);
    expect(c2Decoder2to4.outputs).toHaveLength(4);
    expect(c2RippleAdder4.inputs).toHaveLength(9); // A0-3,B0-3,Cin
    expect(c2RippleAdder4.outputs).toHaveLength(5); // S0-3,Cout
  });
});

describe("C3 presets", () => {
  it("includes the required sequential circuits", () => {
    const ids = c3Presets.map((preset) => preset.id).sort();
    expect(ids).toEqual([
      "c3-counter-2",
      "c3-dff",
      "c3-jkff",
      "c3-sr-latch",
    ]);
  });

  it("are structurally valid", () => {
    for (const preset of c3Presets) assertValidPreset(preset);
  });

  it("has expected IO shapes", () => {
    expect(c3SrLatch.inputs).toHaveLength(2);
    expect(c3SrLatch.outputs).toHaveLength(2);
    expect(c3Dff.inputs).toHaveLength(1);
    expect(c3Dff.outputs).toHaveLength(2);
    expect(c3Jkff.inputs).toHaveLength(2);
    expect(c3Jkff.outputs).toHaveLength(2);
    expect(c3Counter2.inputs).toHaveLength(0);
    expect(c3Counter2.outputs).toHaveLength(2);
  });
});

describe("C4 analog presets", () => {
  it("includes all required analog circuits", () => {
    const ids = c4Presets.map((preset) => preset.id).sort();
    expect(ids).toEqual([
      "c4-divider-load",
      "c4-follower",
      "c4-inverting",
      "c4-non-inverting",
      "c4-rc-low-pass",
    ]);
  });

  it("are structurally valid analog circuits", () => {
    for (const preset of c4Presets) assertValidPreset(preset, "analog");
  });

  it("have expected IO shapes", () => {
    for (const preset of c4Presets) {
      expect(preset.inputs).toEqual(["vin"]);
      expect(preset.outputs).toEqual(["vout"]);
    }
  });
});

describe("preset registry", () => {
  it("exports all digital presets with unique ids", () => {
    const ids = allPresets.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(allPresets.length).toBe(c1GatePresets.length + c2Presets.length + c3Presets.length);
  });

  it("exports every shipped preset once", () => {
    const ids = allCircuitPresets.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(allCircuitPresets.length).toBe(allPresets.length + c4Presets.length);
  });
});
