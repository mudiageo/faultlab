import { describe, expect, it } from "vite-plus/test";
import { hashStudentToken, newJoinCode, newStudentToken } from "./studentAuth";

describe("student tokens", () => {
  it("hashes tokens consistently without storing them in plain text", () => {
    const token = newStudentToken();
    expect(token.length).toBeGreaterThan(20);
    expect(hashStudentToken(token)).toBe(hashStudentToken(token));
    expect(hashStudentToken(token)).not.toBe(token);
    expect(hashStudentToken(token)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("creates short uppercase join codes", () => {
    const code = newJoinCode();
    expect(code.length).toBeGreaterThanOrEqual(5);
    expect(code).toMatch(/^[A-Z0-9]+$/);
  });
});
