import { describe, expect, it } from "vite-plus/test";
import {
  c4DividerLoad,
  c4Follower,
  c4Inverting,
  c4NonInverting,
  c4RcLowPass,
} from "../../circuit/analogPresets";
import { applyFault } from "../../faults/apply";
import { AnalogSimulator } from "./simulator";

function withinTwoPercent(actual: number, expected: number): void {
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThan(0.02);
}

describe("analog simulator", () => {
  it("matches op-amp gain theory within 2%", () => {
    const inverting = new AnalogSimulator(c4Inverting.circuit).voltage("vout", { vin: 1 });
    const nonInverting = new AnalogSimulator(c4NonInverting.circuit).voltage("vout", { vin: 1 });
    const follower = new AnalogSimulator(c4Follower.circuit).voltage("vout", { vin: 1 });

    withinTwoPercent(inverting, -10);
    withinTwoPercent(nonInverting, 11);
    withinTwoPercent(follower, 1);
  });

  it("halves the voltage for a 10k source into a 10k load", () => {
    const output = new AnalogSimulator(c4DividerLoad.circuit).voltage("vout", { vin: 1 });
    withinTwoPercent(output, 0.5);
  });

  it("puts the RC cutoff near 1592 Hz", () => {
    const sim = new AnalogSimulator(c4RcLowPass.circuit);
    const cutoff = 1 / (2 * Math.PI * 1_000 * 100e-9);
    const magnitude = sim.magnitude("vout", { vin: 1 }, { frequency: cutoff });

    expect(cutoff).toBeGreaterThan(1_590);
    expect(cutoff).toBeLessThan(1_595);
    withinTwoPercent(magnitude, 1 / Math.SQRT2);
    expect(sim.magnitude("vout", { vin: 1 }, { frequency: cutoff * 10 })).toBeLessThan(0.11);
  });

  it("samples a sinusoidal steady-state waveform", () => {
    const sim = new AnalogSimulator(c4RcLowPass.circuit);
    const wave = sim.waveform("vout", { vin: 1 }, {
      frequency: 100,
      duration: 0.03,
      step: 1e-3,
    });
    const peakToPeak = Math.max(...wave.values) - Math.min(...wave.values);
    expect(wave.times.length).toBe(wave.values.length);
    withinTwoPercent(peakToPeak, 2);
  });

  it("models a floating ground as a changed reference", () => {
    const healthy = new AnalogSimulator(c4Follower.circuit).voltage("vout", { vin: 1 });
    const faulty = applyFault(c4Follower.circuit, {
      id: "float",
      kind: "floatGnd",
      target: "ground",
    });
    const output = new AnalogSimulator(faulty).voltage("vout", { vin: 1 });
    expect(output).not.toBeCloseTo(healthy, 3);
    expect(Number.isFinite(output)).toBe(true);
    expect(Math.abs(output)).toBeLessThan(10);
  });
});
