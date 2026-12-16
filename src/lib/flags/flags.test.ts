import { describe, expect, it } from "vite-plus/test";
import { flags } from "./index";

describe("feature flags", () => {
  it("keeps unfinished features off by default", () => {
    expect(flags.bench3d).toBe(true);
    expect(flags.analog).toBe(false);
    expect(flags.aiPartner).toBe(true);
    expect(flags.teacherMode).toBe(false);
    expect(flags.customBuilder).toBe(false);
    expect(flags.liveChallenge).toBe(false);
  });

  it("keeps core shipped flags on", () => {
    expect(flags.practiceMode).toBe(true);
    expect(flags.scoring).toBe(true);
    expect(flags.twoDView).toBe(true);
    expect(flags.logicAnalyzer).toBe(true);
  });
});
