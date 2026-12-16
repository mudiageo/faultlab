import type { FaultKind } from "../circuit/types";
import { allCircuitPresets } from "../circuit/presets";
import { observablePresetFaults } from "../faults/candidates";

export type AssignmentFaultFilter = {
  kind: FaultKind;
  target?: string;
};

export type AssignmentSettings = {
  probeLimit: number;
  mode: "practice" | "test";
  dueAt: string | null;
};

export type AssignmentInput = {
  title: string;
  circuitId: string;
  faults: AssignmentFaultFilter[];
  settings: AssignmentSettings;
};

const FAULT_KINDS = new Set<FaultKind>([
  "sa0",
  "sa1",
  "open",
  "wrongGate",
  "delay",
  "floatGnd",
  "loading",
]);
const CIRCUIT_IDS = new Set(allCircuitPresets.map((preset) => preset.id));

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > max) return null;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  return trimmed;
}

/** Nicknames only: reject email-shaped values and anything resembling a name field. */
export function normalizeNickname(raw: unknown): string | null {
  const nickname = cleanText(raw, 24);
  if (!nickname || nickname.includes("@") || /\d{4}/.test(nickname)) return null;
  return nickname;
}

export function normalizeClassName(raw: unknown): string | null {
  return cleanText(raw, 60);
}

export function normalizeJoinCode(raw: unknown): string | null {
  const code = cleanText(raw, 64);
  return code ? code.toUpperCase() : null;
}

export function normalizeAssignmentInput(raw: unknown): AssignmentInput | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const title = cleanText(input.title, 80);
  const circuitId = cleanText(input.circuitId, 100);
  if (!title || !circuitId || !CIRCUIT_IDS.has(circuitId)) return null;

  if (!Array.isArray(input.faults) || input.faults.length === 0 || input.faults.length > 7) {
    return null;
  }
  const faults: AssignmentFaultFilter[] = [];
  for (const entry of input.faults) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const kind = (entry as Record<string, unknown>).kind;
    if (typeof kind !== "string" || !FAULT_KINDS.has(kind as FaultKind)) return null;
    const target = (entry as Record<string, unknown>).target;
    if (target !== undefined && (typeof target !== "string" || target.length > 100)) return null;
    faults.push({
      kind: kind as FaultKind,
      ...(typeof target === "string" && target.length > 0 ? { target } : {}),
    });
  }

  const preset = allCircuitPresets.find((entry) => entry.id === circuitId)!;
  const observable = observablePresetFaults(preset);
  const usable = observable.some((fault) =>
    faults.some((filter) =>
      filter.kind === fault.kind && (filter.target === undefined || filter.target === fault.target),
    ),
  );
  if (!usable) return null;

  if (!input.settings || typeof input.settings !== "object" || Array.isArray(input.settings)) {
    return null;
  }
  const settings = input.settings as Record<string, unknown>;
  const probeLimit = Number(settings.probeLimit);
  const mode = settings.mode;
  const dueAt = settings.dueAt;
  if (
    !Number.isInteger(probeLimit) ||
    probeLimit < 1 ||
    probeLimit > 100 ||
    (mode !== "practice" && mode !== "test") ||
    (dueAt !== null && dueAt !== undefined && (typeof dueAt !== "string" || Number.isNaN(Date.parse(dueAt))))
  ) {
    return null;
  }

  return {
    title,
    circuitId,
    faults,
    settings: { probeLimit, mode, dueAt: typeof dueAt === "string" ? dueAt : null },
  };
}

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
