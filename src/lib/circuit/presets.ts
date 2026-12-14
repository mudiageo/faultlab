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

// C2: half adder (A,B -> Sum, Carry)
export const c2HalfAdder: CircuitPreset = {
  id: "c2-half-adder",
  label: "Half adder",
  description: "Adds A and B into Sum and Carry.",
  inputs: ["sw-a", "sw-b"],
  outputs: ["lamp-sum", "lamp-carry"],
  circuit: makeCircuit(
    "c2-half-adder",
    "Half adder",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 100),
      gate2("xor-sum", "xor", 160, 10),
      gate2("and-carry", "and", 160, 110),
      lamp("lamp-sum", "SUM", 340, 10),
      lamp("lamp-carry", "CARRY", 340, 110),
    ],
    [
      net("n-a", ["sw-a.out", "xor-sum.a", "and-carry.a"], "A"),
      net("n-b", ["sw-b.out", "xor-sum.b", "and-carry.b"], "B"),
      net("n-sum", ["xor-sum.out", "lamp-sum.in"], "SUM"),
      net("n-carry", ["and-carry.out", "lamp-carry.in"], "CARRY"),
    ],
  ),
};

// C2: full adder (A,B,Cin -> Sum, Cout)
export const c2FullAdder: CircuitPreset = {
  id: "c2-full-adder",
  label: "Full adder",
  description: "Adds A, B, and Cin into Sum and Cout.",
  inputs: ["sw-a", "sw-b", "sw-cin"],
  outputs: ["lamp-sum", "lamp-cout"],
  circuit: makeCircuit(
    "c2-full-adder",
    "Full adder",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 80),
      sw("sw-cin", "Cin", 0, 160),
      gate2("xor1", "xor", 160, 30),
      gate2("xor2", "xor", 320, 60),
      gate2("and1", "and", 320, 150),
      gate2("and2", "and", 320, 230),
      gate2("or-cout", "or", 480, 190),
      lamp("lamp-sum", "SUM", 500, 60),
      lamp("lamp-cout", "COUT", 640, 190),
    ],
    [
      net("n-a", ["sw-a.out", "xor1.a", "and2.a"], "A"),
      net("n-b", ["sw-b.out", "xor1.b", "and2.b"], "B"),
      net("n-axorb", ["xor1.out", "xor2.a", "and1.a"], "A_XOR_B"),
      net("n-cin", ["sw-cin.out", "xor2.b", "and1.b"], "CIN"),
      net("n-sum", ["xor2.out", "lamp-sum.in"], "SUM"),
      net("n-and1", ["and1.out", "or-cout.a"], "AND1"),
      net("n-and2", ["and2.out", "or-cout.b"], "AND2"),
      net("n-cout", ["or-cout.out", "lamp-cout.in"], "COUT"),
    ],
  ),
};

// C2: 2:1 mux (A,B,S -> Y)  Y = S ? B : A
export const c2Mux2to1: CircuitPreset = {
  id: "c2-mux-2to1",
  label: "2:1 mux",
  description: "Selects A when S=0, or B when S=1.",
  inputs: ["sw-a", "sw-b", "sw-s"],
  outputs: ["lamp-y"],
  circuit: makeCircuit(
    "c2-mux-2to1",
    "2:1 mux",
    [
      sw("sw-a", "A", 0, 0),
      sw("sw-b", "B", 0, 90),
      sw("sw-s", "S", 0, 180),
      gateNot("not-s", 140, 180),
      gate2("and-a", "and", 300, 20),
      gate2("and-b", "and", 300, 140),
      gate2("or-y", "or", 460, 80),
      lamp("lamp-y", "Y", 620, 80),
    ],
    [
      net("n-a", ["sw-a.out", "and-a.a"], "A"),
      net("n-b", ["sw-b.out", "and-b.b"], "B"),
      net("n-s", ["sw-s.out", "not-s.in", "and-b.a"], "S"),
      net("n-ns", ["not-s.out", "and-a.b"], "NOT_S"),
      net("n-and-a", ["and-a.out", "or-y.a"], "AND_A"),
      net("n-and-b", ["and-b.out", "or-y.b"], "AND_B"),
      net("n-y", ["or-y.out", "lamp-y.in"], "Y"),
    ],
  ),
};

