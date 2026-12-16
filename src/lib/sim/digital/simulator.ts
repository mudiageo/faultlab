import type { Circuit, Component, LogicValue, Pin } from "../../circuit/types";
import {
  evaluateComponent,
  isClock,
  isDriver,
  isSequential,
  toLogicValue,
  X,
} from "./logic";

export type InputValues = Record<string, number | boolean | LogicValue>;

export type SimOptions = {
  /** Delay used by gates without `params.delay`. Default 0. */
  defaultDelay?: number;
  /** Safety limit for zero-delay feedback loops. */
  maxEvents?: number;
  /** Safety limit for timed oscillators. */
  maxTime?: number;
};

export type DigitalChange = { t: number; inputs: InputValues };
export type DigitalSampleRequest = { t: number; node: string };
export type DigitalSample = { t: number; node: string; value: LogicValue };

type PinRef = { component: Component; pin: Pin; ref: string; net?: string };
type Reader = { component: Component; ref: string };
type Event = { time: number; seq: number; pinRef: string; value: LogicValue };
type SequentialState = { q: LogicValue; lastClock: LogicValue; count: number };
type ClockState = { value: LogicValue; next: number; halfPeriod: number; outputRef: string };

/**
 * Event-driven three-valued digital simulator.
 *
 * Pure TypeScript: no DOM, Svelte or rendering imports. `t` is an abstract
 * time unit (nanoseconds by convention); gate delay comes from
 * `component.params.delay`, falling back to `options.defaultDelay`.
 */
export class DigitalSimulator {
  private readonly circuit: Circuit;
  private readonly options: Required<SimOptions>;
  private readonly componentById = new Map<string, Component>();
  private readonly pinByRef = new Map<string, PinRef>();
  private readonly netById = new Map<string, string>();
  private readonly netPins = new Map<string, string[]>();
  private readonly netDrivers = new Map<string, string[]>();
  private readonly netReaders = new Map<string, Reader[]>();
  private readonly driverValues = new Map<string, LogicValue>();
  private readonly netValues = new Map<string, LogicValue>();
  private readonly forcedValues = new Map<string, LogicValue>();
  private readonly sequentialState = new Map<string, SequentialState>();
  private readonly clockState = new Map<string, ClockState>();
  private readonly affectedNets = new Set<string>();
  private queue: Event[] = [];
  private seq = 0;
  private now = 0;

  constructor(circuit: Circuit, options: SimOptions = {}) {
    this.circuit = circuit;
    this.options = {
      defaultDelay: options.defaultDelay ?? 0,
      maxEvents: options.maxEvents ?? 100_000,
      maxTime: options.maxTime ?? 1_000_000,
    };

    for (const component of circuit.components) {
      if (this.componentById.has(component.id)) {
        throw new Error(`Duplicate component id: ${component.id}`);
      }
      this.componentById.set(component.id, component);
      for (const pin of component.pins) {
        const ref = `${component.id}.${pin.id}`;
        if (this.pinByRef.has(ref)) throw new Error(`Duplicate pin ref: ${ref}`);
        this.pinByRef.set(ref, { component, pin, ref });
      }
    }

    for (const net of circuit.nets) {
      if (this.netById.has(net.id)) throw new Error(`Duplicate net id: ${net.id}`);
      this.netById.set(net.id, net.id);
      this.netPins.set(net.id, []);
      this.netDrivers.set(net.id, []);
      this.netReaders.set(net.id, []);
      for (const ref of net.pins) {
        const entry = this.pinByRef.get(ref);
        if (!entry) throw new Error(`Net ${net.id} references unknown pin ${ref}`);
        if (entry.net) {
          throw new Error(`Pin ${ref} belongs to more than one net`);
        }
        entry.net = net.id;
        this.netPins.get(net.id)!.push(ref);
        if (entry.pin.dir === "out") this.netDrivers.get(net.id)!.push(ref);
        if (entry.pin.dir === "in") {
          this.netReaders.get(net.id)!.push({ component: entry.component, ref });
        }
        this.driverValues.set(ref, entry.pin.stuck ?? X);
      }
      this.netValues.set(net.id, this.resolveNet(net.id));
    }

    for (const component of circuit.components) {
      if (isSequential(component)) {
        const rawInitial = component.params?.initial;
        const rawCount = component.params?.initialCount;
        const count = typeof rawCount === "number" && Number.isFinite(rawCount)
          ? ((Math.floor(rawCount) % 4) + 4) % 4
          : 0;
        this.sequentialState.set(component.id, {
          q: rawInitial === undefined ? 0 : toLogicValue(rawInitial as number | LogicValue | boolean),
          lastClock: 0,
          count,
        });
      }
      if (isClock(component)) {
        const outputPin = component.pins.find((pin) => pin.dir === "out");
        if (!outputPin) throw new Error(`Clock ${component.id} has no output pin`);
        const rawPeriod = component.params?.period;
        const period = typeof rawPeriod === "number" && Number.isFinite(rawPeriod) ? rawPeriod : 20;
        const halfPeriod = Math.max(1, period / 2);
        this.clockState.set(component.id, {
          value: 0,
          next: halfPeriod,
          halfPeriod,
          outputRef: `${component.id}.${outputPin.id}`,
        });
      }
    }

    // Constants (used internally by fault injection) and gates with no input
    // changes still need one evaluation so their output is known at t=0.
    for (const component of circuit.components) {
      if (isDriver(component) && component.pins.some((p) => p.dir === "out")) {
        this.scheduleOutput(component, 0);
      }
    }
  }

