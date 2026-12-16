import type { Circuit, Component } from "../../circuit/types";

/** Complex phasor used for AC analysis; `re` is the DC/in-phase part. */
export type Complex = { re: number; im: number };

export type AnalogInputs = Record<string, number | boolean>;

export type AnalogSolveOptions = {
  /** Analysis frequency in hertz. Zero is a DC operating point. */
  frequency?: number;
  /** Tiny leakage to the global reference so floating nets stay solvable. */
  gmin?: number;
  /** Stray leakage used only when a ground clamp has been lifted (F5). */
  floatLeakage?: number;
};

export type AnalogSolution = {
  nodes: string[];
  voltages: Map<string, Complex>;
  frequency: number;
};

export type AnalogWaveform = {
  times: number[];
  values: number[];
  frequency: number;
};

type Branch =
  | { kind: "voltage"; p: number; n: number; voltage: number }
  | { kind: "opamp"; plus: number; minus: number; out: number };

const ANALOG_RESISTORS = new Set(["resistor", "load"]);
const GLOBAL_REFERENCE = -1;

const c = (re = 0, im = 0): Complex => ({ re, im });
const add = (a: Complex, b: Complex): Complex => c(a.re + b.re, a.im + b.im);
const sub = (a: Complex, b: Complex): Complex => c(a.re - b.re, a.im - b.im);
const mul = (a: Complex, b: Complex): Complex =>
  c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const scale = (a: Complex, k: number): Complex => c(a.re * k, a.im * k);
const magnitude = (a: Complex): number => Math.hypot(a.re, a.im);
const div = (a: Complex, b: Complex): Complex => {
  const denominator = b.re * b.re + b.im * b.im;
  if (denominator === 0) throw new Error("Singular analog matrix");
  return c((a.re * b.re + a.im * b.im) / denominator, (a.im * b.re - a.re * b.im) / denominator);
};