// C2: 4:1 mux (D0,D1,D2,D3,S1,S0 -> Y)
export const c2Mux4to1: CircuitPreset = {
  id: "c2-mux-4to1",
  label: "4:1 mux",
  description: "Selects one of D0-D3 using S1/S0 (S1 is MSB).",
  inputs: ["sw-d0", "sw-d1", "sw-d2", "sw-d3", "sw-s1", "sw-s0"],
  outputs: ["lamp-y"],
  circuit: makeCircuit(
    "c2-mux-4to1",
    "4:1 mux",
    [
      sw("sw-d0", "D0", 0, 0),
      sw("sw-d1", "D1", 0, 70),
      sw("sw-d2", "D2", 0, 140),
      sw("sw-d3", "D3", 0, 210),
      sw("sw-s1", "S1", 0, 300),
      sw("sw-s0", "S0", 0, 370),
      gateNot("not-s1", 140, 300),
      gateNot("not-s0", 140, 370),
      {
        id: "and-d0-a",
        type: "and",
        pos: pos(320, 0),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "and-d0-b",
        type: "and",
        pos: pos(460, 0),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "and-d1-a",
        type: "and",
        pos: pos(320, 90),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "and-d1-b",
        type: "and",
        pos: pos(460, 90),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "and-d2-a",
        type: "and",
        pos: pos(320, 180),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "and-d2-b",
        type: "and",
        pos: pos(460, 180),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "and-d3-a",
        type: "and",
        pos: pos(320, 270),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "and-d3-b",
        type: "and",
        pos: pos(460, 270),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "or-01",
        type: "or",
        pos: pos(620, 60),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "or-23",
        type: "or",
        pos: pos(620, 220),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      {
        id: "or-y",
        type: "or",
        pos: pos(760, 140),
        pins: [
          { id: "a", dir: "in" },
          { id: "b", dir: "in" },
          { id: "out", dir: "out" },
        ],
      },
      lamp("lamp-y", "Y", 920, 140),
    ],
    [
      net("n-d0", ["sw-d0.out", "and-d0-b.b"], "D0"),
      net("n-d1", ["sw-d1.out", "and-d1-b.b"], "D1"),
      net("n-d2", ["sw-d2.out", "and-d2-b.b"], "D2"),
      net("n-d3", ["sw-d3.out", "and-d3-b.b"], "D3"),
      net("n-s1", ["sw-s1.out", "not-s1.in", "and-d2-a.a", "and-d3-a.a"], "S1"),
      net("n-s0", ["sw-s0.out", "not-s0.in", "and-d1-a.b", "and-d3-a.b"], "S0"),
      net("n-ns1", ["not-s1.out", "and-d0-a.a", "and-d1-a.a"], "NOT_S1"),
      net("n-ns0", ["not-s0.out", "and-d0-a.b", "and-d2-a.b"], "NOT_S0"),
      net("n-d0-sel", ["and-d0-a.out", "and-d0-b.a"], "D0_SEL"),
      net("n-d1-sel", ["and-d1-a.out", "and-d1-b.a"], "D1_SEL"),
      net("n-d2-sel", ["and-d2-a.out", "and-d2-b.a"], "D2_SEL"),
      net("n-d3-sel", ["and-d3-a.out", "and-d3-b.a"], "D3_SEL"),
      net("n-t0", ["and-d0-b.out", "or-01.a"], "T0"),
      net("n-t1", ["and-d1-b.out", "or-01.b"], "T1"),
      net("n-t2", ["and-d2-b.out", "or-23.a"], "T2"),
      net("n-t3", ["and-d3-b.out", "or-23.b"], "T3"),
      net("n-or01", ["or-01.out", "or-y.a"], "OR01"),
      net("n-or23", ["or-23.out", "or-y.b"], "OR23"),
      net("n-y", ["or-y.out", "lamp-y.in"], "Y"),
    ],
  ),
};
