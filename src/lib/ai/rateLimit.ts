/** Tiny in-process limiter; resets naturally when the server restarts. */
export function allowRequest(
  hits: Map<string, number[]>,
  key: string,
  now: number,
  limit = 5,
  windowMs = 60_000,
): boolean {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
