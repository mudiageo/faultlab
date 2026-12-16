export type PartnerObservation = {
  t?: number;
  node: string;
  value: string | number;
  inputs: Record<string, string | number>;
};

/** Allowlisted context sent to the server/AI. It has no answer field. */
export type PartnerContext = {
  levelId: string;
  prompt: string;
  mode: "practice" | "test";
  observations: PartnerObservation[];
  suspectCounts: number[];
  done: boolean;
  score?: number;
  predictionRate?: number;
};

const text = (value: unknown, max = 500) =>
  typeof value === "string" ? value.slice(0, max) : "";

const smallNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(1000, Math.max(0, Math.round(value)))
    : undefined;

const valueText = (value: unknown): string | number | null => {
  if (typeof value === "string") return text(value, 20);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  return null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Removes everything not explicitly allowed, including any hidden fault field. */
export function sanitizeContext(raw: unknown): PartnerContext {
  const input = isRecord(raw) ? raw : {};
  const observations: PartnerObservation[] = Array.isArray(input.observations)
    ? input.observations.slice(0, 20).flatMap((entry) => {
        if (!isRecord(entry)) return [];
        const node = text(entry.node, 80);
        const value = valueText(entry.value);
        if (!node || value === null) return [];
        const inputs: Record<string, string | number> = {};
        if (isRecord(entry.inputs)) {
          for (const [key, item] of Object.entries(entry.inputs).slice(0, 12)) {
            const parsed = valueText(item);
            if (parsed !== null) inputs[text(key, 80)] = parsed;
          }
        }
        return [{ node, value, inputs }];
      })
    : [];
  const suspectCounts = Array.isArray(input.suspectCounts)
    ? input.suspectCounts.slice(0, 20).flatMap((count) => {
        const parsed = smallNumber(count);
        return parsed === undefined ? [] : [parsed];
      })
    : [];
  const score = smallNumber(input.score);
  const predictionRate = smallNumber(input.predictionRate);

  return {
    levelId: text(input.levelId, 80) || "unknown",
    prompt: text(input.prompt),
    mode: input.mode === "test" ? "test" : "practice",
    observations,
    suspectCounts,
    done: input.done === true,
    ...(score === undefined ? {} : { score }),
    ...(predictionRate === undefined ? {} : { predictionRate }),
  };
}
