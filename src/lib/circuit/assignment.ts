export type AssignmentSettings = {
  probeLimit: number;
  mode: "practice" | "test";
  dueAt: string | null;
};

export type AssignmentFaultFilter = {
  kind: "sa0" | "sa1" | "open" | "wrongGate" | "delay" | "floatGnd" | "loading";
  target?: string;
};

export type AssignmentInput = {
  title: string;
  circuitId: string;
  faults: AssignmentFaultFilter[];
  settings: AssignmentSettings;
};

/** Deterministic choice from an assignment id and attempt number, never sent to the AI. */
export function selectFaultIndex(count: number, assignmentId: string, attemptNumber: number): number {
  if (count <= 0) return 0;
  let hash = 2166136261;
  const seed = `${assignmentId}:${attemptNumber}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % count;
}
