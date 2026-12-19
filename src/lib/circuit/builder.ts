import type { Circuit, CircuitPreset, Component, Net, Pin } from "./types";

export type BuilderComponentType =
  | "switch"
  | "lamp"
  | "and"
  | "or"
  | "not"
  | "nand"
  | "nor"
  | "xor"
  | "xnor";

/** Everything needed to rebuild a custom digital circuit and run it as a preset. */
export type BuilderState = {
  label: string;
  circuit: Circuit;
  /** Switch component ids, in the order they are presented to the student. */
  inputs: string[];
  /** Lamp component ids, in the order they are presented to the student. */
  outputs: string[];
};

const GATE_TYPES = new Set<BuilderComponentType>([
  "and",
  "or",
  "nand",
  "nor",
  "xor",
  "xnor",
]);

const COMPONENT_TYPES = new Set<BuilderComponentType>([
  "switch",
  "lamp",
  "not",
  ...GATE_TYPES,
]);

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function pinsFor(type: BuilderComponentType, label: string): Pin[] {
  if (type === "switch") return [{ id: "out", dir: "out", label }];
  if (type === "lamp") return [{ id: "in", dir: "in", label }];
  if (type === "not") {
    return [
      { id: "in", dir: "in", label: "A" },
      { id: "out", dir: "out", label: "Y" },
    ];
  }
  return [
    { id: "a", dir: "in", label: "A" },
    { id: "b", dir: "in", label: "B" },
    { id: "out", dir: "out", label: "Y" },
  ];
}

function nextId(prefix: string, components: Component[]): string {
  let number = 1;
  const used = new Set(components.map((component) => component.id));
  while (used.has(`${prefix}${number}`)) number += 1;
  return `${prefix}${number}`;
}

function componentPin(state: BuilderState, ref: string): Pin | null {
  const [componentId, pinId] = ref.split(".");
  if (!componentId || !pinId) return null;
  const component = state.circuit.components.find((entry) => entry.id === componentId);
  return component?.pins.find((pin) => pin.id === pinId) ?? null;
}

function netFor(state: BuilderState, ref: string): Net | undefined {
  return state.circuit.nets.find((net) => net.pins.includes(ref));
}

/** A minimal, runnable starting circuit: one switch wired to one lamp. */
export function emptyBuilderState(label = "My circuit"): BuilderState {
  return {
    label,
    circuit: {
      id: "custom-empty",
      version: 1,
      kind: "digital",
      components: [
        {
          id: "sw1",
          type: "switch",
          label: "A",
          pos: { x: 0, y: 0 },
          pins: pinsFor("switch", "A"),
        },
        {
          id: "lamp1",
          type: "lamp",
          label: "Y",
          pos: { x: 200, y: 0 },
          pins: pinsFor("lamp", "Y"),
        },
      ],
      nets: [{ id: "n1", pins: ["sw1.out", "lamp1.in"], label: "A → Y" }],
    },
    inputs: ["sw1"],
    outputs: ["lamp1"],
  };
}

export function addComponent(
  state: BuilderState,
  type: BuilderComponentType,
): BuilderState {
  if (!COMPONENT_TYPES.has(type)) throw new Error("Unknown component type");
  const next: BuilderState = clone(state);
  const prefix = type === "switch" ? "sw" : type === "lamp" ? "lamp" : "g";
  const id = nextId(prefix, next.circuit.components);
  const label = type === "switch" ? `In ${next.inputs.length + 1}` : type === "lamp" ? `Out ${next.outputs.length + 1}` : type.toUpperCase();
  const count = next.circuit.components.length;
  next.circuit.components.push({
    id,
    type,
    label,
    pos: { x: (count % 4) * 150, y: Math.floor(count / 4) * 110 },
    pins: pinsFor(type, label),
  });
  if (type === "switch") next.inputs.push(id);
  if (type === "lamp") next.outputs.push(id);
  return next;
}

