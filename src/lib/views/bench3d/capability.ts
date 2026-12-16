export type FrameSample = {
  frames: number;
  elapsedMs: number;
};

/** Pure fallback decision: below `minimumFps` after a warm-up means 2D mode. */
export function shouldFallbackTo2d(sample: FrameSample, minimumFps = 24): boolean {
  if (sample.frames <= 0 || sample.elapsedMs <= 0) return false;
  return (sample.frames * 1000) / sample.elapsedMs < minimumFps;
}

/** Browser check kept separate so it can be called only in `onMount`. */
export function supportsWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") ??
        canvas.getContext("webgl") ??
        canvas.getContext("experimental-webgl"),
    );
  } catch {
    return false;
  }
}
