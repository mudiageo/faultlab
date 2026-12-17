import { sanitizeContext, type PartnerContext } from "./context";
import { buildFeedbackPrompt, type FeedbackInput } from "./feedback";
import type { PartnerReply } from "./ruleBased";

export class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

export type GeminiFetch = (
  url: string,
  init: RequestInit,
) => Promise<{ ok: boolean; status?: number; json(): Promise<unknown> }>;

export type GeminiOptions = {
  apiKey: string;
  model?: string;
  fetchImpl?: GeminiFetch;
  timeoutMs?: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function buildPartnerPrompt(context: PartnerContext): string {
  return [
    "You are the FaultLab partner for a university-level digital logic lab.",
    "Give one short hint and one question. Never state the hidden fault or the answer.",
    "Use only the supplied observations and suspect counts. Reply as JSON: {\"message\":\"...\",\"question\":\"...\"}.",
    JSON.stringify(context),
  ].join("\n");
}

function extractText(payload: unknown): string {
  if (!isRecord(payload) || !Array.isArray(payload.candidates)) return "";
  const candidate = payload.candidates[0];
  if (!isRecord(candidate) || !isRecord(candidate.content)) return "";
  const parts = candidate.content.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .map((part) => (isRecord(part) && typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();
}

function parseReply(text: string): PartnerReply {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!isRecord(parsed) || typeof parsed.message !== "string") throw new Error("bad reply");
    const message = parsed.message.slice(0, 800);
    if (!message) throw new Error("empty reply");
    return {
      message,
      ...(typeof parsed.question === "string" && parsed.question
        ? { question: parsed.question.slice(0, 300) }
        : {}),
    };
  } catch {
    const message = text.slice(0, 800);
    if (!message) throw new AiUnavailableError("AI returned an empty response");
    return { message };
  }
}

/** Gemini adapter. It is never called unless a server key is configured. */
export function createGeminiProvider(options: GeminiOptions) {
  return {
    async ask(rawContext: unknown): Promise<PartnerReply> {
      if (!options.apiKey) throw new AiUnavailableError("AI_API_KEY is not configured");
      const context = sanitizeContext(rawContext);
      const model = options.model || "gemini-2.5-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(options.apiKey)}`;
      const fetchImpl = options.fetchImpl ?? fetch;
      const response = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: buildPartnerPrompt(context) }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 300,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(options.timeoutMs ?? 4000),
      });
      if (!response.ok) throw new AiUnavailableError(`AI request failed (${response.status ?? "unknown"})`);
      return parseReply(extractText(await response.json()));
    },
  };
}

/** Optional AI draft for teacher feedback. Falls back at the call site. */
export function createGeminiFeedbackProvider(options: GeminiOptions) {
  return {
    async draft(input: FeedbackInput): Promise<string> {
      if (!options.apiKey) throw new AiUnavailableError("AI_API_KEY is not configured");
      const model = options.model || "gemini-2.5-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(options.apiKey)}`;
      const fetchImpl = options.fetchImpl ?? fetch;
      const response = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: buildFeedbackPrompt(input) }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 260,
            responseMimeType: "text/plain",
          },
        }),
        signal: AbortSignal.timeout(options.timeoutMs ?? 4000),
      });
      if (!response.ok) throw new AiUnavailableError(`AI request failed (${response.status ?? "unknown"})`);
      const text = extractText(await response.json()).trim().slice(0, 1500);
      if (!text) throw new AiUnavailableError("AI returned an empty feedback draft");
      return text;
    },
  };
}