function numberParam(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

function inputNumber(value: unknown, fallback = 0): number {
  if (typeof value === "boolean") return value ? 1 : 0;
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Solve a linear circuit phasor with modified nodal analysis.
 *
 * Pure TypeScript: no DOM, Svelte or rendering imports. The supported ideal
 * primitives are voltage sources, resistors, capacitors, ground clamps and
 * ideal op-amps with negative feedback. `floating` ground components skip
 * their clamp, which models an F5 fault; the gmin leakage then gives the
 * floating network a defined voltage relative to the global reference.
 */
export class AnalogSimulator {
  private readonly circuit: Circuit;
  private readonly componentById = new Map<string, Component>();
  private readonly netByPin = new Map<string, string>();
  private readonly nodeByRef = new Map<string, number>();
  private readonly nodeIds: string[] = [];
  private readonly nodeIndex = new Map<string, number>();

  constructor(circuit: Circuit) {
    if (circuit.kind !== "analog") {
      throw new Error(`AnalogSimulator requires an analog circuit: ${circuit.id}`);
    }
    this.circuit = circuit;

    for (const component of circuit.components) {
      if (this.componentById.has(component.id)) {
        throw new Error(`Duplicate component id: ${component.id}`);
      }
      this.componentById.set(component.id, component);
    }

    for (const net of circuit.nets) {
      if (this.nodeIndex.has(net.id)) throw new Error(`Duplicate net id: ${net.id}`);
      this.addNode(net.id);
      for (const ref of net.pins) {
        if (this.netByPin.has(ref)) throw new Error(`Pin ${ref} belongs to more than one net`);
        this.netByPin.set(ref, net.id);
      }
    }

    for (const component of circuit.components) {
      for (const pin of component.pins) {
        const ref = `${component.id}.${pin.id}`;
        if (this.nodeByRef.has(ref)) throw new Error(`Duplicate pin ref: ${ref}`);
        const node = this.netByPin.get(ref) ?? `pin:${ref}`;
        if (!this.nodeIndex.has(node)) this.addNode(node);
        this.nodeByRef.set(ref, this.nodeIndex.get(node)!);
      }
    }
  }

  private addNode(id: string): void {
    this.nodeIndex.set(id, this.nodeIds.length);
    this.nodeIds.push(id);
  }

  private nodeForRef(componentId: string, pinId: string): number {
    const ref = `${componentId}.${pinId}`;
    const node = this.nodeByRef.get(ref);
    if (node === undefined) throw new Error(`Unknown pin: ${ref}`);
    return node;
  }

  private pinForComponent(component: Component, preferred: string[]): string {
    const byId = preferred
      .map((id) => component.pins.find((pin) => pin.id === id))
      .find((pin) => pin !== undefined);
    const pin =
      byId ??
      component.pins.find((p) => p.dir === "out") ??
      component.pins.find((p) => p.dir === "passive") ??
      component.pins[0];
    if (!pin) throw new Error(`Component ${component.id} has no pins`);
    return pin.id;
  }

  /** Resolve a net id, pin ref or single-pin component id to a node index. */
  resolveNode(node: string): number {
    const refNode = this.nodeByRef.get(node);
    if (refNode !== undefined) return refNode;
    const netNode = this.nodeIndex.get(node);
    if (netNode !== undefined) return netNode;
    const component = this.componentById.get(node);
    if (!component) throw new Error(`Unknown analog node: ${node}`);
    return this.nodeForRef(component.id, this.pinForComponent(component, ["p", "out", "in", "a", "g"]));
  }

  /** Solve once and return every node phasor. */
  solve(inputs: AnalogInputs = {}, options: AnalogSolveOptions = {}): AnalogSolution {
    const frequency = Math.max(0, inputNumber(options.frequency));
    const hasFloatingGround = this.circuit.components.some(
      (component) => component.type === "ground" && component.params?.floating === true,
    );
    const gmin = hasFloatingGround
      ? numberParam(options.floatLeakage, 1e-4)
      : numberParam(options.gmin, 1e-9);
    const omega = 2 * Math.PI * frequency;
    const branches: Branch[] = [];

    for (const component of this.circuit.components) {
      if (component.type === "source" || component.type === "vsource") {
        branches.push({
          kind: "voltage",
          p: this.nodeForRef(component.id, this.pinForComponent(component, ["p", "out"])),
          n: this.nodeForRef(component.id, this.pinForComponent(component, ["n", "gnd", "minus"])),
          voltage: inputNumber(
            inputs[component.id] ?? component.params?.voltage ?? component.params?.amplitude,
          ),
        });
      } else if (component.type === "ground" && component.params?.floating !== true) {
        branches.push({
          kind: "voltage",
          p: this.nodeForRef(component.id, this.pinForComponent(component, ["g", "gnd"])),
          n: GLOBAL_REFERENCE,
          voltage: 0,
        });
      } else if (component.type === "opamp" || component.type === "opAmp") {
        branches.push({
          kind: "opamp",
          plus: this.nodeForRef(component.id, this.pinForComponent(component, ["plus", "+"])),
          minus: this.nodeForRef(component.id, this.pinForComponent(component, ["minus", "-"])),
          out: this.nodeForRef(component.id, this.pinForComponent(component, ["out", "o"])),
        });
      }
    }

    const nodeCount = this.nodeIds.length;
    const size = nodeCount + branches.length;
    const matrix = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => c()),
    );
    const rhs = Array.from({ length: size }, () => c());

    const stamp = (row: number, col: number, value: Complex): void => {
      if (row >= 0 && col >= 0) matrix[row][col] = add(matrix[row][col], value);
    };
    const connect = (a: number, b: number, admittance: Complex): void => {
      stamp(a, a, admittance);
      stamp(b, b, admittance);
      stamp(a, b, scale(admittance, -1));
      stamp(b, a, scale(admittance, -1));
    };

    for (let node = 0; node < nodeCount; node += 1) {
      connect(node, GLOBAL_REFERENCE, c(gmin));
    }

    for (const component of this.circuit.components) {
      if (ANALOG_RESISTORS.has(component.type)) {
        const a = this.nodeForRef(component.id, this.pinForComponent(component, ["a", "p"]));
        const b = this.nodeForRef(component.id, this.pinForComponent(component, ["b", "n"]));
        const resistance = numberParam(
          component.params?.resistance ?? component.params?.value,
          1000,
        );
        connect(a, b, c(1 / resistance));
      } else if (component.type === "capacitor" || component.type === "cap") {
        const a = this.nodeForRef(component.id, this.pinForComponent(component, ["a", "p"]));
        const b = this.nodeForRef(component.id, this.pinForComponent(component, ["b", "n"]));
        const capacitance = numberParam(
          component.params?.capacitance ?? component.params?.value,
          1e-6,
        );
        connect(a, b, c(0, omega * capacitance));
      }
    }

    branches.forEach((branch, index) => {
      const unknown = nodeCount + index;
      if (branch.kind === "voltage") {
        stamp(branch.p, unknown, c(1));
        stamp(branch.n, unknown, c(-1));
        stamp(unknown, branch.p, c(1));
        stamp(unknown, branch.n, c(-1));
        rhs[unknown] = c(branch.voltage);
      } else {
        stamp(branch.out, unknown, c(1));
        stamp(unknown, branch.plus, c(1));
        stamp(unknown, branch.minus, c(-1));
      }
    });

    const solved = solveComplex(matrix, rhs);
    const voltages = new Map<string, Complex>(
      this.nodeIds.map((id, index) => [id, solved[index]]),
    );
    return { nodes: [...this.nodeIds], voltages, frequency };
  }

  /** Phasor at a node for one input set. */
  phasor(node: string, inputs: AnalogInputs = {}, options: AnalogSolveOptions = {}): Complex {
    const solution = this.solve(inputs, options);
    return solution.voltages.get(this.nodeIds[this.resolveNode(node)]) ?? c();
  }

  /** Real voltage at a node (DC value, or in-phase AC component). */
  voltage(node: string, inputs: AnalogInputs = {}, options: AnalogSolveOptions = {}): number {
    return this.phasor(node, inputs, options).re;
  }

  /** RMS-equivalent magnitude of a node's AC phasor. */
  magnitude(node: string, inputs: AnalogInputs = {}, options: AnalogSolveOptions = {}): number {
    return magnitude(this.phasor(node, inputs, options));
  }

  /** Sample the sinusoidal steady-state voltage at `time` seconds. */
  sample(
    node: string,
    time: number,
    inputs: AnalogInputs = {},
    options: AnalogSolveOptions = {},
  ): number {
    const frequency = Math.max(0, inputNumber(options.frequency));
    const phasor = this.phasor(node, inputs, options);
    const angle = 2 * Math.PI * frequency * time;
    return phasor.re * Math.cos(angle) - phasor.im * Math.sin(angle);
  }

  /** Time-domain samples for the oscilloscope (T13). */
  waveform(
    node: string,
    inputs: AnalogInputs,
    options: AnalogSolveOptions & { duration?: number; step?: number },
  ): AnalogWaveform {
    const frequency = Math.max(0, inputNumber(options.frequency));
    const step = numberParam(options.step, 0.0001);
    const duration = Math.max(step, inputNumber(options.duration, 0.01));
    const times: number[] = [];
    const values: number[] = [];
    const phasor = this.phasor(node, inputs, options);
    for (let time = 0; time <= duration + step / 2; time += step) {
      const angle = 2 * Math.PI * frequency * time;
      times.push(time);
      values.push(phasor.re * Math.cos(angle) - phasor.im * Math.sin(angle));
    }
    return { times, values, frequency };
  }
}

