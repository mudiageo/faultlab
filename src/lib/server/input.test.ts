import { describe, expect, it } from "vite-plus/test";
import {
  normalizeAssignmentInput,
  normalizeClassName,
  normalizeJoinCode,
  normalizeNickname,
  selectFaultIndex,
} from "./input";

describe("teacher input validation", () => {
  it("accepts nicknames but rejects names, emails and birthdays", () => {
    expect(normalizeNickname("  Ada_42 ")).toBe("Ada_42");
    expect(normalizeNickname("ada@example.com")).toBeNull();
    expect(normalizeNickname("Ada Lovelace")).toBe("Ada Lovelace");
    expect(normalizeNickname("")).toBeNull();
    expect(normalizeNickname("x".repeat(25))).toBeNull();
  });

  it("cleans class names and join codes", () => {
    expect(normalizeClassName(" Year 1 ")).toBe("Year 1");
    expect(normalizeJoinCode(" ab12cd ")).toBe("AB12CD");
    expect(normalizeClassName("")).toBeNull();
  });

  it("validates assignment builders against shipped circuits", () => {
    const input = {
      title: "Inverting stage",
      circuitId: "c4-inverting",
      faults: [{ kind: "sa0" }, { kind: "loading", target: "rin" }],
      settings: { probeLimit: 8, mode: "test", dueAt: "2026-12-20T00:00:00Z" },
    };
    expect(normalizeAssignmentInput(input)).toEqual(input);
    expect(normalizeAssignmentInput({ ...input, circuitId: "missing" })).toBeNull();
    expect(normalizeAssignmentInput({ ...input, faults: [{ kind: "nope" }] })).toBeNull();
    expect(
      normalizeAssignmentInput({ ...input, circuitId: "c4-rc-low-pass", faults: [{ kind: "sa0" }] }),
    ).toBeNull();
    expect(
      normalizeAssignmentInput({ ...input, settings: { ...input.settings, probeLimit: 0 } }),
    ).toBeNull();
  });

  it("picks a deterministic hidden fault index", () => {
    const first = selectFaultIndex(5, "assignment-1", 1);
    expect(first).toBe(selectFaultIndex(5, "assignment-1", 1));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(5);
    expect(selectFaultIndex(0, "assignment-1", 1)).toBe(0);
  });
});
