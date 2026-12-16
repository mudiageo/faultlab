import { AI_API_KEY, AI_MODEL } from "$app/env/private";
import { command, getRequestEvent } from "$app/server";
import { sanitizeContext } from "./context";
import { createGeminiProvider } from "./gemini";
import { allowRequest } from "./rateLimit";
import { ruleBasedHint, type PartnerReply } from "./ruleBased";

export type PartnerResponse = PartnerReply & {
  source: "ai" | "rule-based";
  notice?: string;
};

const hits = new Map<string, number[]>();

/** Server-only AI call. The client supplies allowlisted observations only. */
export const askPartner = command("unchecked", async (raw: unknown): Promise<PartnerResponse> => {
  const context = sanitizeContext(raw);
  const event = getRequestEvent();
  const existingId = event.cookies.get("fl-session");
  let sessionId = existingId ?? event.getClientAddress();
  if (!existingId) {
    sessionId = crypto.randomUUID();
    try {
      event.cookies.set("fl-session", sessionId, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30,
      });
    } catch {
      // Cookie setting is best-effort; the generated key still limits abuse.
    }
  }

  if (!allowRequest(hits, sessionId, Date.now())) {
    return {
      ...ruleBasedHint(context),
      source: "rule-based",
      notice: "AI limit reached; using a local hint.",
    };
  }

  if (!AI_API_KEY) {
    return { ...ruleBasedHint(context), source: "rule-based" };
  }

  try {
    const reply = await createGeminiProvider({ apiKey: AI_API_KEY, model: AI_MODEL }).ask(context);
    return { ...reply, source: "ai" };
  } catch {
    return {
      ...ruleBasedHint(context),
      source: "rule-based",
      notice: "AI is unavailable; using a local hint.",
    };
  }
});
