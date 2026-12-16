import type { Circuit, Component, Fault, Pin } from "../circuit/types";

export const TWO_INPUT_GATES = ["and", "or", "nand", "nor", "xor", "xnor"] as const;

/** Analog components whose resistance an F6 loading fault can change. */
export const ANALOG_RESISTIVE_TYPES = ["resistor", "load"] as const;

/** Components that can show F4 by having their propagation delay changed. */
export const RACE_TARGET_TYPES = [
  ...TWO_INPUT_GATES,
  "not",
  "srLatch",
  "dff",
  "jkff",
  "counter2",
] as const;

/** Deep copy so applying a fault never mutates the shipped preset. */
export function cloneCircuit(circuit: Circuit): Circuit {
  return {
    ...circuit,
    components: circuit.components.map((component) => ({
      ...component,
      pos: { ...component.pos },
      params: component.params ? { ...component.params } : undefined,
      pins: component.pins.map((pin) => ({ ...pin })),
    })),
    nets: circuit.nets.map((net) => ({ ...net, pins: [...net.pins] })),
  };
}

function findComponent(circuit: Circuit, id: string): Component {
  const component = circuit.components.find((c) => c.id === id);
  if (!component) throw new Error(`Fault target component not found: ${id}`);
  return component;
}

function findPin(circuit: Circuit, ref: string): Pin {
  const dot = ref.lastIndexOf(".");
  if (dot < 1) throw new Error(`Fault target pin not found: ${ref}`);
  const component = findComponent(circuit, ref.slice(0, dot));
  const pin = component.pins.find((p) => p.id === ref.slice(dot + 1));
  if (!pin) throw new Error(`Fault target pin not found: ${ref}`);
  return pin;
}

/**
 * Apply one fault to a fresh copy of the circuit.
 * Digital: F1 (sa0/sa1), F2 (open), F3 (wrongGate), F4 (delay/race).
 * Analog: F5 (floatGnd), F6 (loading).
 */
export function applyFault(circuit: Circuit, fault: Fault): Circuit {
  const copy = cloneCircuit(circuit);

  switch (fault.kind) {
    case "sa0":
    case "sa1": {
      findPin(copy, fault.target).stuck = fault.kind === "sa0" ? 0 : 1;
      break;
    }
    case "open": {
      const net = copy.nets.find((n) => n.id === fault.target);
      if (net) {
        // Cutting a wire floats every pin that used to share the net.
        copy.nets = copy.nets.filter((n) => n.id !== fault.target);
      } else {
        findPin(copy, fault.target); // validate target before cutting
        for (const n of copy.nets) n.pins = n.pins.filter((ref) => ref !== fault.target);
      }
      break;
    }
    case "wrongGate": {
      const component = findComponent(copy, fault.target);
      const to = fault.params?.to;
      if (typeof to !== "string" || !TWO_INPUT_GATES.includes(to as (typeof TWO_INPUT_GATES)[number])) {
        throw new Error(`Fault params.to must be a supported gate type: ${String(to)}`);
      }
      if (component.pins.filter((p) => p.dir === "in").length !== 2) {
        throw new Error(`Wrong-gate fault needs a two-input component: ${component.id}`);
      }
      component.type = to;
      break;
    }
    case "delay": {
      const component = findComponent(copy, fault.target);
      const raw = fault.params?.ns ?? fault.params?.to;
      const delay = typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, raw) : 12;
      component.params = { ...component.params, delay };
      break;
    }
    case "floatGnd": {
      const component = findComponent(copy, fault.target);
      if (component.type !== "ground") {
        throw new Error(`Floating-ground fault needs a ground component: ${component.id}`);
      }
      component.params = { ...component.params, floating: true };
      break;
    }
    case "loading": {
      const component = findComponent(copy, fault.target);
      const resistive = component.type as (typeof ANALOG_RESISTIVE_TYPES)[number];
      if (!ANALOG_RESISTIVE_TYPES.includes(resistive)) {
        throw new Error(`Loading fault needs a resistor or load: ${component.id}`);
      }
      const raw = fault.params?.resistance;
      const resistance = typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 1_000;
      component.params = { ...component.params, resistance, loaded: true };
      break;
    }
    default:
      throw new Error(`Unsupported fault kind: ${fault.kind}`);
  }

  return copy;
}