export function removeComponent(state: BuilderState, componentId: string): BuilderState {
  const next: BuilderState = clone(state);
  const component = next.circuit.components.find((entry) => entry.id === componentId);
  if (!component) throw new Error("Component not found");
  const refs = new Set(component.pins.map((pin) => `${componentId}.${pin.id}`));
  next.circuit.components = next.circuit.components.filter((entry) => entry.id !== componentId);
  next.circuit.nets = next.circuit.nets
    .map((net) => ({ ...net, pins: net.pins.filter((pin) => !refs.has(pin)) }))
    .filter((net) => net.pins.length > 1);
  next.inputs = next.inputs.filter((id) => id !== componentId);
  next.outputs = next.outputs.filter((id) => id !== componentId);
  return next;
}

/**
 * Connect two pins. If either pin is already wired, the nets are merged.
 * A net with two output drivers is rejected as required by C5.
 */
export function wirePins(state: BuilderState, a: string, b: string): BuilderState {
  const pinA = componentPin(state, a);
  const pinB = componentPin(state, b);
  if (!pinA || !pinB) throw new Error("Both pins must exist");
  if (a === b) throw new Error("A pin cannot be wired to itself");

  const netA = netFor(state, a);
  const netB = netFor(state, b);
  if (netA && netB && netA.id === netB.id) return clone(state);

  const pins = [...new Set([...(netA?.pins ?? []), ...(netB?.pins ?? []), a, b])];
  const drivers = pins.filter((ref) => componentPin(state, ref)?.dir === "out");
  if (drivers.length > 1) {
    throw new Error("Two outputs cannot share one net");
  }

  const next: BuilderState = clone(state);
  next.circuit.nets = next.circuit.nets.filter(
    (net) => net.id !== netA?.id && net.id !== netB?.id,
  );
  const used = new Set(next.circuit.nets.map((net) => net.id));
  let number = 1;
  while (used.has(`n${number}`)) number += 1;
  next.circuit.nets.push({
    id: `n${number}`,
    pins,
    label: pins.join(" · "),
  });
  return next;
}

export function removeWire(state: BuilderState, netId: string): BuilderState {
  const next: BuilderState = clone(state);
  const before = next.circuit.nets.length;
  next.circuit.nets = next.circuit.nets.filter((net) => net.id !== netId);
  if (next.circuit.nets.length === before) throw new Error("Net not found");
  return next;
}

export function renameBuilder(state: BuilderState, label: string): BuilderState {
  const clean = label.trim();
  if (!clean || clean.length > 60) throw new Error("Name must be 1-60 characters");
  return { ...clone(state), label: clean };
}

export function moveComponent(state: BuilderState, componentId: string, pos: { x: number; y: number }): BuilderState {
  const next: BuilderState = clone(state);
  const component = next.circuit.components.find((entry) => entry.id === componentId);
  if (!component) throw new Error("Component not found");
  component.pos = {
    x: Math.max(0, Math.round(pos.x)),
    y: Math.max(0, Math.round(pos.y)),
  };
  return next;
}