  /** Current simulator time. */
  get time(): number {
    return this.now;
  }

  /** Schedule switch/output-pin changes. Times must be non-decreasing. */
  setInputs(inputs: InputValues, time = 0): this {
    if (time < this.now) {
      throw new Error(`Cannot set inputs in the past (${time} < ${this.now})`);
    }
    for (const [key, value] of Object.entries(inputs)) {
      const pinRef = this.resolveInputPin(key);
      if (this.pinByRef.get(pinRef)?.pin.dir !== "out") {
        throw new Error(`Input ${key} is not an output pin`);
      }
      this.enqueue({ time, pinRef, value: toLogicValue(value) });
    }
    return this;
  }

  /**
   * Override a net value, e.g. a stuck-at fault. Pass `null` to release.
   * Forcing is applied at the current time and affects all readers.
   */
  force(node: string, value: LogicValue | number | null): this {
    const target = this.resolveNode(node);
    if (!target.net) {
      throw new Error(`Cannot force unconnected node: ${node}`);
    }
    if (value === null) this.forcedValues.delete(target.net);
    else this.forcedValues.set(target.net, toLogicValue(value));

    const next = this.resolveNet(target.net);
    const prev = this.netValues.get(target.net);
    if (prev !== next) {
      this.netValues.set(target.net, next);
      this.affectedNets.add(target.net);
      this.flushAffectedNets();
    }
    return this;
  }

  /** Process all events up to (and including) `time`. */
  advanceTo(time: number): this {
    if (time < this.now) {
      throw new Error(`Cannot rewind simulator (${time} < ${this.now})`);
    }
    if (Number.isFinite(time)) this.scheduleClockEvents(time);
    let processed = 0;
    while (this.queue.length > 0 && this.queue[0].time <= time) {
      const nextTime = this.queue[0].time;
      if (nextTime > this.options.maxTime) {
        throw new Error(`Simulator exceeded maxTime (${this.options.maxTime})`);
      }
      this.now = nextTime;
      while (this.queue.length > 0 && this.queue[0].time === this.now) {
        processed += 1;
        if (processed > this.options.maxEvents) {
          throw new Error(`Simulator exceeded maxEvents (${this.options.maxEvents})`);
        }
        const event = this.queue.shift()!;
        this.driverValues.set(event.pinRef, event.value);
        const net = this.pinByRef.get(event.pinRef)?.net;
        if (net) this.affectedNets.add(net);
      }
      this.flushAffectedNets();
    }
    if (Number.isFinite(time)) this.now = time;
    return this;
  }

  /** Settle combinational logic until no events remain. */
  settle(): this {
    return this.advanceTo(Infinity);
  }

  /** Advance to `time`, then read a pin (`id.pin`), component or net. */
  observe(node: string, time: number): LogicValue {
    this.advanceTo(time);
    return this.read(node);
  }

