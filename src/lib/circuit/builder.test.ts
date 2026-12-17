import { describe, expect, it } from "vite-plus/test";
import { c1And } from "./presets";
import { observablePresetFaults } from "../faults/candidates";
import {
  addComponent,
  deserializeBuilderState,
  emptyBuilderState,
  fromPreset,
  parseBuilderState,
  removeComponent,
  removeWire,
  renameBuilder,
  serializeBuilderState,
  toPreset,
  validateBuilderState,
  wirePins,
} from "./builder";

describe("custom circuit builder", () => {
  it("starts with a runnable circuit", () => {
    const state = emptyBuilderState();
    expect(validateBuilderState(state)).toEqual([]);
    expect(observablePresetFaults(toPreset(state)).length).toBeGreaterThan(0);
  });

  it("places components and tracks inputs and outputs", () => {
    const state = addComponent(addComponent(emptyBuilderState(), "switch"), "lamp");
    expect(state.inputs).toEqual(["sw1", "sw2"]);
    expect(state.outputs).toEqual(["lamp1", "lamp2"]);
    expect(state.circuit.components.map((component) => component.type)).toEqual([
      "switch",
      "lamp",
      "switch",
      "lamp",
    ]);
    expect(validateBuilderState(state)).toEqual([]);
  });

  it("wires pins, merges nets and rejects two outputs on one net", () => {
    const withGate = addComponent(emptyBuilderState(), "and");
    // Wire switch out to gate input, and gate out to lamp input (replaces default net).
    const wired = wirePins(wirePins(removeWire(withGate, "n1"), "sw1.out", "g1.a"), "g1.out", "lamp1.in");
    expect(wired.circuit.nets).toHaveLength(2);
    expect(wired.circuit.nets).toContainEqual(
      expect.objectContaining({ pins: expect.arrayContaining(["sw1.out", "g1.a"]) }),
    );
    expect(wired.circuit.nets).toContainEqual(
      expect.objectContaining({ pins: expect.arrayContaining(["g1.out", "lamp1.in"]) }),
    );

    const withSecondSwitch = addComponent(emptyBuilderState(), "switch");
    expect(() => wirePins(withSecondSwitch, "sw2.out", "lamp1.in")).toThrow(
      "Two outputs cannot share one net",
    );
  });

  it("deletes components and nets cleanly", () => {
    const removed = removeComponent(emptyBuilderState(), "sw1");
    expect(removed.inputs).toEqual([]);
    expect(removed.circuit.nets).toEqual([]);
    expect(validateBuilderState(removed)).toContain("Add at least one input switch");

    const unwired = removeWire(emptyBuilderState(), "n1");
    expect(unwired.circuit.nets).toEqual([]);
    expect(() => removeWire(unwired, "n1")).toThrow("Net not found");
  });

  it("renames and saves exactly what it loads", () => {
    const original = renameBuilder(addComponent(emptyBuilderState(), "not"), "Inverter test");
    const json = serializeBuilderState(original);
    expect(deserializeBuilderState(json)).toEqual(original);
    expect(toPreset(deserializeBuilderState(json)).id).toBe(toPreset(original).id);
    expect(() => parseBuilderState({ version: 2, label: "x" })).toThrow("Unsupported");
  });

  it("can edit a shipped digital preset", () => {
    const state = fromPreset(c1And);
    expect(validateBuilderState(state)).toEqual([]);
    expect(state.inputs).toEqual(c1And.inputs);
    expect(state.outputs).toEqual(c1And.outputs);
    expect(serializeBuilderState(state)).toContain('"version":1');
  });
});
