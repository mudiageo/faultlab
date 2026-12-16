import { describe, expect, it } from "vite-plus/test";
import {
  c4DividerLoad,
  c4Follower,
  c4Inverting,
  c4NonInverting,
  c4Presets,
  c4RcLowPass,
} from "../circuit/analogPresets";
import {
  observablePresetFaults,
  rawFaultCandidates,
} from "./candidates";
import { applyFault } from "./apply";
import { analogNodeValue } from "./analogValidity";
import { createSuspects, containsFault, filterSuspects } from "../scoring/suspects";
import { bestStrategy } from "../scoring/strategy";
import { LabAttempt } from "../circuit/attempt.svelte";
import { buildScopeTrace } from "../sim/analog/oscilloscope";

describe("analog faults F5-F6", () => {
  it("generates floating-ground and loading candidates", () => {
    const candidates = rawFaultCandidates(c4DividerLoad.circuit);
    expect(candidates.some((fault) => fault.kind === "floatGnd")).toBe(true);
    expect(candidates.some((fault) => fault.kind === "loading")).toBe(true);
  });

  it("has observable faults for every C4 preset", () => {
    for (const preset of c4Presets) {
      const faults = observablePresetFaults(preset);
      expect(faults.length, preset.id).toBeGreaterThan(0);
      const suspects = createSuspects(
        preset.circuit,
        faults,
        preset.inputs,
        preset.outputs,
      );
      for (const fault of faults) {
        expect(containsFault(suspects, fault.id), `${preset.id}: ${fault.id}`).toBe(true);
      }
    }
  });

  it("applies faults without mutating the shipped preset", () => {
    const before = c4DividerLoad.circuit.components.find((part) => part.id === "load");
    expect(before?.params?.resistance).toBe(10_000);
    applyFault(c4DividerLoad.circuit, {
      id: "load",
      kind: "loading",
      target: "load",
      params: { resistance: 1_000 },
    });
    expect(before?.params?.resistance).toBe(10_000);
  });

  it("keeps the hidden fault after an analog probe narrows suspects", () => {
    const faults = observablePresetFaults(c4DividerLoad);
    const faultIndex = faults.findIndex(
      (fault) => fault.kind === "loading" && fault.target === "load",
    );
    expect(faultIndex).toBeGreaterThanOrEqual(0);
    const attempt = new LabAttempt(c4DividerLoad, { faultIndex });
    attempt.setInput("vin", 2);

    const initial = attempt.remaining.length;
    const observation = attempt.probe("vout");
    expect(typeof observation.value).toBe("number");
    expect(attempt.remaining.length).toBeLessThanOrEqual(initial);
    expect(containsFault(attempt.remaining, attempt.hiddenFault.id)).toBe(true);
    expect(attempt.inputs["vin"]).toBe(2);
  });

  it("groups analog suspects and computes a greedy benchmark", () => {
    for (const preset of [
      c4Inverting,
      c4NonInverting,
      c4Follower,
      c4RcLowPass,
      c4DividerLoad,
    ]) {
      const faults = observablePresetFaults(preset);
      const suspects = createSuspects(preset.circuit, faults, preset.inputs, preset.outputs);
      const strategy = bestStrategy(
        suspects,
        preset.circuit,
        preset.inputs,
        preset.outputs,
      );
      expect(strategy.probeCount, preset.id).toBeGreaterThanOrEqual(0);
      expect(strategy.probes.length).toBe(strategy.probeCount);
    }
  });

  it("keeps the hidden fault inside oscilloscope traces", () => {
    const attempt = new LabAttempt(c4RcLowPass, { faultIndex: 0 });
    const nodes = [
      { node: "vin", label: "CH1 Vin" },
      { node: "vout", label: "CH2 Vout" },
    ];
    const options = { frequency: 1_000, duration: 0.01, step: 1e-4 };
    const faulty = attempt.scopeTrace(nodes, { vin: 1 }, options);
    const healthy = buildScopeTrace(c4RcLowPass.circuit, nodes, { vin: 1 }, options);

    expect(faulty.channels).toHaveLength(2);
    expect(faulty.channels[1].measurement.vpp).not.toBeCloseTo(
      healthy.channels[1].measurement.vpp,
      2,
    );
    expect(attempt.observations).toHaveLength(0);
    expect(attempt.reveal()).toBeNull();
  });

  it("respects analog tolerance when filtering observations", () => {
    const suspects = createSuspects(
      c4DividerLoad.circuit,
      observablePresetFaults(c4DividerLoad),
      c4DividerLoad.inputs,
      c4DividerLoad.outputs,
    );
    const rsFault = suspects
      .flatMap((suspect) => suspect.faults)
      .find((fault) => fault.id === "loading-rs");
    expect(rsFault).toBeDefined();
    const expected = analogNodeValue(
      applyFault(c4DividerLoad.circuit, rsFault!),
      "vout",
      { vin: 1 },
    );
    const kept = filterSuspects(
      suspects,
      [{ t: 0, inputs: { vin: 1 }, node: "vout", value: expected }],
      c4DividerLoad.circuit,
    );
    expect(kept.length).toBeGreaterThan(0);
    expect(containsFault(kept, "loading-load")).toBe(false);
  });
});