  /** Read the current value of a pin, component (lamp/input) or net. */
  read(node: string): LogicValue {
    const target = this.resolveNode(node);
    if (target.net) return this.netValues.get(target.net) ?? X;
    if (target.pinRef && this.driverValues.has(target.pinRef)) {
      return this.driverValues.get(target.pinRef)!;
    }
    return X;
  }

  /** Copy of circuit metadata, useful for debugging and AI context. */
  get definition(): Circuit {
    return this.circuit;
  }

  private resolveInputPin(key: string): string {
    const pin = this.pinByRef.get(key);
    if (pin) return key;
    const component = this.componentById.get(key);
    if (!component) throw new Error(`Unknown simulator input: ${key}`);
    const outPins = component.pins.filter((p) => p.dir === "out");
    if (outPins.length !== 1) {
      throw new Error(`Input ${key} must have exactly one output pin`);
    }
    return `${key}.${outPins[0].id}`;
  }

  private resolveNode(node: string): { net?: string; pinRef?: string } {
    const pin = this.pinByRef.get(node);
    if (pin) return { net: pin.net, pinRef: node };
    if (this.netById.has(node)) return { net: node };
    const component = this.componentById.get(node);
    if (component) {
      const pins = component.pins;
      const readPin = pins.find((p) => p.dir === "in") ?? pins.find((p) => p.dir === "out");
      if (readPin) return this.resolveNode(`${component.id}.${readPin.id}`);
    }
    throw new Error(`Unknown simulator node: ${node}`);
  }

  private resolveNet(net: string): LogicValue {
    const forced = this.forcedValues.get(net);
    if (forced !== undefined) return forced;
    const stuck = (this.netPins.get(net) ?? [])
      .map((ref) => this.pinByRef.get(ref)?.pin.stuck)
      .filter((value): value is 0 | 1 => value !== undefined);
    if (stuck.length > 0) {
      return stuck.every((value) => value === stuck[0]) ? stuck[0] : X;
    }
    const drivers = this.netDrivers.get(net) ?? [];
    if (drivers.length === 0) return X;
    const first = this.driverValues.get(drivers[0]) ?? X;
    return drivers.every((ref) => (this.driverValues.get(ref) ?? X) === first) ? first : X;
  }

  private flushAffectedNets(): void {
    const changed: string[] = [];
    for (const net of this.affectedNets) {
      const next = this.resolveNet(net);
      if (this.netValues.get(net) !== next) {
        this.netValues.set(net, next);
        changed.push(net);
      }
    }
    this.affectedNets.clear();
    if (changed.length === 0) return;

    const components = new Set<Component>();
    for (const net of changed) {
      for (const reader of this.netReaders.get(net) ?? []) {
        if (isDriver(reader.component)) components.add(reader.component);
      }
    }
    for (const component of components) this.scheduleOutput(component, this.now);
  }

  private scheduleOutput(component: Component, time: number): void {
    const inputPins = component.pins.filter((p) => p.dir === "in");
    const inputs = inputPins.map((p) => {
      const ref = `${component.id}.${p.id}`;
      const net = this.pinByRef.get(ref)?.net;
      return net ? (this.netValues.get(net) ?? X) : X;
    });
    const outputPins = component.pins.filter((p) => p.dir === "out");
    const values = this.outputValues(component, inputPins, inputs, outputPins);
    const delay = this.delayFor(component);
    outputPins.forEach((pin, index) => {
      if (pin.stuck !== undefined) return;
      const pinRef = `${component.id}.${pin.id}`;
      const value = values[index] ?? X;
      if ((this.driverValues.get(pinRef) ?? X) === value) return;
      this.enqueue({ time: time + delay, pinRef, value });
    });
  }

  private outputValues(
    component: Component,
    inputPins: Pin[],
    inputs: LogicValue[],
    outputPins: Pin[],
  ): LogicValue[] {
    if (isClock(component)) {
      const value = this.clockState.get(component.id)?.value ?? 0;
      return outputPins.map(() => value);
    }
    if (isSequential(component)) {
      return this.evaluateSequential(component, inputPins, inputs, outputPins);
    }
    const value = evaluateComponent(component, inputs);
    return outputPins.map(() => value);
  }

