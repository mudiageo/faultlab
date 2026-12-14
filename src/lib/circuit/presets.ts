import type { Circuit, CircuitPreset, Component, Net } from "./types";

const pos = (x: number, y: number) => ({ x, y });

function gate2(
  id: string,
  type: "and" | "or" | "nand" | "nor" | "xor" | "xnor",
  x: number,
  y: number,
): Component {
  return {
    id,
    type,
    pos: pos(x, y),
    pins: [
      { id: "a", dir: "in", label: "A" },
      { id: "b", dir: "in", label: "B" },
      { id: "out", dir: "out", label: "Y" },
    ],
  };
}

function gateNot(id: string, x: number, y: number): Component {
  return {
    id,
    type: "not",
    pos: pos(x, y),
    pins: [
      { id: "in", dir: "in", label: "A" },
      { id: "out", dir: "out", label: "Y" },
    ],
  };
}

function sw(id: string, label: string, x: number, y: number): Component {
  return {
    id,
    type: "switch",
    label,
    pos: pos(x, y),
    pins: [{ id: "out", dir: "out", label }],
  };
}

function lamp(id: string, label: string, x: number, y: number): Component {
  return {
    id,
    type: "lamp",
    label,
    pos: pos(x, y),
    pins: [{ id: "in", dir: "in", label }],
  };
}

function net(id: string, pins: string[], label?: string): Net {
  return { id, pins, ...(label ? { label } : {}) };
}

function makeCircuit(id: string, label: string, components: Component[], nets: Net[]): Circuit {
  return { id, version: 1, kind: "digital", components, nets, label };
}

// C1: basic gate demo circuits (one per gate) for truth-table validation / teaching.
export const c1And: CircuitPreset = {
  id: "c1-and",
  label: "AND gate",
  description: "2-input AND gate with switches and lamp.",
  inputs: ["sw-a", "sw-b"],
  outputs: ["lamp-out"],
  circuit: makeCircuit(
    "c1-and",
    "AND gate",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 80),
      gate2("g1", "and", 140, 40),
      lamp("lamp-out", "Y", 300, 40),
    ],
    [
      net("n-a", ["sw-a.out", "g1.a"], "A"),
      net("n-b", ["sw-b.out", "g1.b"], "B"),
      net("n-y", ["g1.out", "lamp-out.in"], "Y"),
    ],
  ),
};

export const c1Or: CircuitPreset = {
  id: "c1-or",
  label: "OR gate",
  description: "2-input OR gate with switches and lamp.",
  inputs: ["sw-a", "sw-b"],
  outputs: ["lamp-out"],
  circuit: makeCircuit(
    "c1-or",
    "OR gate",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 80),
      gate2("g1", "or", 140, 40),
      lamp("lamp-out", "Y", 300, 40),
    ],
    [
      net("n-a", ["sw-a.out", "g1.a"], "A"),
      net("n-b", ["sw-b.out", "g1.b"], "B"),
      net("n-y", ["g1.out", "lamp-out.in"], "Y"),
    ],
  ),
};

export const c1Not: CircuitPreset = {
  id: "c1-not",
  label: "NOT gate",
  description: "Inverter with switch and lamp.",
  inputs: ["sw-a"],
  outputs: ["lamp-out"],
  circuit: makeCircuit(
    "c1-not",
    "NOT gate",
    [sw("sw-a", "A", 0, 40), gateNot("g1", 140, 40), lamp("lamp-out", "Y", 300, 40)],
    [net("n-a", ["sw-a.out", "g1.in"], "A"), net("n-y", ["g1.out", "lamp-out.in"], "Y")],
  ),
};

export const c1Nand: CircuitPreset = {
  id: "c1-nand",
  label: "NAND gate",
  description: "2-input NAND gate with switches and lamp.",
  inputs: ["sw-a", "sw-b"],
  outputs: ["lamp-out"],
  circuit: makeCircuit(
    "c1-nand",
    "NAND gate",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 80),
      gate2("g1", "nand", 140, 40),
      lamp("lamp-out", "Y", 300, 40),
    ],
    [
      net("n-a", ["sw-a.out", "g1.a"], "A"),
      net("n-b", ["sw-b.out", "g1.b"], "B"),
      net("n-y", ["g1.out", "lamp-out.in"], "Y"),
    ],
  ),
};

export const c1Nor: CircuitPreset = {
  id: "c1-nor",
  label: "NOR gate",
  description: "2-input NOR gate with switches and lamp.",
  inputs: ["sw-a", "sw-b"],
  outputs: ["lamp-out"],
  circuit: makeCircuit(
    "c1-nor",
    "NOR gate",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 80),
      gate2("g1", "nor", 140, 40),
      lamp("lamp-out", "Y", 300, 40),
    ],
    [
      net("n-a", ["sw-a.out", "g1.a"], "A"),
      net("n-b", ["sw-b.out", "g1.b"], "B"),
      net("n-y", ["g1.out", "lamp-out.in"], "Y"),
    ],
  ),
};

export const c1Xor: CircuitPreset = {
  id: "c1-xor",
  label: "XOR gate",
  description: "2-input XOR gate with switches and lamp.",
  inputs: ["sw-a", "sw-b"],
  outputs: ["lamp-out"],
  circuit: makeCircuit(
    "c1-xor",
    "XOR gate",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 80),
      gate2("g1", "xor", 140, 40),
      lamp("lamp-out", "Y", 300, 40),
    ],
    [
      net("n-a", ["sw-a.out", "g1.a"], "A"),
      net("n-b", ["sw-b.out", "g1.b"], "B"),
      net("n-y", ["g1.out", "lamp-out.in"], "Y"),
    ],
  ),
};

export const c1Xnor: CircuitPreset = {
  id: "c1-xnor",
  label: "XNOR gate",
  description: "2-input XNOR gate with switches and lamp.",
  inputs: ["sw-a", "sw-b"],
  outputs: ["lamp-out"],
  circuit: makeCircuit(
    "c1-xnor",
    "XNOR gate",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 80),
      gate2("g1", "xnor", 140, 40),
      lamp("lamp-out", "Y", 300, 40),
    ],
    [
      net("n-a", ["sw-a.out", "g1.a"], "A"),
      net("n-b", ["sw-b.out", "g1.b"], "B"),
      net("n-y", ["g1.out", "lamp-out.in"], "Y"),
    ],
  ),
};

export const c1GatePresets = [c1And, c1Or, c1Not, c1Nand, c1Nor, c1Xor, c1Xnor] as const;
