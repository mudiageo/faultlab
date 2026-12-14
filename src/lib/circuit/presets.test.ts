import { describe, expect, it } from "vite-plus/test";
import { c1GatePresets, c1Not } from "./presets";

describe("C1 gate presets", () => {
  it("includes all required gate presets", () => {
    const ids = c1GatePresets.map((p) => p.id).sort();
    expect(ids).toEqual(["c1-and", "c1-nand", "c1-nor", "c1-not", "c1-or", "c1-xnor", "c1-xor"]);
  });

  it("uses digital circuit version 1 and valid refs", () => {
    for (const preset of c1GatePresets) {
      expect(preset.circuit.version).toBe(1);
      expect(preset.circuit.kind).toBe("digital");
      const pinRefs = new Set(
        preset.circuit.components.flatMap((c) => c.pins.map((p) => `${c.id}.${p.id}`)),
      );
      for (const n of preset.circuit.nets) {
        expect(n.pins.length).toBeGreaterThan(1);
        for (const ref of n.pins) expect(pinRefs.has(ref)).toBe(true);
      }
    }
  });

  it("NOT preset has one input and one output", () => {
    expect(c1Not.inputs).toEqual(["sw-a"]);
    expect(c1Not.outputs).toEqual(["lamp-out"]);
  });
});