  private evaluateSequential(
    component: Component,
    inputPins: Pin[],
    inputs: LogicValue[],
    outputPins: Pin[],
  ): LogicValue[] {
    const state = this.sequentialState.get(component.id);
    if (!state) return outputPins.map(() => X);
    const input = (id: string): LogicValue => {
      const index = inputPins.findIndex((pin) => pin.id === id);
      return index >= 0 ? (inputs[index] ?? X) : X;
    };
    const complement = (value: LogicValue): LogicValue =>
      value === X ? X : value === 1 ? 0 : 1;
    const pair = (): LogicValue[] =>
      outputPins.map((pin) =>
        pin.id === "qn" || pin.id === "qbar" ? complement(state.q) : state.q,
      );
    const edge = (clock: LogicValue): boolean => {
      const rising = clock === 1 && state.lastClock !== 1;
      state.lastClock = clock;
      return rising;
    };

    switch (component.type) {
      case "srLatch": {
        const s = input("s");
        const r = input("r");
        if (s === 1 && r === 0) state.q = 1;
        else if (s === 0 && r === 1) state.q = 0;
        else if (s === 1 && r === 1) state.q = X;
        return pair();
      }
      case "dff": {
        if (edge(input("clk") === X ? input("clock") : input("clk"))) {
          state.q = input("d");
        }
        return pair();
      }
      case "jkff": {
        if (edge(input("clk") === X ? input("clock") : input("clk"))) {
          const j = input("j");
          const k = input("k");
          if (j === 1 && k === 0) state.q = 1;
          else if (j === 0 && k === 1) state.q = 0;
          else if (j === 1 && k === 1) state.q = complement(state.q);
        }
        return pair();
      }
      case "counter2": {
        if (edge(input("clk") === X ? input("clock") : input("clk"))) {
          state.count = (state.count + 1) % 4;
        }
        return outputPins.map((pin) =>
          pin.id === "q1" ? (((state.count >> 1) & 1) as LogicValue) : ((state.count & 1) as LogicValue),
        );
      }
      default:
        return outputPins.map(() => X);
    }
  }

  private scheduleClockEvents(until: number): void {
    const limit = Math.min(until, this.options.maxTime);
    for (const state of this.clockState.values()) {
      while (state.next <= limit) {
        const time = state.next;
        const value: LogicValue = state.value === 1 ? 0 : 1;
        state.value = value;
        state.next += state.halfPeriod;
        this.enqueue({ time, pinRef: state.outputRef, value });
      }
    }
  }

  private delayFor(component: Component): number {
    const raw = component.params?.delay;
    const delay = typeof raw === "number" && Number.isFinite(raw) ? raw : this.options.defaultDelay;
    return Math.max(0, delay);
  }

  private enqueue(event: Omit<Event, "seq">): void {
    const duplicate = this.queue.some(
      (queued) =>
        queued.time === event.time && queued.pinRef === event.pinRef && queued.value === event.value,
    );
    if (duplicate) return;
    this.queue.push({ ...event, seq: this.seq++ });
    this.queue.sort((a, b) => a.time - b.time || a.seq - b.seq);
  }
}

/** Convenience: settle a combinational circuit and read named outputs. */
export function evaluateDigital(
  circuit: Circuit,
  inputs: InputValues,
  outputs: string[],
  options?: SimOptions,
): Record<string, LogicValue> {
  const sim = new DigitalSimulator(circuit, options);
  sim.setInputs(inputs, 0);
  sim.settle();
  return Object.fromEntries(outputs.map((node) => [node, sim.read(node)]));
}

/** Run a timed input script and read selected nodes at requested times. */
export function sampleDigital(
  circuit: Circuit,
  changes: DigitalChange[],
  samples: DigitalSampleRequest[],
  options?: SimOptions,
): DigitalSample[] {
  const sim = new DigitalSimulator(circuit, options);
  for (const change of [...changes].sort((a, b) => a.t - b.t)) {
    sim.setInputs(change.inputs, change.t);
  }
  const ordered = samples.map((sample, index) => ({ ...sample, index }));
  ordered.sort((a, b) => a.t - b.t);
  const values = ordered.map((sample) => ({
    ...sample,
    value: sim.observe(sample.node, sample.t),
  }));
  values.sort((a, b) => a.index - b.index);
  return values.map(({ t, node, value }) => ({ t, node, value }));
}
