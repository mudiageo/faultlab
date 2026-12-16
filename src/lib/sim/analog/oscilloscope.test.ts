import { describe, expect, it } from "vite-plus/test";
import { c4RcLowPass } from "../../circuit/analogPresets";
import { applyFault } from "../../faults/apply";
import { buildScopeTrace, measureSignal, scopeNodes } from "./oscilloscope";

const nodes = [
  { node: "vin", label: "CH1 Vin" },
  { node: "vout", label: "CH2 Vout" },
];

function traceFor(circuit = c4RcLowPass.circuit, frequency = 1_000) {
  return buildScopeTrace(circuit, nodes, { vin: 1 }, {
    frequency,
    duration: 0.01,
    step: 1e-4,
  });
}

describe("oscilloscope traces", () => {
  it("measures Vpp and frequency from a sine wave", () => {
    const times = Array.from({ length: 1_000 }, (_, index) => index * 1e-5);
    const values = times.map((time) => Math.sin(2 * Math.PI * 1_000 * time));
    const measurement = measureSignal(times, values);
    expect(measurement.vpp).toBeCloseTo(2, 2);
    expect(measurement.frequency).toBeCloseTo(1_000, 0);
    expect(measurement.mean).toBeCloseTo(0, 2);
  });

  it("offers source, probe and net nodes", () => {
    const options = scopeNodes(c4RcLowPass.circuit);
    expect(options.map((option) => option.node)).toContain("vin");
    expect(options.map((option) => option.node)).toContain("vout");
    expect(options.some((option) => option.node === "n-out")).toBe(true);
  });

  it("builds two channels with different RC amplitudes", () => {
    const trace = traceFor();
    expect(trace.channels).toHaveLength(2);
    expect(trace.times.length).toBeGreaterThan(50);
    const [input, output] = trace.channels;
    expect(input.measurement.frequency).toBeCloseTo(1_000, 0);
    expect(output.measurement.frequency).toBeCloseTo(1_000, 0);
    expect(output.measurement.vpp).toBeLessThan(input.measurement.vpp);
  });

  it("shows a flat trace at zero frequency", () => {
    const trace = traceFor(c4RcLowPass.circuit, 0);
    for (const channel of trace.channels) {
      expect(channel.measurement.frequency).toBe(0);
      expect(channel.measurement.vpp).toBeLessThan(0.01);
    }
  });

  it("reflects a hidden fault in the displayed waveform", () => {
    const faulty = applyFault(c4RcLowPass.circuit, {
      id: "float",
      kind: "floatGnd",
      target: "ground",
    });
    const healthy = traceFor().channels[1].measurement;
    const broken = traceFor(faulty).channels[1].measurement;
    expect(broken.vpp).not.toBeCloseTo(healthy.vpp, 2);
  });
});
