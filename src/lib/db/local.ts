import Dexie, { type Table } from "dexie";
import type { AttemptEvent } from "../scoring/attemptLog";

export type StoredAttempt = {
  id?: number;
  levelId: string;
  startedAt: number;
  finishedAt?: number;
  events: AttemptEvent[];
  /** Set when this attempt belongs to a teacher assignment. */
  assignmentId?: string;
  score?: number;
  synced: boolean;
};

export type StoredProgress = {
  levelId: string;
  completed: boolean;
  bestScore: number;
  attempts: number;
  updatedAt: number;
};

/** Serialized custom circuit, kept on the device only. */
export type StoredCircuit = {
  id: string;
  label: string;
  savedAt: number;
  data: string;
};

/** Device-only store. Server sync is added with teacher features in T14. */
export class FaultLabDB extends Dexie {
  attempts!: Table<StoredAttempt, number>;
  progress!: Table<StoredProgress, string>;
  circuits!: Table<StoredCircuit, string>;

  constructor() {
    super("faultlab");
    this.version(1).stores({
      attempts: "++id, levelId, finishedAt, synced",
      progress: "levelId, completed, bestScore",
    });
    this.version(2).stores({
      attempts: "++id, levelId, finishedAt, synced",
      progress: "levelId, completed, bestScore",
      circuits: "id, savedAt",
    });
  }
}

let instance: FaultLabDB | null = null;

/** Returns null during SSR or when IndexedDB is unavailable. */
export function localDb(): FaultLabDB | null {
  if (typeof indexedDB === "undefined") return null;
  instance ??= new FaultLabDB();
  return instance;
}

export async function addAttempt(
  attempt: Omit<StoredAttempt, "id" | "synced"> & { synced?: boolean },
): Promise<number | null> {
  const db = localDb();
  return db ? db.attempts.add({ ...attempt, synced: attempt.synced ?? false }) : null;
}

export async function saveProgress(progress: StoredProgress): Promise<void> {
  await localDb()?.progress.put(progress);
}

export async function loadProgress(): Promise<StoredProgress[]> {
  return (await localDb()?.progress.toArray()) ?? [];
}

export async function unsyncedAttempts(): Promise<StoredAttempt[]> {
  return (await localDb()?.attempts.where("synced").equals(0).toArray()) ?? [];
}

export async function markAttemptSynced(id: number): Promise<void> {
  await localDb()?.attempts.update(id, { synced: true });
}

export async function saveCircuit(circuit: StoredCircuit): Promise<void> {
  await localDb()?.circuits.put(circuit);
}

export async function loadCircuits(): Promise<StoredCircuit[]> {
  return (await localDb()?.circuits.orderBy("savedAt").reverse().toArray()) ?? [];
}

export async function deleteCircuit(id: string): Promise<void> {
  await localDb()?.circuits.delete(id);
}
