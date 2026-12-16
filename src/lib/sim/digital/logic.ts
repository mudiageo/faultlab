import type { Component, LogicValue } from "../../circuit/types";

/** Three-valued logic used by the digital simulator. */
export const X: LogicValue = "X";

export function toLogicValue(value: number | LogicValue | boolean | undefined): LogicValue {
  if (value === 0 || value === false) return 0;
  if (value === 1 || value === true) return 1;
  return X;
}

/** AND: 0 wins over X, then 1 only when all inputs are 1. */
export function and(values: LogicValue[]): LogicValue {
  if (values.some((v) => v === 0)) return 0;
  return values.some((v) => v === X) ? X : 1;
}

/** OR: 1 wins over X, then 0 only when all inputs are 0. */
export function or(values: LogicValue[]): LogicValue {
  if (values.some((v) => v === 1)) return 1;
  return values.some((v) => v === X) ? X : 0;
}

export function not(value: LogicValue): LogicValue {
  if (value === X) return X;
  return value === 0 ? 1 : 0;
}

/** XOR: X unless every input is known. */
export function xor(values: LogicValue[]): LogicValue {
  if (values.some((v) => v === X)) return X;
  return values.reduce<number>((acc, v) => acc ^ (v as number), 0) as LogicValue;
}

export const GATE_TYPES = new Set(["and", "or", "not", "nand", "nor", "xor", "xnor"]);

/** Stateful sequential primitives handled directly by the simulator. */
export const SEQUENTIAL_TYPES = new Set(["srLatch", "dff", "jkff", "counter2"]);

/** Free-running clock source with a configurable period. */
export const CLOCK_TYPE = "clock";

/** Internal driver used by fault injection and tests; not a user-facing component. */
export function isConstant(component: Component): boolean {
  return component.type === "const";
}

export function isSequential(component: Component): boolean {
  return SEQUENTIAL_TYPES.has(component.type);
}

export function isClock(component: Component): boolean {
  return component.type === CLOCK_TYPE;
}

/** True when this component can drive a digital output. */
export function isDriver(component: Component): boolean {
  return (
    GATE_TYPES.has(component.type) ||
    isConstant(component) ||
    isSequential(component) ||
    isClock(component)
  );
}

/**
 * Evaluate one gate/constant from its input pin values.
 * Unknown component types produce X so a bad preset cannot invent a score.
 */
export function evaluateComponent(component: Component, inputs: LogicValue[]): LogicValue {
  if (isConstant(component)) {
    return toLogicValue(component.params?.value as number | LogicValue | undefined);
  }

  switch (component.type) {
    case "and":
      return and(inputs);
    case "or":
      return or(inputs);
    case "not":
      return inputs.length > 0 ? not(inputs[0]) : X;
    case "nand":
      return not(and(inputs));
    case "nor":
      return not(or(inputs));
    case "xor":
      return xor(inputs);
    case "xnor":
      return not(xor(inputs));
    default:
      return X;
  }
}
