import type { Circuit, CircuitPreset, Component, Net, Pin } from "./types";
import {
  c4DividerLoad,
  c4Follower,
  c4Inverting,
  c4NonInverting,
  c4Presets,
  c4RcLowPass,
} from "./analogPresets";

export {
  c4DividerLoad,
  c4Follower,
  c4Inverting,
  c4NonInverting,
  c4Presets,
  c4RcLowPass,
};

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

function sequential(
  id: string,
  type: "srLatch" | "dff" | "jkff" | "counter2",
  pins: Pin[],
  x: number,
  y: number,
  params?: Component["params"],
): Component {
  return { id, type, pos: pos(x, y), pins, params };
}

function clock(id: string, label: string, x: number, y: number, period = 10): Component {
  return {
    id,
    type: "clock",
    label,
    pos: pos(x, y),
    pins: [{ id: "out", dir: "out", label: "CLK" }],
    params: { period },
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

// C2: 2-to-4 decoder (A1,A0 -> Y0..Y3), active-high outputs
export const c2Decoder2to4: CircuitPreset = {
  id: "c2-decoder-2to4",
  label: "2-to-4 decoder",
  description: "Decodes A1/A0 into one active-high output Y0-Y3.",
  inputs: ["sw-a1", "sw-a0"],
  outputs: ["lamp-y0", "lamp-y1", "lamp-y2", "lamp-y3"],
  circuit: makeCircuit(
    "c2-decoder-2to4",
    "2-to-4 decoder",
    [
      sw("sw-a1", "A1", 0, 0),
      sw("sw-a0", "A0", 0, 80),
      gateNot("not-a1", 140, 0),
      gateNot("not-a0", 140, 80),
      gate2("and-y0", "and", 320, 0),
      gate2("and-y1", "and", 320, 90),
      gate2("and-y2", "and", 320, 180),
      gate2("and-y3", "and", 320, 270),
      lamp("lamp-y0", "Y0", 500, 0),
      lamp("lamp-y1", "Y1", 500, 90),
      lamp("lamp-y2", "Y2", 500, 180),
      lamp("lamp-y3", "Y3", 500, 270),
    ],
    [
      net("n-a1", ["sw-a1.out", "not-a1.in", "and-y2.a", "and-y3.a"], "A1"),
      net("n-a0", ["sw-a0.out", "not-a0.in", "and-y1.b", "and-y3.b"], "A0"),
      net("n-na1", ["not-a1.out", "and-y0.a", "and-y1.a"], "NOT_A1"),
      net("n-na0", ["not-a0.out", "and-y0.b", "and-y2.b"], "NOT_A0"),
      net("n-y0", ["and-y0.out", "lamp-y0.in"], "Y0"),
      net("n-y1", ["and-y1.out", "lamp-y1.in"], "Y1"),
      net("n-y2", ["and-y2.out", "lamp-y2.in"], "Y2"),
      net("n-y3", ["and-y3.out", "lamp-y3.in"], "Y3"),
    ],
  ),
};

// C2: 4-bit ripple adder (A3..A0 + B3..B0 + Cin -> S3..S0, Cout)
export const c2RippleAdder4: CircuitPreset = {
  id: "c2-ripple-adder-4",
  label: "4-bit ripple adder",
  description: "Adds two 4-bit numbers with carry-in; outputs 4-bit sum and carry-out.",
  inputs: ["sw-a0", "sw-a1", "sw-a2", "sw-a3", "sw-b0", "sw-b1", "sw-b2", "sw-b3", "sw-cin"],
  outputs: ["lamp-s0", "lamp-s1", "lamp-s2", "lamp-s3", "lamp-cout"],
  circuit: makeCircuit(
    "c2-ripple-adder-4",
    "4-bit ripple adder",
    [
      sw("sw-a0", "A0", 0, 0), sw("sw-b0", "B0", 0, 60),
      sw("sw-a1", "A1", 0, 160), sw("sw-b1", "B1", 0, 220),
      sw("sw-a2", "A2", 0, 320), sw("sw-b2", "B2", 0, 380),
      sw("sw-a3", "A3", 0, 480), sw("sw-b3", "B3", 0, 540),
      sw("sw-cin", "Cin", 0, -60),
      // bit 0
      gate2("fa0-xor1", "xor", 160, 20), gate2("fa0-xor2", "xor", 320, 20),
      gate2("fa0-and1", "and", 320, 90), gate2("fa0-and2", "and", 320, 150), gate2("fa0-or", "or", 480, 120),
      lamp("lamp-s0", "S0", 500, 20),
      // bit 1
      gate2("fa1-xor1", "xor", 160, 180), gate2("fa1-xor2", "xor", 320, 180),
      gate2("fa1-and1", "and", 320, 250), gate2("fa1-and2", "and", 320, 310), gate2("fa1-or", "or", 480, 280),
      lamp("lamp-s1", "S1", 500, 180),
      // bit 2
      gate2("fa2-xor1", "xor", 160, 340), gate2("fa2-xor2", "xor", 320, 340),
      gate2("fa2-and1", "and", 320, 410), gate2("fa2-and2", "and", 320, 470), gate2("fa2-or", "or", 480, 440),
      lamp("lamp-s2", "S2", 500, 340),
      // bit 3
      gate2("fa3-xor1", "xor", 160, 500), gate2("fa3-xor2", "xor", 320, 500),
      gate2("fa3-and1", "and", 320, 570), gate2("fa3-and2", "and", 320, 630), gate2("fa3-or", "or", 480, 600),
      lamp("lamp-s3", "S3", 500, 500),
      lamp("lamp-cout", "COUT", 640, 600),
    ],
    [
      // bit 0
      net("n-a0", ["sw-a0.out", "fa0-xor1.a", "fa0-and2.a"], "A0"),
      net("n-b0", ["sw-b0.out", "fa0-xor1.b", "fa0-and2.b"], "B0"),
      net("n-fa0-axorb", ["fa0-xor1.out", "fa0-xor2.a", "fa0-and1.a"], "FA0_AXORB"),
      net("n-cin", ["sw-cin.out", "fa0-xor2.b", "fa0-and1.b"], "CIN"),
      net("n-s0", ["fa0-xor2.out", "lamp-s0.in"], "S0"),
      net("n-fa0-and1", ["fa0-and1.out", "fa0-or.a"], "FA0_AND1"),
      net("n-fa0-and2", ["fa0-and2.out", "fa0-or.b"], "FA0_AND2"),
      net("n-c1", ["fa0-or.out", "fa1-xor2.b", "fa1-and1.b"], "C1"),
      // bit 1
      net("n-a1", ["sw-a1.out", "fa1-xor1.a", "fa1-and2.a"], "A1"),
      net("n-b1", ["sw-b1.out", "fa1-xor1.b", "fa1-and2.b"], "B1"),
      net("n-fa1-axorb", ["fa1-xor1.out", "fa1-xor2.a", "fa1-and1.a"], "FA1_AXORB"),
      net("n-s1", ["fa1-xor2.out", "lamp-s1.in"], "S1"),
      net("n-fa1-and1", ["fa1-and1.out", "fa1-or.a"], "FA1_AND1"),
      net("n-fa1-and2", ["fa1-and2.out", "fa1-or.b"], "FA1_AND2"),
      net("n-c2", ["fa1-or.out", "fa2-xor2.b", "fa2-and1.b"], "C2"),
      // bit 2
      net("n-a2", ["sw-a2.out", "fa2-xor1.a", "fa2-and2.a"], "A2"),
      net("n-b2", ["sw-b2.out", "fa2-xor1.b", "fa2-and2.b"], "B2"),
      net("n-fa2-axorb", ["fa2-xor1.out", "fa2-xor2.a", "fa2-and1.a"], "FA2_AXORB"),
      net("n-s2", ["fa2-xor2.out", "lamp-s2.in"], "S2"),
      net("n-fa2-and1", ["fa2-and1.out", "fa2-or.a"], "FA2_AND1"),
      net("n-fa2-and2", ["fa2-and2.out", "fa2-or.b"], "FA2_AND2"),
      net("n-c3", ["fa2-or.out", "fa3-xor2.b", "fa3-and1.b"], "C3"),
      // bit 3
      net("n-a3", ["sw-a3.out", "fa3-xor1.a", "fa3-and2.a"], "A3"),
      net("n-b3", ["sw-b3.out", "fa3-xor1.b", "fa3-and2.b"], "B3"),
      net("n-fa3-axorb", ["fa3-xor1.out", "fa3-xor2.a", "fa3-and1.a"], "FA3_AXORB"),
      net("n-s3", ["fa3-xor2.out", "lamp-s3.in"], "S3"),
      net("n-fa3-and1", ["fa3-and1.out", "fa3-or.a"], "FA3_AND1"),
      net("n-fa3-and2", ["fa3-and2.out", "fa3-or.b"], "FA3_AND2"),
      net("n-cout", ["fa3-or.out", "lamp-cout.in"], "COUT"),
    ],
  ),
};

export const c2Presets = [c2HalfAdder, c2FullAdder, c2Mux2to1, c2Mux4to1, c2Decoder2to4, c2RippleAdder4] as const;

// C3: sequential circuits. Clock sources run at ten time units per period.
export const c3SrLatch: CircuitPreset = {
  id: "c3-sr-latch",
  label: "SR latch",
  description: "Active-high SR latch: set, reset and hold; S=R=1 is invalid.",
  inputs: ["sw-s", "sw-r"],
  outputs: ["lamp-q", "lamp-qbar"],
  circuit: makeCircuit(
    "c3-sr-latch",
    "SR latch",
    [
      sw("sw-s", "S", 0, 0),
      sw("sw-r", "R", 0, 80),
      sequential(
        "sr",
        "srLatch",
        [
          { id: "s", dir: "in", label: "S" },
          { id: "r", dir: "in", label: "R" },
          { id: "q", dir: "out", label: "Q" },
          { id: "qn", dir: "out", label: "QBAR" },
        ],
        160,
        40,
        { initial: 0 },
      ),
      lamp("lamp-q", "Q", 320, 20),
      lamp("lamp-qbar", "QBAR", 320, 80),
    ],
    [
      net("n-s", ["sw-s.out", "sr.s"], "S"),
      net("n-r", ["sw-r.out", "sr.r"], "R"),
      net("n-q", ["sr.q", "lamp-q.in"], "Q"),
      net("n-qbar", ["sr.qn", "lamp-qbar.in"], "QBAR"),
    ],
  ),
};

export const c3Dff: CircuitPreset = {
  id: "c3-dff",
  label: "D flip-flop",
  description: "D is captured only on the rising clock edge; QBAR is the inverse of Q.",
  inputs: ["sw-d"],
  outputs: ["lamp-q", "lamp-qbar"],
  circuit: makeCircuit(
    "c3-dff",
    "D flip-flop",
    [
      sw("sw-d", "D", 0, 0),
      clock("clk", "CLK", 0, 90),
      sequential(
        "dff",
        "dff",
        [
          { id: "d", dir: "in", label: "D" },
          { id: "clk", dir: "in", label: "CLK" },
          { id: "q", dir: "out", label: "Q" },
          { id: "qn", dir: "out", label: "QBAR" },
        ],
        170,
        40,
        { initial: 0 },
      ),
      lamp("lamp-q", "Q", 340, 20),
      lamp("lamp-qbar", "QBAR", 340, 80),
    ],
    [
      net("n-d", ["sw-d.out", "dff.d"], "D"),
      net("n-clk", ["clk.out", "dff.clk"], "CLK"),
      net("n-q", ["dff.q", "lamp-q.in"], "Q"),
      net("n-qbar", ["dff.qn", "lamp-qbar.in"], "QBAR"),
    ],
  ),
};

export const c3Jkff: CircuitPreset = {
  id: "c3-jkff",
  label: "JK flip-flop",
  description: "JK holds, sets, resets or toggles on the rising clock edge.",
  inputs: ["sw-j", "sw-k"],
  outputs: ["lamp-q", "lamp-qbar"],
  circuit: makeCircuit(
    "c3-jkff",
    "JK flip-flop",
    [
      sw("sw-j", "J", 0, 0),
      sw("sw-k", "K", 0, 70),
      clock("clk", "CLK", 0, 140),
      sequential(
        "jk",
        "jkff",
        [
          { id: "j", dir: "in", label: "J" },
          { id: "k", dir: "in", label: "K" },
          { id: "clk", dir: "in", label: "CLK" },
          { id: "q", dir: "out", label: "Q" },
          { id: "qn", dir: "out", label: "QBAR" },
        ],
        170,
        50,
        { initial: 0 },
      ),
      lamp("lamp-q", "Q", 350, 30),
      lamp("lamp-qbar", "QBAR", 350, 90),
    ],
    [
      net("n-j", ["sw-j.out", "jk.j"], "J"),
      net("n-k", ["sw-k.out", "jk.k"], "K"),
      net("n-clk", ["clk.out", "jk.clk"], "CLK"),
      net("n-q", ["jk.q", "lamp-q.in"], "Q"),
      net("n-qbar", ["jk.qn", "lamp-qbar.in"], "QBAR"),
    ],
  ),
};

export const c3Counter2: CircuitPreset = {
  id: "c3-counter-2",
  label: "2-bit counter",
  description: "Counts 00, 01, 10, 11, 00 on successive rising clock edges.",
  inputs: [],
  outputs: ["lamp-q1", "lamp-q0"],
  circuit: makeCircuit(
    "c3-counter-2",
    "2-bit counter",
    [
      clock("clk", "CLK", 0, 40),
      sequential(
        "counter",
        "counter2",
        [
          { id: "clk", dir: "in", label: "CLK" },
          { id: "q1", dir: "out", label: "Q1" },
          { id: "q0", dir: "out", label: "Q0" },
        ],
        170,
        40,
        { initialCount: 0 },
      ),
      lamp("lamp-q1", "Q1", 340, 10),
      lamp("lamp-q0", "Q0", 340, 70),
    ],
    [
      net("n-clk", ["clk.out", "counter.clk"], "CLK"),
      net("n-q1", ["counter.q1", "lamp-q1.in"], "Q1"),
      net("n-q0", ["counter.q0", "lamp-q0.in"], "Q0"),
    ],
  ),
};

export const c3Presets = [c3SrLatch, c3Dff, c3Jkff, c3Counter2] as const;
/** Digital-only registry used by the digital simulator and scoring tests. */
export const allPresets = [...c1GatePresets, ...c2Presets, ...c3Presets] as const;
/** Every shipped preset, including analog C4. */
export const allCircuitPresets = [...allPresets, ...c4Presets] as const;