/** Structural checks before save, share or run. Never reveals a hidden fault. */
export function validateBuilderState(state: BuilderState): string[] {
  const errors: string[] = [];
  if (!state || typeof state !== "object") return ["Invalid circuit"];
  if (state.circuit?.version !== 1 || state.circuit.kind !== "digital") {
    errors.push("Only version 1 digital circuits are supported");
  }
  if (!Array.isArray(state.inputs) || state.inputs.length === 0) {
    errors.push("Add at least one input switch");
  }
  if (!Array.isArray(state.outputs) || state.outputs.length === 0) {
    errors.push("Add at least one output lamp");
  }

  const components = state.circuit?.components;
  const nets = state.circuit?.nets;
  if (!Array.isArray(components) || !Array.isArray(nets)) return errors;

  const componentIds = new Set<string>();
  for (const component of components) {
    if (!component || typeof component.id !== "string" || component.id.length === 0) {
      errors.push("Every component needs an id");
      continue;
    }
    if (componentIds.has(component.id)) errors.push(`Duplicate component id ${component.id}`);
    componentIds.add(component.id);
    const pinIds = new Set<string>();
    for (const pin of component.pins ?? []) {
      if (pinIds.has(pin.id)) errors.push(`Duplicate pin ${component.id}.${pin.id}`);
      pinIds.add(pin.id);
    }
  }

  for (const id of state.inputs ?? []) {
    const component = components.find((entry) => entry.id === id);
    if (!component || component.type !== "switch") errors.push(`Unknown input switch ${id}`);
  }
  for (const id of state.outputs ?? []) {
    const component = components.find((entry) => entry.id === id);
    if (!component || component.type !== "lamp") errors.push(`Unknown output lamp ${id}`);
  }

  const netIds = new Set<string>();
  const pinOwners = new Map<string, string>();
  for (const net of nets) {
    if (!net || typeof net.id !== "string" || net.id.length === 0) {
      errors.push("Every net needs an id");
      continue;
    }
    if (netIds.has(net.id)) errors.push(`Duplicate net id ${net.id}`);
    netIds.add(net.id);

    const drivers: string[] = [];
    for (const ref of net.pins ?? []) {
      const [componentId, pinId] = String(ref).split(".");
      const pin = components
        .find((entry) => entry.id === componentId)
        ?.pins.find((entry) => entry.id === pinId);
      if (!pin) {
        errors.push(`Net ${net.id} references unknown pin ${ref}`);
        continue;
      }
      const owner = pinOwners.get(ref);
      if (owner) errors.push(`Pin ${ref} is on both ${owner} and ${net.id}`);
      pinOwners.set(ref, net.id);
      if (pin.dir === "out") drivers.push(ref);
    }
    if (drivers.length > 1) {
      errors.push(`Two outputs share net ${net.id}: ${drivers.join(", ")}`);
    }
  }
  return errors;
}

function stateHash(state: BuilderState): string {
  const canonical = JSON.stringify({
    label: state.label,
    components: state.circuit.components,
    nets: state.circuit.nets,
    inputs: state.inputs,
    outputs: state.outputs,
  });
  let hash = 2166136261;
  for (let index = 0; index < canonical.length; index += 1) {
    hash ^= canonical.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** A runnable preset. The id is stable so reloads and links refer to the same circuit. */
export function toPreset(state: BuilderState): CircuitPreset {
  const errors = validateBuilderState(state);
  if (errors.length > 0) throw new Error(errors[0]);
  return {
    id: `custom-${stateHash(state)}`,
    label: state.label,
    description: "Custom circuit built in FaultLab",
    circuit: clone(state.circuit),
    inputs: [...state.inputs],
    outputs: [...state.outputs],
  };
}

export function fromPreset(preset: CircuitPreset): BuilderState {
  if (preset.circuit.kind !== "digital") throw new Error("Only digital circuits can be edited");
  return {
    label: preset.label,
    circuit: clone(preset.circuit),
    inputs: [...preset.inputs],
    outputs: [...preset.outputs],
  };
}

export function serializeBuilderState(state: BuilderState): string {
  const errors = validateBuilderState(state);
  if (errors.length > 0) throw new Error(errors[0]);
  return JSON.stringify({
    version: 1,
    label: state.label,
    circuit: state.circuit,
    inputs: state.inputs,
    outputs: state.outputs,
  });
}

export function parseBuilderState(raw: unknown): BuilderState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid saved circuit");
  }
  const value = raw as Record<string, unknown>;
  // Accept both serialized wrapper ({version:1,...}) and direct BuilderState ({label,circuit,...}).
  if (value.version !== undefined && value.version !== 1) {
    throw new Error("Unsupported saved circuit");
  }
  if (typeof value.label !== "string") {
    throw new Error("Invalid saved circuit");
  }
  const state: BuilderState = {
    label: value.label,
    circuit: value.circuit as Circuit,
    inputs: Array.isArray(value.inputs) ? (value.inputs as string[]) : [],
    outputs: Array.isArray(value.outputs) ? (value.outputs as string[]) : [],
  };
  const errors = validateBuilderState(state);
  if (errors.length > 0) throw new Error(errors[0]);
  return state;
}

export function deserializeBuilderState(json: string): BuilderState {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("Saved circuit is not valid JSON");
  }
  return parseBuilderState(raw);
}
