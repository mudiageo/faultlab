import { describe, expect, it } from "vite-plus/test";
import {
  buildFeedbackPrompt,
  draftFeedback,
  sanitizeFeedbackText,
  type FeedbackInput,
} from "./feedback";
import { AiUnavailableError, createGeminiFeedbackProvider } from "./gemini";

const sample: FeedbackInput = {
  nickname: "Ada_42",
  score: 60,
  correct: false,
  probeCount: 3,
  wrongGuesses: ["sa0 at u1.out"],
};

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

  it("builds a prompt from visible facts without hidden answers", () => {
    const prompt = buildFeedbackPrompt(sample);
    expect(prompt).toContain("Ada_42");
    expect(prompt).toContain("Return plain text only");
    expect(prompt.toLowerCase()).not.toContain("hidden fault target");
  });
});

describe("AI feedback drafts", () => {
  it("parses plain-text AI feedback", async () => {
    const provider = createGeminiFeedbackProvider({
      apiKey: "test-key",
      model: "test-model",
      fetchImpl: async (url, init) => {
        expect(url).toContain("test-model");
        const body = JSON.parse(String(init.body)) as {
          contents: { parts: { text: string }[] }[];
        };
        expect(body.contents[0].parts[0].text).toContain("Ada_42");
        return {
          ok: true,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: "Good use of probes. Try to halve suspects next." }] } }],
          }),
        };
      },
    });
    expect(await provider.draft(sample)).toBe("Good use of probes. Try to halve suspects next.");
  });

  it("fails closed without a key", async () => {
    const provider = createGeminiFeedbackProvider({ apiKey: "" });
    await expect(provider.draft(sample)).rejects.toBeInstanceOf(AiUnavailableError);
  });
});
