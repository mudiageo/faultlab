import { observablePresetFaults } from "../faults/candidates";
import {
  parseBuilderState,
  toPreset,
  validateBuilderState,
  type BuilderState,
} from "./builder";

export type ChallengePayload = {
  v: 1;
  state: BuilderState;
  seed: string;
};

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LOOKUP = new Map([...ALPHABET].map((char, index) => [char, index]));

function encodeBase64Url(bytes: Uint8Array): string {
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index] ?? 0;
    const b = bytes[index + 1];
    const c = bytes[index + 2];
    output += ALPHABET[a >> 2]!;
    output += ALPHABET[((a & 3) << 4) | ((b ?? 0) >> 4)]!;
    output += b === undefined ? "" : ALPHABET[((b & 15) << 2) | ((c ?? 0) >> 6)]!;
    output += c === undefined ? "" : ALPHABET[c & 63]!;
  }
  return output;
}

function decodeBase64Url(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(text) || text.length % 4 === 1) {
    throw new Error("Invalid challenge token");
  }
  const bytes: number[] = [];
  for (let index = 0; index < text.length; index += 4) {
    const chunk = text.slice(index, index + 4);
    const values = [...chunk].map((char) => LOOKUP.get(char));
    if (values.some((value) => value === undefined)) throw new Error("Invalid challenge token");
    const [a = 0, b = 0, c = 0, d = 0] = values as number[];
    bytes.push((a << 2) | (b >> 4));
    if (chunk.length > 2) bytes.push(((b & 15) << 4) | (c >> 2));
    if (chunk.length > 3) bytes.push(((c & 3) << 6) | d);
  }
  return new Uint8Array(bytes);
}

/** Deterministic fault choice from a public seed; the fault itself is never encoded. */
export function challengeFaultIndex(seed: string, count: number): number {
  if (count <= 0) return 0;
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % count;
}

/**
 * Shareable link payload: circuit + seed only. A recipient cannot read the
 * hidden fault from the link, and the AI partner still never receives it.
 */
export function encodeChallenge(state: BuilderState, seed: string): string {
  if (validateBuilderState(state).length > 0) throw new Error("Fix the circuit before sharing");
  if (observablePresetFaults(toPreset(state)).length === 0) {
    throw new Error("The circuit needs at least one observable fault");
  }
  const cleanSeed = seed.trim().slice(0, 40) || "challenge";
  const payload: ChallengePayload = { v: 1, state, seed: cleanSeed };
  return encodeBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
}

export function decodeChallenge(token: string): { state: BuilderState; seed: string } | null {
  try {
    const json = new TextDecoder().decode(decodeBase64Url(token));
    const raw: unknown = JSON.parse(json);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const payload = raw as Record<string, unknown>;
    if (payload.v !== 1 || typeof payload.seed !== "string") return null;
    const state = parseBuilderState(payload.state);
    if (observablePresetFaults(toPreset(state)).length === 0) return null;
    return { state, seed: payload.seed };
  } catch {
    return null;
  }
}

export function challengeUrl(state: BuilderState, seed: string): string {
  return `/?challenge=${encodeChallenge(state, seed)}`;
}
