import { describe, expect, it } from "vite-plus/test";
import { c1And } from "../../circuit/presets";
import { shouldFallbackTo2d } from "./capability";
import { buildBenchScene } from "./sceneData";

describe("3D bench data", () => {
  it("maps circuit components, pin numbers and wires", () => {
    const scene = buildBenchScene(c1And.circuit);
    expect(scene.chips.length).toBeGreaterThan(0);
    expect(scene.chips.every((chip) => chip.pins.every((pin) => pin.number > 0))).toBe(true);
    expect(scene.wires.length).toBeGreaterThan(0);
    expect(scene.probeNodes).toContain("g1.out");
  });

  it("detects low frame rate only after enough samples", () => {
    expect(shouldFallbackTo2d({ frames: 0, elapsedMs: 1000 })).toBe(false);
    expect(shouldFallbackTo2d({ frames: 60, elapsedMs: 1000 })).toBe(false);
    expect(shouldFallbackTo2d({ frames: 10, elapsedMs: 1000 })).toBe(true);
  });
});
