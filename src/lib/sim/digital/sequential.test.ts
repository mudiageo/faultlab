import { describe, expect, it } from "vite-plus/test";
import {
  c3Counter2,
  c3Dff,
  c3Jkff,
  c3SrLatch,
} from "../../circuit/presets";
import { applyFault } from "../../faults/apply";
import { observableFaults } from "../../faults/candidates";
import { sampleDigital } from "./simulator";

function values(
  preset: (typeof c3SrLatch)["circuit"],
  changes: { t: number; inputs: Record<string, number> }[],
  requests: { t: number; node: string }[],
): (string | number)[] {
  return sampleDigital(preset, changes, requests).map((sample) => sample.value);
}

describe("C3 sequential timing", () => {
  it("NOR-style SR latch sets, resets, holds and flags S=R=1", () => {
    const actual = values(
      c3SrLatch.circuit,
      [
        { t: 0, inputs: { "sw-s": 0, "sw-r": 1 } },
        { t: 20, inputs: { "sw-s": 1, "sw-r": 1 } },
        { t: 40, inputs: { "sw-s": 1, "sw-r": 0 } },
        { t: 60, inputs: { "sw-s": 0, "sw-r": 0 } },
        { t: 80, inputs: { "sw-s": 1, "sw-r": 1 } },
      ],
      [
        { t: 10, node: "lamp-q" },
        { t: 10, node: "lamp-qbar" },
        { t: 30, node: "lamp-q" },
        { t: 50, node: "lamp-q" },
        { t: 70, node: "lamp-q" },
        { t: 90, node: "lamp-q" },
        { t: 90, node: "lamp-qbar" },
      ],
    );
    expect(actual).toEqual([0, 1, "X", 1, 1, "X", "X"]);
  });

  it("D flip-flop captures D only on the rising edge", () => {
    const changes = [
      { t: 0, inputs: { "sw-d": 0 } },
      { t: 10, inputs: { "sw-d": 1 } },
      { t: 20, inputs: { "sw-d": 0 } },
      { t: 30, inputs: { "sw-d": 1 } },
    ];
    const requests = [
      { t: 4, node: "lamp-q" },
      { t: 6, node: "lamp-q" },
      { t: 16, node: "lamp-q" },
      { t: 16, node: "lamp-qbar" },
      { t: 26, node: "lamp-q" },
      { t: 36, node: "lamp-q" },
    ];
    expect(values(c3Dff.circuit, changes, requests)).toEqual([0, 0, 1, 0, 0, 1]);
  });

  it("JK flip-flop holds, sets, resets and toggles", () => {
    const changes = [
      { t: 0, inputs: { "sw-j": 0, "sw-k": 0 } },
      { t: 10, inputs: { "sw-j": 1, "sw-k": 0 } },
      { t: 20, inputs: { "sw-j": 0, "sw-k": 0 } },
      { t: 30, inputs: { "sw-j": 0, "sw-k": 1 } },
      { t: 40, inputs: { "sw-j": 1, "sw-k": 1 } },
    ];
    const requests = [
      { t: 6, node: "lamp-q" },
      { t: 16, node: "lamp-q" },
      { t: 26, node: "lamp-q" },
      { t: 36, node: "lamp-q" },
      { t: 46, node: "lamp-q" },
      { t: 56, node: "lamp-q" },
    ];
    expect(values(c3Jkff.circuit, changes, requests)).toEqual([0, 1, 1, 0, 1, 0]);
  });

  it("2-bit counter follows 00, 01, 10, 11, 00", () => {
    const actual = values(
      c3Counter2.circuit,
      [],
      [
        { t: 4, node: "lamp-q1" },
        { t: 4, node: "lamp-q0" },
        { t: 6, node: "lamp-q1" },
        { t: 6, node: "lamp-q0" },
        { t: 16, node: "lamp-q1" },
        { t: 16, node: "lamp-q0" },
        { t: 26, node: "lamp-q1" },
        { t: 26, node: "lamp-q0" },
        { t: 36, node: "lamp-q1" },
        { t: 36, node: "lamp-q0" },
      ],
    );
    expect(actual).toEqual([0, 0, 0, 1, 1, 0, 1, 1, 0, 0]);
  });
});

describe("F4 race faults", () => {
  it("changes a component's propagation delay", () => {
    const healthy = sampleDigital(
      c3Dff.circuit,
      [{ t: 0, inputs: { "sw-d": 1 } }],
      [{ t: 16, node: "lamp-q" }],
    )[0].value;
    const faulty = applyFault(c3Dff.circuit, {
      id: "race",
      kind: "delay",
      target: "dff",
      params: { ns: 12 },
    });
    expect(sampleDigital(faulty, [{ t: 0, inputs: { "sw-d": 1 } }], [{ t: 16, node: "lamp-q" }])[0].value)
      .not.toBe(healthy);
  });

  it("produces observable delay suspects on sequential presets", () => {
    for (const preset of [c3Dff, c3Jkff, c3Counter2]) {
      const faults = observableFaults(preset.circuit, preset.inputs, preset.outputs);
      expect(faults.some((fault) => fault.kind === "delay")).toBe(true);
    }
  });
});
