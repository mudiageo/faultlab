# Architecture

```
src/lib/sim/digital   event-driven, three-valued (0,1,X), per-gate delay
src/lib/sim/analog    pure-TS MNA netlist solver (ideal region; no external SPICE dependency)
src/lib/faults        apply fault to a circuit copy
src/lib/scoring       suspects, information gain, score
src/lib/circuit       types, presets, store
src/lib/views/bench3d Threlte
src/lib/views/schematic Svelte Flow
src/lib/ai            provider interface, Gemini, rule-based fallback
src/lib/db            Dexie (device), Drizzle (server)
```

No external SPICE engine is shipped, so there is no ngspice/eecircuit licence to include.
Lazy-load the 3D and analog code so the first load stays small.

## Circuit model

```ts
type Component = {
  id: string;
  type: string;
  pins: Pin[];
  params?: Record<string, number>;
  pos: { x: number; y: number };
};
type Pin = { id: string; dir: "in" | "out" | "passive"; stuck?: 0 | 1 };
type Net = { id: string; pins: string[] };
type Circuit = {
  id: string;
  version: 1;
  kind: "digital" | "analog";
  components: Component[];
  nets: Net[];
};
type Fault = {
  id: string;
  kind: "sa0" | "sa1" | "open" | "wrongGate" | "delay" | "floatGnd" | "loading";
  target: string;
  params?: Record<string, number | string>;
};
type Observation = {
  t: number;
  inputs: Record<string, number>;
  node: string;
  value: number | "X" | number[];
};
```

## Suspect counting

1. Generate every single fault valid for the circuit.
2. For each observation, simulate each remaining suspect with the same inputs (and input history, for sequential circuits).
3. Keep suspects whose value matches (analog: within tolerance).
4. Information gain = log2(before / after).
5. Best strategy (for comparison): greedy choice of (input, node) with the lowest expected remaining suspects.
   Cache results; run in a Web Worker.

## AI

Server remote function. Model name and key from env. Short timeout, per-session rate limit, structured JSON reply.
Gemini API terms bar apps likely to be used by under-18s: show an 18+ confirmation and describe the app as university-level.

## Server data

teacher, class(joinCode), student(classId, nickname, token), assignment(classId, circuit, faults, settings),
attempt(assignmentId, studentId, events JSON, score), feedback(attemptId, draft, final, sentAt).

- Server recomputes scores from the event log.
- Every teacher query is filtered by the signed-in teacher's classes.
- Teacher can delete a class and all its data.
- Live challenge: poll every few seconds.