/** Solve A x = b with partial pivoting over complex numbers. */
function solveComplex(matrix: Complex[][], rhs: Complex[]): Complex[] {
  const size = rhs.length;
  const a = matrix.map((row) => row.map((entry) => ({ ...entry })));
  const b = rhs.map((entry) => ({ ...entry }));

  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (magnitude(a[row][column]) > magnitude(a[pivot][column])) pivot = row;
    }
    if (magnitude(a[pivot][column]) < 1e-18) {
      throw new Error("Singular analog matrix: check the netlist and ground reference");
    }
    if (pivot !== column) {
      [a[column], a[pivot]] = [a[pivot], a[column]];
      [b[column], b[pivot]] = [b[pivot], b[column]];
    }

    const diagonal = a[column][column];
    for (let col = column; col < size; col += 1) {
      a[column][col] = div(a[column][col], diagonal);
    }
    b[column] = div(b[column], diagonal);

    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const factor = a[row][column];
      if (magnitude(factor) === 0) continue;
      for (let col = column; col < size; col += 1) {
        a[row][col] = sub(a[row][col], mul(factor, a[column][col]));
      }
      b[row] = sub(b[row], mul(factor, b[column]));
    }
  }

  return b;
}

/** Convenience read for callers that do not need to reuse a solver. */
export function readAnalog(
  circuit: Circuit,
  node: string,
  inputs: AnalogInputs = {},
  options: AnalogSolveOptions = {},
): number {
  return new AnalogSimulator(circuit).voltage(node, inputs, options);
}
