import { describe, expect, it } from "vite-plus/test";
import { AGE_GATE_KEY, isAgeConfirmed } from "./ageGate";
import { sanitizeContext, type PartnerContext } from "./context";
import { createGeminiProvider, buildPartnerPrompt, AiUnavailableError } from "./gemini";
import { allowRequest } from "./rateLimit";
import { ruleBasedHint } from "./ruleBased";

const baseContext: PartnerContext = {
  levelId: "l01-and",
  prompt: "Find the fault",
  mode: "practice",
  observations: [{ t: 0, node: "g1.out", value: 0, inputs: { "sw-a": 1, "sw-b": 1 } }],
  suspectCounts: [8, 4],
  done: false,
};

describe("AI partner context", () => {
  it("allowlists fields and strips any hidden fault", () => {
    const clean = sanitizeContext({
      ...baseContext,
      hiddenFault: { target: "g1.out", kind: "sa0" },
      secret: "do-not-send",
      observations: [...baseContext.observations, { node: "x", value: 1, hidden: true }],
    });
    const json = JSON.stringify(clean);
    expect(json).not.toContain("hiddenFault");
    expect(json).not.toContain("do-not-send");
    expect(json).not.toContain("secret");
    expect(clean.observations.length).toBe(2);
    expect(clean.done).toBe(false);
  });

  it("builds a prompt without the answer", () => {
    const prompt = buildPartnerPrompt(baseContext);
    expect(prompt).toContain("Never state the hidden fault");
    expect(prompt).toContain("suspectCounts");
    expect(prompt).not.toContain("sa0");
  });
});

describe("rule-based fallback", () => {
  it("suggests halving the search and asks why", () => {
    const hint = ruleBasedHint(baseContext);
    expect(hint.message).toContain("removed 4 suspect groups");
    expect(hint.message).toContain("halves");
    expect(hint.question).toMatch(/Why|why/);
    expect(JSON.stringify(hint)).not.toContain("sa0");
  });

  it("gives an end-of-attempt review", () => {
    const hint = ruleBasedHint({ ...baseContext, done: true, score: 90 });
    expect(hint.message).toContain("Attempt finished");
    expect(hint.message).toContain("90/100");
  });
});

describe("AI limits", () => {
  it("allows five calls per minute then falls back", () => {
    const hits = new Map<string, number[]>();
    for (let i = 0; i < 5; i += 1) expect(allowRequest(hits, "session", 1000)).toBe(true);
    expect(allowRequest(hits, "session", 2000)).toBe(false);
    expect(allowRequest(hits, "session", 61_000)).toBe(true);
  });

  it("requires explicit 18+ confirmation", () => {
    expect(AGE_GATE_KEY).toBe("faultlab-age-confirmed");
    expect(isAgeConfirmed("18+")).toBe(true);
    expect(isAgeConfirmed(null)).toBe(false);
    expect(isAgeConfirmed("yes")).toBe(false);
  });
});

describe("Gemini adapter", () => {
  it("parses structured replies", async () => {
    const provider = createGeminiProvider({
      apiKey: "test-key",
      model: "test-model",
      fetchImpl: async (url, init) => {
        expect(url).toContain("test-model");
        const body = JSON.parse(String(init.body)) as {
          contents: { parts: { text: string }[] }[];
        };
        expect(body.contents[0].parts[0].text).toContain("suspectCounts");
        return {
          ok: true,
          json: async () => ({
            candidates: [
              { content: { parts: [{ text: '{"message":"Try an output pin","question":"Why?"}' }] } },
            ],
          }),
        };
      },
    });
    const reply = await provider.ask(baseContext);
    expect(reply).toEqual({ message: "Try an output pin", question: "Why?" });
  });

  it("fails closed without a key", async () => {
    const provider = createGeminiProvider({ apiKey: "" });
    await expect(provider.ask(baseContext)).rejects.toBeInstanceOf(AiUnavailableError);
  });
});
