import { describe, expect, it } from "vite-plus/test";
import type { Circuit, CircuitPreset, Component, LogicValue, Net } from "../../circuit/types";
import {
  allPresets,
  c1And,
  c1GatePresets,
  c1Or,
  c2Decoder2to4,
  c2FullAdder,
  c2HalfAdder,
  c2Mux2to1,
  c2Mux4to1,
  c2RippleAdder4,
} from "../../circuit/presets";
import { DigitalSimulator, evaluateDigital, sampleDigital } from "./simulator";

type Bits = number[];

function inputMap(preset: CircuitPreset, bits: Bits): Record<string, LogicValue> {
  return Object.fromEntries(preset.inputs.map((id, i) => [id, bits[i] as LogicValue]));
}

function checkPreset(preset: CircuitPreset, bits: Bits, expected: Bits): void {
  const actual = evaluateDigital(preset.circuit, inputMap(preset, bits), preset.outputs);
  expect(Object.values(actual)).toEqual(expected);
}

function allBitPatterns(count: number): Bits[] {
  return Array.from({ length: 2 ** count }, (_, n) =>
    Array.from({ length: count }, (_, i) => (n >> i) & 1),
  );
}

const C1_EXPECTED: Record<string, (a: number, b: number) => number> = {
  "c1-and": (a, b) => a & b,
  "c1-or": (a, b) => a | b,
  "c1-nand": (a, b) => 1 - (a & b),
  "c1-nor": (a, b) => 1 - (a | b),
  "c1-xor": (a, b) => a ^ b,
  "c1-xnor": (a, b) => 1 - (a ^ b),
};

describe("C1 truth tables", () => {
  it("matches every gate for all inputs", () => {
    for (const preset of c1GatePresets) {
      const inputs = preset.inputs.length;
      for (const bits of allBitPatterns(inputs)) {
        const expected = inputs === 1 ? 1 - bits[0] : C1_EXPECTED[preset.id](bits[0], bits[1]);
        checkPreset(preset, bits, [expected]);
      }
    }
  });
});

describe("C2 circuits", () => {
  it("half adder: S = A xor B, C = A and B", () => {
    for (const [a, b] of allBitPatterns(2)) {
      checkPreset(c2HalfAdder, [a, b], [a ^ b, a & b]);
    }
  });

  it("full adder: S = A xor B xor Cin, Cout = AB + Cin(A xor B)", () => {
    for (const [a, b, cin] of allBitPatterns(3)) {
      const ab = a ^ b;
      checkPreset(c2FullAdder, [a, b, cin], [ab ^ cin, (a & b) | (cin & ab)]);
    }
  });

  it("2:1 mux selects A when S=0, B when S=1", () => {
    for (const [a, b, s] of allBitPatterns(3)) {
      checkPreset(c2Mux2to1, [a, b, s], [s ? b : a]);
    }
  });

  it("4:1 mux selects D[S1S0] with S1 as MSB", () => {
    for (const bits of allBitPatterns(6)) {
      const [d0, d1, d2, d3, s1, s0] = bits;
      const selected = [d0, d1, d2, d3][(s1 << 1) | s0];
      checkPreset(c2Mux4to1, bits, [selected]);
    }
  });

  it("2-to-4 decoder drives exactly one output", () => {
    for (const [a1, a0] of allBitPatterns(2)) {
      const index = (a1 << 1) | a0;
      checkPreset(
        c2Decoder2to4,
        [a1, a0],
        [0, 1, 2, 3].map((i) => (i === index ? 1 : 0)),
      );
    }
  });

  it("4-bit ripple adder matches arithmetic over all 512 cases", () => {
    for (const bits of allBitPatterns(9)) {
      const [a0, a1, a2, a3, b0, b1, b2, b3, cin] = bits;
      const a = a0 | (a1 << 1) | (a2 << 2) | (a3 << 3);
      const b = b0 | (b1 << 1) | (b2 << 2) | (b3 << 3);
      const total = a + b + cin;
      checkPreset(
        c2RippleAdder4,
        bits,
        [0, 1, 2, 3].map((i) => (total >> i) & 1).concat((total >> 4) & 1),
      );
    }
  });

  it("all shipped presets can be simulated without errors", () => {
    for (const preset of allPresets) {
      const sim = new DigitalSimulator(preset.circuit);
      sim.setInputs(Object.fromEntries(preset.inputs.map((id) => [id, 0])), 0);
      sim.settle();
      for (const output of preset.outputs) {
        expect([0, 1, "X"]).toContain(sim.read(output));
      }
    }
  });
});

