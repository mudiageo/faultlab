import { describe, expect, it } from "vite-plus/test";
import { emptyBuilderState } from "./builder";
import {
  challengeFaultIndex,
  challengeUrl,
  decodeChallenge,
  encodeChallenge,
} from "./challenge";

describe("challenge links", () => {
  it("round-trips a circuit and seed without storing a fault", () => {
    const state = emptyBuilderState();
    const token = encodeChallenge(state, "week-1");
    const decoded = decodeChallenge(token);

    expect(decoded?.state).toEqual(state);
    expect(decoded?.seed).toBe("week-1");
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    // The link carries circuit+seed only; it must not name a fault/target answer.
    expect(JSON.stringify(decoded)).not.toContain('"faultIndex"');
    expect(JSON.stringify(decoded)).not.toContain('"target"');
    expect(challengeUrl(state, "week-1")).toBe(`/?challenge=${token}`);
  });

  it("rejects corrupt or unsupported tokens", () => {
    expect(decodeChallenge("not-a-token!")).toBeNull();
    expect(decodeChallenge("AAAA")).toBeNull();
  });

  it("picks a stable fault index inside the candidate range", () => {
    const first = challengeFaultIndex("week-1", 7);
    expect(first).toBe(challengeFaultIndex("week-1", 7));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(7);
    expect(challengeFaultIndex("week-1", 0)).toBe(0);
  });
});
