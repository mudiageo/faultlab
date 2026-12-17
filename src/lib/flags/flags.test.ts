import { describe, expect, it } from "vite-plus/test";
import { flags } from "./index";

describe("feature flags", () => {
  it("keeps shipped features on and live challenge off", () => {
    expect(flags.bench3d).toBe(true);
    expect(flags.aiPartner).toBe(true);
    expect(flags.teacherMode).toBe(true);
    expect(flags.customBuilder).toBe(true);
    expect(flags.liveChallenge).toBe(false);
  });

  it("keeps core shipped flags on", () => {
    expect(flags.practiceMode).toBe(true);
    expect(flags.scoring).toBe(true);
    expect(flags.twoDView).toBe(true);
    expect(flags.logicAnalyzer).toBe(true);
    expect(flags.analog).toBe(true);
  });
});
