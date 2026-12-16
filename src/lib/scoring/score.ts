export type ScoreInput = {
  /** Suspect groups at level start, before any probes. */
  initialSuspects: number;
  /** Suspect counts after each probe, in order. */
  remainingAfterProbes: number[];
  /** Greedy benchmark probe count from `bestStrategy`. */
  bestProbeCount: number;
  /** Number of probes the student actually made. */
  probeCount: number;
  correctDiagnosis: boolean;
  /** Number of wrong location/type guesses, including wrong final answers. */
  wrongGuesses?: number;
  /** Predictions are tracked but never change the score (spec S5). */
  predictions?: unknown[];
};

export type ScoreBreakdown = {
  diagnosis: number;
  information: number;
  efficiency: number;
  wrongGuessPenalty: number;
};

export type ScoreResult = {
  total: number;
  breakdown: ScoreBreakdown;
  maxTotal: 100;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Bits of uncertainty removed by one probe. */
export function informationGain(before: number, after: number): number {
  if (before <= 0 || after <= 0 || after > before) return 0;
  return Math.log2(before / after);
}

/**
 * Score out of 100: 50 diagnosis, 30 information, 20 probe efficiency,
 * -10 per wrong guess. Predictions are ignored by design.
 */
export function scoreAttempt(input: ScoreInput): ScoreResult {
  const initial = Math.max(0, input.initialSuspects);
  const wrongGuesses = Math.max(0, input.wrongGuesses ?? 0);
  const counts = [initial, ...input.remainingAfterProbes.map((n) => Math.max(0, n))];
  const totalGain = counts.slice(1).reduce((sum, after, i) => sum + informationGain(counts[i], after), 0);
  const maxGain = initial > 1 ? Math.log2(initial) : 0;

  // A level with one suspect has no uncertainty to remove; full marks there.
  const information = initial <= 1 ? 30 : clamp((totalGain / maxGain) * 30, 0, 30);

  const best = Math.max(0, input.bestProbeCount);
  const actual = Math.max(0, input.probeCount);
  const efficiency = best === 0 ? (actual === 0 ? 20 : 0) : clamp((best / actual) * 20, 0, 20);

  const diagnosis = input.correctDiagnosis ? 50 : 0;
  const wrongGuessPenalty = wrongGuesses * 10;
  const total = clamp(
    Math.round(diagnosis + information + efficiency - wrongGuessPenalty),
    0,
    100,
  );

  return {
    total,
    breakdown: {
      diagnosis,
      information: round1(information),
      efficiency: round1(efficiency),
      wrongGuessPenalty,
    },
    maxTotal: 100,
  };
}

export type PredictionRecord = { predicted: string | number; actual: string | number };

/** Accuracy reporting for prediction mode; never fed into `scoreAttempt`. */
export function predictionAccuracy(records: PredictionRecord[]): number {
  if (records.length === 0) return 0;
  const correct = records.filter((record) => record.predicted === record.actual).length;
  return correct / records.length;
}
