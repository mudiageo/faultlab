import type { CircuitPreset } from "../circuit/types";
import {
  c1And,
  c1Nand,
  c1Nor,
  c1Not,
  c1Or,
  c1Xnor,
  c1Xor,
  c2FullAdder,
  c2HalfAdder,
  c2Mux2to1,
  c3Counter2,
  c3Dff,
  c3Jkff,
  c3SrLatch,
  c4DividerLoad,
  c4Inverting,
  c4RcLowPass,
} from "../circuit/presets";

export type Level = {
  id: string;
  title: string;
  preset: CircuitPreset;
  /** Deterministic fault choice so a level always has the same hidden fault. */
  faultIndex: number;
  prompt: string;
  skills: string[];
  probeLimit?: number;
};

export const tutorialLevelId = "l01-and";

export const levels: Level[] = [
  {
    id: "l01-and",
    title: "1. AND gate",
    preset: c1And,
    faultIndex: 0,
    prompt: "A two-input AND is misbehaving. Use the probe before you guess.",
    skills: ["AND", "stuck-at"],
    probeLimit: 4,
  },
  {
    id: "l02-or",
    title: "2. OR gate",
    preset: c1Or,
    faultIndex: 1,
    prompt: "Find the fault in a two-input OR gate.",
    skills: ["OR", "stuck-at"],
    probeLimit: 4,
  },
  {
    id: "l03-not",
    title: "3. NOT gate",
    preset: c1Not,
    faultIndex: 2,
    prompt: "One inverter is wrong. Narrow it down with a single input switch.",
    skills: ["NOT", "floating"],
    probeLimit: 3,
  },
  {
    id: "l04-nand",
    title: "4. NAND gate",
    preset: c1Nand,
    faultIndex: 0,
    prompt: "A NAND gate has one hidden fault. Compare the output with the expected truth table.",
    skills: ["NAND", "stuck-at"],
    probeLimit: 4,
  },
  {
    id: "l05-nor",
    title: "5. NOR gate",
    preset: c1Nor,
    faultIndex: 1,
    prompt: "The NOR output is not always right. Probe the internal pins.",
    skills: ["NOR", "floating"],
    probeLimit: 4,
  },
  {
    id: "l06-xor",
    title: "6. XOR gate",
    preset: c1Xor,
    faultIndex: 2,
    prompt: "An XOR gate should differ when its inputs differ. Find the cause.",
    skills: ["XOR", "wrong-gate"],
    probeLimit: 4,
  },
  {
    id: "l07-xnor",
    title: "7. XNOR gate",
    preset: c1Xnor,
    faultIndex: 0,
    prompt: "The XNOR gate is faulty. Check the output and work backwards.",
    skills: ["XNOR", "stuck-at"],
    probeLimit: 4,
  },
  {
    id: "l08-half-adder",
    title: "8. Half adder",
    preset: c2HalfAdder,
    faultIndex: 1,
    prompt: "Both the sum and carry outputs matter. Diagnose the half adder.",
    skills: ["adder", "stuck-at"],
    probeLimit: 6,
  },
  {
    id: "l09-full-adder",
    title: "9. Full adder",
    preset: c2FullAdder,
    faultIndex: 2,
    prompt: "Three inputs, two outputs: use probes to split the suspects.",
    skills: ["adder", "wrong-gate"],
    probeLimit: 8,
  },
  {
    id: "l10-mux",
    title: "10. 2:1 multiplexer",
    preset: c2Mux2to1,
    faultIndex: 0,
    prompt: "The select line chooses which input reaches Y. Find the broken path.",
    skills: ["mux", "stuck-at"],
    probeLimit: 8,
  },
  {
    id: "l11-sr-latch",
    title: "11. SR latch",
    preset: c3SrLatch,
    faultIndex: 18,
    prompt: "Set and reset behave differently now. Remember that S=R=1 is invalid.",
    skills: ["latch", "sequential", "delay"],
    probeLimit: 8,
  },
  {
    id: "l12-dff",
    title: "12. D flip-flop",
    preset: c3Dff,
    faultIndex: 6,
    prompt: "D should only be captured on a rising clock edge. Probe the stored state.",
    skills: ["flip-flop", "clock", "stuck-at"],
    probeLimit: 8,
  },
  {
    id: "l13-jkff",
    title: "13. JK flip-flop",
    preset: c3Jkff,
    faultIndex: 19,
    prompt: "Hold, set, reset and toggle: which stored output is wrong?",
    skills: ["flip-flop", "clock", "stuck-at"],
    probeLimit: 8,
  },
  {
    id: "l14-counter",
    title: "14. 2-bit counter and race",
    preset: c3Counter2,
    faultIndex: 8,
    prompt: "The count sequence slips. A propagation delay can be the culprit.",
    skills: ["counter", "clock", "delay"],
    probeLimit: 8,
  },
  {
    id: "l15-inverting",
    title: "15. Inverting op-amp",
    preset: c4Inverting,
    faultIndex: 0,
    prompt: "This inverting amplifier should give about -10x gain. Probe the analog nodes and find the fault.",
    skills: ["op-amp", "analog", "loading"],
    probeLimit: 6,
  },
  {
    id: "l16-divider-load",
    title: "16. Loaded divider",
    preset: c4DividerLoad,
    faultIndex: 0,
    prompt: "A divider should be half voltage, but loading can change it. Diagnose the analog fault.",
    skills: ["divider", "analog", "loading"],
    probeLimit: 6,
  },
  {
    id: "l17-rc-low-pass",
    title: "17. RC low-pass",
    preset: c4RcLowPass,
    faultIndex: 0,
    prompt: "The RC filter response is wrong. Probe the output node and identify the fault.",
    skills: ["rc-filter", "analog", "float-ground"],
    probeLimit: 6,
  },
];

export const levelsById: ReadonlyMap<string, Level> = new Map(
  levels.map((level) => [level.id, level]),
);

export function getLevel(id: string): Level | undefined {
  return levelsById.get(id);
}
