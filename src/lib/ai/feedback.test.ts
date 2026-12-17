import { describe, expect, it } from "vite-plus/test";
import { draftFeedback, sanitizeFeedbackText } from "./feedback";

describe("feedback drafts", () => {
  it("drafts editable feedback from visible attempt facts only", () => {
    const text = draftFeedback({
      nickname: "Ada_42",
      score: 60,
      correct: false,
      probeCount: 3,
      wrongGuesses: ["sa0 at u1.out"],
    });
    expect(text).toContain("Ada_42");
    expect(text).toContain("60/100");
    expect(text).toContain("3 probes");
    expect(text).toContain("sa0 at u1.out");
    expect(text.toLowerCase()).not.toContain("hidden");
  });

  it("sanitizes teacher-edited feedback", () => {
    expect(sanitizeFeedbackText("  Good work.  ")).toBe("Good work.");
    expect(sanitizeFeedbackText("   ")).toBeNull();
    expect(sanitizeFeedbackText(42)).toBeNull();
  });
});