describe("three-valued logic", () => {
  it("0 dominates AND, 1 dominates OR, X propagates otherwise", () => {
    expect(evaluateDigital(c1And.circuit, { "sw-a": 1, "sw-b": "X" }, ["lamp-out"])).toEqual({
      "lamp-out": "X",
    });
    expect(evaluateDigital(c1And.circuit, { "sw-a": 0, "sw-b": "X" }, ["lamp-out"])).toEqual({
      "lamp-out": 0,
    });
    const floatingOr = {
      ...c1Or.circuit,
      nets: c1Or.circuit.nets.map((net) =>
        net.id === "n-b" ? { ...net, pins: net.pins.filter((ref) => ref !== "sw-b.out") } : net,
      ),
    };
    expect(evaluateDigital(floatingOr, { "sw-a": 1 }, ["lamp-out"])).toEqual({ "lamp-out": 1 });
    expect(evaluateDigital(floatingOr, { "sw-a": 0 }, ["lamp-out"])).toEqual({ "lamp-out": "X" });
  });

  it("treats a net with no driver as floating X", () => {
    const sim = new DigitalSimulator(c1And.circuit);
    expect(sim.read("n-a")).toBe("X");
    expect(sim.read("sw-a")).toBe("X");
    sim.setInputs({ "sw-a": 1, "sw-b": 1 }, 0);
    sim.settle();
    expect(sim.read("lamp-out")).toBe(1);
  });

  it("supports forced stuck-at values and releasing them", () => {
    const sim = new DigitalSimulator(c1And.circuit);
    sim.setInputs({ "sw-a": 0, "sw-b": 1 }, 0);
    sim.settle();
    expect(sim.read("lamp-out")).toBe(0);
    sim.force("n-y", 1);
    expect(sim.read("lamp-out")).toBe(1);
    sim.force("n-y", null);
    expect(sim.read("lamp-out")).toBe(0);
  });

  it("shorts between two drivers resolve to X", () => {
    const circuit = makeCircuit(
      [
        sw("sw-a", 0, 0),
        sw("sw-b", 0, 60),
        lamp("lamp-y", 30, 0),
      ],
      [net("n-y", ["sw-a.out", "sw-b.out", "lamp-y.in"])],
    );
    const sim = new DigitalSimulator(circuit);
    sim.setInputs({ "sw-a": 0, "sw-b": 1 }, 0);
    sim.settle();
    expect(sim.read("lamp-y")).toBe("X");
  });
});

