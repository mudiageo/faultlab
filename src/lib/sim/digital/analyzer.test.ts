import { describe, expect, it } from "vite-plus/test";
import { c3Counter2 } from "../../circuit/presets";
import { applyFault } from "../../faults/apply";
import { buildAnalyzerTrace, inputsAtTime } from "./analyzer";

const channels = [
  { node: "clk.out", label: "CLK" },
  { node: "counter.q1", label: "Q1" },
  { node: "counter.q0", label: "Q0" },
];

function valuesAt(trace: ReturnType<typeof buildAnalyzerTrace>, time: number): (string | number)[] {
  const index = trace.times.indexOf(time);
  return trace.channels.map((channel) => channel.values[index]);
}

describe("logic analyzer", () => {
  it("samples several channels over time", () => {
    const trace = buildAnalyzerTrace(c3Counter2.circuit, [], channels, {
      duration: 35,
      step: 5,
    });
    expect(trace.times).toEqual([0, 5, 10, 15, 20, 25, 30, 35]);
    expect(trace.channels.map((channel) => channel.label)).toEqual(["CLK", "Q1", "Q0"]);
    expect(valuesAt(trace, 5)).toEqual([1, 0, 1]);
    expect(valuesAt(trace, 15)).toEqual([1, 1, 0]);
    expect(valuesAt(trace, 25)).toEqual([1, 1, 1]);
    expect(valuesAt(trace, 35)).toEqual([1, 0, 0]);
  });

  it("resolves the latest input change at or before a time", () => {
    const changes = [
      { t: 0, inputs: { "sw-d": 0 } },
      { t: 10, inputs: { "sw-d": 1 } },
    ];
    expect(inputsAtTime(changes, 5, { "sw-d": 0 })).toEqual({ "sw-d": 0 });
    expect(inputsAtTime(changes, 10, { "sw-d": 0 })).toEqual({ "sw-d": 1 });
    expect(inputsAtTime(changes, 25, { "sw-d": 0 })).toEqual({ "sw-d": 1 });
  });

  it("shows a delay fault as a changed waveform", () => {
    const healthy = buildAnalyzerTrace(c3Counter2.circuit, [], channels, {
      duration: 35,
      step: 5,
    });
    const faultyCircuit = applyFault(c3Counter2.circuit, {
      id: "race",
      kind: "delay",
      target: "counter",
      params: { ns: 12 },
    });
    const faulty = buildAnalyzerTrace(faultyCircuit, [], channels, {
      duration: 35,
      step: 5,
    });
    expect(
      faulty.channels.some((channel, index) =>
        channel.values.some((value, sample) => value !== healthy.channels[index].values[sample]),
      ),
    ).toBe(true);
  });
});
