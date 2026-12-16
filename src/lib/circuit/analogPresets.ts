import type { Circuit, CircuitPreset, Component, Net, Pin } from "./types";

const pos = (x: number, y: number) => ({ x, y });

function component(
  id: string,
  type: string,
  pins: Pin[],
  x: number,
  y: number,
  label?: string,
  params?: Component["params"],
): Component {
  return { id, type, label, pos: pos(x, y), pins, params };
}

function source(id: string, label: string, x: number, y: number, voltage = 1): Component {
  return component(
    id,
    "source",
    [
      { id: "p", dir: "out", label: "+" },
      { id: "n", dir: "passive", label: "−" },
    ],
    x,
    y,
    label,
    { voltage },
  );
}

function ground(id: string, x: number, y: number): Component {
  return component(id, "ground", [{ id: "g", dir: "passive", label: "GND" }], x, y, "Ground");
}

function passive(
  id: string,
  type: "resistor" | "load" | "capacitor",
  a: string,
  b: string,
  value: number,
  x: number,
  y: number,
  label: string,
): Component {
  const parameter: Component["params"] =
    type === "capacitor" ? { capacitance: value } : { resistance: value };
  return component(
    id,
    type,
    [
      { id: "a", dir: "passive", label: a },
      { id: "b", dir: "passive", label: b },
    ],
    x,
    y,
    label,
    parameter,
  );
}

function opamp(id: string, x: number, y: number): Component {
  return component(
    id,
    "opamp",
    [
      { id: "plus", dir: "in", label: "+" },
      { id: "minus", dir: "in", label: "−" },
      { id: "out", dir: "out", label: "OUT" },
    ],
    x,
    y,
    "Op-amp",
  );
}

function probe(id: string, label: string, x: number, y: number): Component {
  return component(id, "probe", [{ id: "in", dir: "passive", label }], x, y, label);
}

function net(id: string, pins: string[], label?: string): Net {
  return { id, pins, ...(label ? { label } : {}) };
}

function makeCircuit(
  id: string,
  label: string,
  components: Component[],
  nets: Net[],
): Circuit {
  return { id, version: 1, kind: "analog", components, nets, label };
}

export const c4Inverting: CircuitPreset = {
  id: "c4-inverting",
  label: "Inverting op-amp",
  description: "Rf=10k, Rin=1k gives a gain of -10 in the ideal region.",
  inputs: ["vin"],
  outputs: ["vout"],
  circuit: makeCircuit(
    "c4-inverting",
    "Inverting amplifier",
    [
      source("vin", "Vin", 0, 0),
      ground("ground", 0, 160),
      passive("rin", "resistor", "IN", "SUM", 1_000, 120, 20, "Rin 1k"),
      passive("rf", "resistor", "SUM", "OUT", 10_000, 240, 20, "Rf 10k"),
      opamp("amp", 340, 80),
      probe("vout", "Vout", 470, 80),
    ],
    [
      net("n-in", ["vin.p", "rin.a"], "Vin"),
      net("n-ground", ["vin.n", "ground.g", "amp.plus"], "GND"),
      net("n-sum", ["rin.b", "rf.a", "amp.minus"], "Summing node"),
      net("n-out", ["rf.b", "amp.out", "vout.in"], "Vout"),
    ],
  ),
};

export const c4NonInverting: CircuitPreset = {
  id: "c4-non-inverting",
  label: "Non-inverting op-amp",
  description: "Rf=10k, Rg=1k gives a gain of 11 in the ideal region.",
  inputs: ["vin"],
  outputs: ["vout"],
  circuit: makeCircuit(
    "c4-non-inverting",
    "Non-inverting amplifier",
    [
      source("vin", "Vin", 0, 0),
      ground("ground", 0, 160),
      passive("rg", "resistor", "GND", "FB", 1_000, 180, 110, "Rg 1k"),
      passive("rf", "resistor", "FB", "OUT", 10_000, 260, 60, "Rf 10k"),
      opamp("amp", 340, 40),
      probe("vout", "Vout", 470, 40),
    ],
    [
      net("n-in", ["vin.p", "amp.plus"], "Vin"),
      net("n-ground", ["vin.n", "ground.g", "rg.a"], "GND"),
      net("n-fb", ["rg.b", "rf.a", "amp.minus"], "Feedback"),
      net("n-out", ["rf.b", "amp.out", "vout.in"], "Vout"),
    ],
  ),
};

export const c4Follower: CircuitPreset = {
  id: "c4-follower",
  label: "Op-amp follower",
  description: "Unity-gain buffer: output follows the input.",
  inputs: ["vin"],
  outputs: ["vout"],
  circuit: makeCircuit(
    "c4-follower",
    "Voltage follower",
    [
      source("vin", "Vin", 0, 0),
      ground("ground", 0, 120),
      opamp("amp", 220, 40),
      probe("vout", "Vout", 380, 40),
    ],
    [
      net("n-in", ["vin.p", "amp.plus"], "Vin"),
      net("n-ground", ["vin.n", "ground.g"], "GND"),
      net("n-out", ["amp.out", "amp.minus", "vout.in"], "Vout"),
    ],
  ),
};

export const c4RcLowPass: CircuitPreset = {
  id: "c4-rc-low-pass",
  label: "RC low-pass",
  description: "R=1k, C=100nF gives a cutoff near 1592 Hz.",
  inputs: ["vin"],
  outputs: ["vout"],
  circuit: makeCircuit(
    "c4-rc-low-pass",
    "RC low-pass filter",
    [
      source("vin", "Vin", 0, 0),
      ground("ground", 0, 120),
      passive("r", "resistor", "IN", "OUT", 1_000, 160, 20, "R 1k"),
      passive("c", "capacitor", "OUT", "GND", 100e-9, 280, 100, "C 100nF"),
      probe("vout", "Vout", 400, 20),
    ],
    [
      net("n-in", ["vin.p", "r.a"], "Vin"),
      net("n-ground", ["vin.n", "ground.g", "c.b"], "GND"),
      net("n-out", ["r.b", "c.a", "vout.in"], "Vout"),
    ],
  ),
};

export const c4DividerLoad: CircuitPreset = {
  id: "c4-divider-load",
  label: "Divider with load",
  description: "A 10k source resistance into a 10k load halves the voltage.",
  inputs: ["vin"],
  outputs: ["vout"],
  circuit: makeCircuit(
    "c4-divider-load",
    "Divider with load",
    [
      source("vin", "Vin", 0, 0),
      ground("ground", 0, 120),
      passive("rs", "resistor", "IN", "OUT", 10_000, 160, 20, "Rs 10k"),
      passive("load", "load", "OUT", "GND", 10_000, 280, 100, "Load 10k"),
      probe("vout", "Vout", 400, 20),
    ],
    [
      net("n-top", ["vin.p", "rs.a"], "Vin"),
      net("n-ground", ["vin.n", "ground.g", "load.b"], "GND"),
      net("n-out", ["rs.b", "load.a", "vout.in"], "Vout"),
    ],
  ),
};

export const c4Presets = [
  c4Inverting,
  c4NonInverting,
  c4Follower,
  c4RcLowPass,
  c4DividerLoad,
] as const;
