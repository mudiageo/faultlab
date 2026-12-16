export type PinDir = "in" | "out" | "passive";

export type Pin = {
  id: string;
  dir: PinDir;
  /** Optional human label for UI (e.g. A, B, Q). */
  label?: string;
  /** Internal fault primitive: pin is permanently driven to this value. */
  stuck?: 0 | 1;
};

export type Component = {
  id: string;
  /** Gate/component kind, e.g. and, or, not, switch, lamp. */
  type: string;
  pins: Pin[];
  params?: Record<string, number | string | boolean>;
  pos: { x: number; y: number };
  label?: string;
};

export type Net = {
  id: string;
  pins: string[]; // componentId.pinId
  label?: string;
};

export type CircuitKind = "digital" | "analog";

export type Circuit = {
  id: string;
  version: 1;
  kind: CircuitKind;
  components: Component[];
  nets: Net[];
  label?: string;
};

export type FaultKind = "sa0" | "sa1" | "open" | "wrongGate" | "delay" | "floatGnd" | "loading";

export type Fault = {
  id: string;
  kind: FaultKind;
  target: string;
  params?: Record<string, number | string>;
  label?: string;
};

export type LogicValue = 0 | 1 | "X";

export type Observation = {
  t: number;
  inputs: Record<string, number>;
  node: string; // componentId.pinId
  value: LogicValue | number[];
};

export type CircuitPreset = {
  id: string;
  label: string;
  description: string;
  circuit: Circuit;
  /** Input component IDs in logical order (e.g. [A,B,Cin]). */
  inputs: string[];
  /** Output component IDs in logical order. */
  outputs: string[];
};
