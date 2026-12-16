import type { PartnerContext } from "./context";

export type PartnerReply = {
  message: string;
  question?: string;
};

/** Deterministic hints used offline, on error, or when no API key is set. */
export function ruleBasedHint(context: PartnerContext): PartnerReply {
  if (context.done) {
    const score = context.score === undefined ? "" : ` You scored ${context.score}/100.`;
    return {
      message: `Attempt finished. Review the probe log and compare your diagnosis with the revealed fault.${score}`,
      question: "Which reading removed the most suspects?",
    };
  }

  const counts = context.suspectCounts;
  const last = counts.at(-1);
  const first = counts[0];

  if (counts.length === 0) {
    return {
      message: "Start with a probe that can split the healthy and faulty behaviour.",
      question: "Why did you choose that first probe?",
    };
  }

  if (last !== undefined && last <= 1) {
    return {
      message: "The suspects are down to one group. Pick a location and fault type from what remains.",
      question: "Can you explain why the other groups were eliminated?",
    };
  }

  if (last !== undefined && first !== undefined && last < first) {
    const removed = first - last;
    return {
      message: `That probe removed ${removed} suspect group${removed === 1 ? "" : "s"}. Next, aim for a reading that halves the remaining groups rather than confirming what you already know.`,
      question: "Why did you choose that probe instead of another node?",
    };
  }

  return {
    message: `${last ?? first} suspect groups remain. Look for a probe that roughly halves them; output pins are often a good start.`,
    question: "Why did you choose that probe?",
  };
}
