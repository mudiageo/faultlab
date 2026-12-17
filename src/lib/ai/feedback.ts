import type { PartnerContext } from "./context";
import { ruleBasedHint } from "./ruleBased";

export type FeedbackInput = {
  nickname: string;
  score: number;
  correct: boolean;
  probeCount: number;
  wrongGuesses: string[];
};

/**
 * Draft feedback for a teacher to review. Never includes hidden fault details.
 * Uses only attempt outcomes the teacher can already see.
 */
export function draftFeedback(input: FeedbackInput): string {
  const name = input.nickname.trim() || "Student";
  const outcome = input.correct
    ? `completed the diagnosis correctly (${input.score}/100).`
    : `did not complete a correct diagnosis (${input.score}/100).`;
  const probes = `They made ${input.probeCount} probe${input.probeCount === 1 ? "" : "s"}.`;
  const wrong =
    input.wrongGuesses.length === 0
      ? "No wrong diagnoses were recorded."
      : `Wrong diagnoses recorded: ${input.wrongGuesses.join("; ")}.`;
  const next = input.correct
    ? "Next step: ask them to explain which measurement gave the strongest evidence."
    : "Next step: encourage a probe that rules out about half the remaining suspects before guessing.";

  // Reuse the rule-based coaching tone without exposing any answer.
  const context: PartnerContext = {
    levelId: "feedback",
    prompt: "teacher feedback draft",
    mode: "practice",
    observations: [],
    suspectCounts: input.correct ? [1] : [2],
    done: true,
    score: input.score,
  };
  const hint = ruleBasedHint(context).message;

  return `${name} ${outcome} ${probes} ${wrong} ${next} ${hint}`;
}

export function sanitizeFeedbackText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim().slice(0, 2000);
  return text.length > 0 ? text : null;
}