describe("gate delays", () => {
  it("delays a NOT output by params.delay", () => {
    const circuit = makeCircuit(
      [sw("sw-a", 0, 0), gate("g1", "not", 140, 0, 10), lamp("lamp-y", 300, 0)],
      [net("n-a", ["sw-a.out", "g1.a"]), net("n-y", ["g1.out", "lamp-y.in"])],
    );
    circuit.components[1].params = { delay: 10 };

    const samples = sampleDigital(
      circuit,
      [
        { t: 0, inputs: { "sw-a": 0 } },
        { t: 20, inputs: { "sw-a": 1 } },
      ],
      [
        { t: 0, node: "lamp-y" },
        { t: 9, node: "lamp-y" },
        { t: 10, node: "lamp-y" },
        { t: 20, node: "lamp-y" },
        { t: 29, node: "lamp-y" },
        { t: 30, node: "lamp-y" },
      ],
    );
    expect(samples.map((s) => s.value)).toEqual(["X", "X", 1, 1, 1, 0]);
  });

  it("accumulates delay across a gate chain", () => {
    const circuit = makeCircuit(
      [
        sw("sw-a", 0, 0),
        gate("g1", "not", 120, 0, 5),
        gate("g2", "not", 260, 0, 5),
        lamp("lamp-y", 400, 0),
      ],
      [
        net("n-a", ["sw-a.out", "g1.a"]),
        net("n-g1", ["g1.out", "g2.a"]),
        net("n-y", ["g2.out", "lamp-y.in"]),
      ],
    );
    circuit.components[1].params = { delay: 5 };
    circuit.components[2].params = { delay: 5 };
    const sim = new DigitalSimulator(circuit);
    sim.setInputs({ "sw-a": 0 }, 0);
    expect(sim.observe("g1.out", 4)).toBe("X");
    expect(sim.observe("g1.out", 5)).toBe(1);
    expect(sim.observe("lamp-y", 9)).toBe("X");
    expect(sim.observe("lamp-y", 10)).toBe(0);
  });

  it("supports cross-coupled NAND latch feedback", () => {
    const circuit = makeCircuit(
      [
        sw("sw-s", 0, 0), // active-low set
        sw("sw-r", 1, 60), // active-low reset
        gate("nand-q", "nand", 160, 0, 1),
        gate("nand-qbar", "nand", 160, 100, 1),
        lamp("lamp-q", 320, 0),
        lamp("lamp-qbar", 320, 100),
      ],
      [
        net("n-s", ["sw-s.out", "nand-q.a"]),
        net("n-r", ["sw-r.out", "nand-qbar.a"]),
        net("n-q", ["nand-q.out", "nand-qbar.b", "lamp-q.in"]),
        net("n-qbar", ["nand-qbar.out", "nand-q.b", "lamp-qbar.in"]),
      ],
    );
    circuit.components[2].params = { delay: 1 };
    circuit.components[3].params = { delay: 1 };
    const sim = new DigitalSimulator(circuit);
    sim.setInputs({ "sw-s": 0, "sw-r": 1 }, 0);
    expect(sim.observe("lamp-q", 3)).toBe(1);
    expect(sim.observe("lamp-qbar", 3)).toBe(0);

    sim.setInputs({ "sw-s": 1, "sw-r": 1 }, 10); // hold
    expect(sim.observe("lamp-q", 15)).toBe(1);
    expect(sim.observe("lamp-qbar", 15)).toBe(0);

    sim.setInputs({ "sw-s": 1, "sw-r": 0 }, 20); // reset
    expect(sim.observe("lamp-q", 25)).toBe(0);
    expect(sim.observe("lamp-qbar", 25)).toBe(1);
  });
});

// Local helpers keep test circuits independent of the preset builders.
function sw(id: string, x: number, y: number): Component {
  return {
    id,
    type: "switch",
    pos: { x, y },
    pins: [{ id: "out", dir: "out" }],
  };
}

function lamp(id: string, x: number, y: number): Component {
  return {
    id,
    type: "lamp",
    pos: { x, y },
    pins: [{ id: "in", dir: "in" }],
  };
}

function gate(id: string, type: string, x: number, y: number, delay: number): Component {
  return {
    id,
    type,
    pos: { x, y },
    params: { delay },
    pins: [
      { id: "a", dir: "in" },
      { id: "b", dir: "in" },
      { id: "out", dir: "out" },
    ],
  };
}

function net(id: string, pins: string[]): Net {
  return { id, pins };
}

function makeCircuit(components: Component[], nets: Net[]): Circuit {
  return { id: "test", version: 1, kind: "digital", components, nets };
}
