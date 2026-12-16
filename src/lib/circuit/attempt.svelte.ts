import type { CircuitPreset, Fault, LogicValue } from "./types";
import { observableFaults } from "../faults/candidates";
import type { ValidityOptions } from "../faults/validity";
import { applyFault } from "../faults/apply";
import { analogNodeValue } from "../faults/analogValidity";
import {
  buildScopeTrace,
  type ScopeNode,
  type ScopeOptions,
  type ScopeTrace,
} from "../sim/analog/oscilloscope";
import { DigitalSimulator, type DigitalChange } from "../sim/digital/simulator";
import { toLogicValue } from "../sim/digital/logic";
import {
  buildAnalyzerTrace,
  inputsAtTime,
  type AnalyzerNode,
  type AnalyzerOptions,
  type AnalyzerTrace,
} from "../sim/digital/analyzer";
import {
  createSuspects,
  filterSuspects,
  type ProbeObservation,
  type Suspect,
} from "../scoring/suspects";
import { bestStrategy } from "../scoring/strategy";
import {
  predictionAccuracy,
  scoreAttempt,
  type PredictionRecord,
  type ScoreResult,
} from "../scoring/score";
import type { AttemptEvent } from "../scoring/attemptLog";

export type LabMode = "practice" | "test";

export type DiagnosisChoice = {
  target: string;
  kind: Fault["kind"];
  to?: string;
};

export type AttemptOptions = {
  mode?: LabMode;
  /** Deterministic hidden-fault index, useful for tests and tutorials. */
  faultIndex?: number;
  strategyOptions?: ValidityOptions;
};

/**
 * One student attempt. The mutable fields are `$state` so class method calls
 * update the views; simulation and scoring stay in the pure modules.
 */
export class LabAttempt {
  readonly preset: CircuitPreset;
  readonly mode: LabMode;
  readonly hiddenFault: Fault;
  readonly suspects: Suspect[];
  readonly initialSuspectCount: number;
  readonly bestProbeCount: number;
  readonly probeGap = 10;

  inputs = $state<Record<string, LogicValue | number>>({});
  observations = $state<ProbeObservation[]>([]);
  remaining = $state<Suspect[]>([]);
  remainingCounts = $state<number[]>([]);
  wrongGuesses = $state(0);
  prediction = $state<LogicValue | number | string | null>(null);
  predictionRecords = $state<PredictionRecord[]>([]);
  guesses = $state<Array<DiagnosisChoice & { correct: boolean }>>([]);
  diagnosis = $state<DiagnosisChoice | null>(null);
  done = $state(false);
  message = $state("Set the switches, choose a node, then probe.");

  constructor(preset: CircuitPreset, options: AttemptOptions = {}) {
    this.preset = preset;
    this.mode = options.mode ?? "practice";
    this.inputs = Object.fromEntries(preset.inputs.map((id) => [id, 0 as LogicValue]));

    const faults = observableFaults(preset.circuit, preset.inputs, preset.outputs);
    if (faults.length === 0) throw new Error(`Preset ${preset.id} has no observable faults`);
    const index = ((options.faultIndex ?? 0) % faults.length + faults.length) % faults.length;
    this.hiddenFault = faults[index];

    this.suspects = createSuspects(preset.circuit, faults, preset.inputs, preset.outputs);
    this.initialSuspectCount = this.suspects.length;
    this.remaining = [...this.suspects];

    const strategy = bestStrategy(
      this.suspects,
      preset.circuit,
      preset.inputs,
      preset.outputs,
      options.strategyOptions ?? { maxPatterns: 64 },
    );
    this.bestProbeCount = strategy.probeCount;
  }

  get probeCount(): number {
    return this.observations.length;
  }

  get suspectCount(): number {
    return this.remaining.length;
  }

  setInput(id: string, value: LogicValue | number | boolean): void {
    if (this.preset.circuit.kind === "analog") {
      const voltage = typeof value === "boolean" ? (value ? 1 : 0) : Number(value);
      this.inputs[id] = Number.isFinite(voltage) ? voltage : 0;
      return;
    }
    this.inputs[id] = toLogicValue(value);
  }

  toggleInput(id: string): void {
    this.setInput(id, this.inputs[id] === 1 ? 0 : 1);
  }

  private analogInputs(values: Record<string, LogicValue | number>): Record<string, number> {
    return Object.fromEntries(
      Object.entries(values).map(([id, value]) => [
        id,
        typeof value === "boolean" ? (value ? 1 : 0) : Number(value) || 0,
      ]),
    );
  }

  /** Next sample time used by the logic probe and analyzer. */
  get currentTime(): number {
    return (
      this.observations.reduce((latest, observation) => Math.max(latest, observation.t ?? 0), 0) +
      this.probeGap
    );
  }

  /** Switch values at the start, each logged probe, and the current time. */
  private inputHistory(): DigitalChange[] {
    const changes: DigitalChange[] = [
      {
        t: 0,
        inputs: Object.fromEntries(
          Object.entries(this.inputs).map(([id, value]) => [id, toLogicValue(value)]),
        ),
      },
      ...this.observations.map((observation, index) => ({
        t: observation.t ?? index * this.probeGap,
        inputs: Object.fromEntries(
          Object.entries(observation.inputs).map(([id, value]) => [id, toLogicValue(value)]),
        ),
      })),
      {
        t: this.currentTime,
        inputs: Object.fromEntries(
          Object.entries(this.inputs).map(([id, value]) => [id, toLogicValue(value)]),
        ),
      },
    ];
    return changes.sort((a, b) => a.t - b.t);
  }

  /** Input values in force at a given time (analog sources are steady here). */
  inputsAt(time: number): Record<string, LogicValue | number> {
    if (this.preset.circuit.kind === "analog") return { ...this.inputs };
    const defaults = Object.fromEntries(
      this.preset.inputs.map((id) => [id, 0 as LogicValue]),
    );
    const values = inputsAtTime(this.inputHistory(), time, defaults);
    return Object.fromEntries(
      Object.entries(values).map(([id, value]) => [id, toLogicValue(value)]),
    );
  }

  /** Value at a node with the hidden fault applied, replaying probe history. */
  readNode(
    node: string,
    time = this.currentTime,
    inputs = this.inputsAt(time),
  ): LogicValue | number {
    const faulty = applyFault(this.preset.circuit, this.hiddenFault);
    if (this.preset.circuit.kind === "analog") {
      return analogNodeValue(faulty, node, this.analogInputs(inputs), { time });
    }
    const sim = new DigitalSimulator(faulty);
    for (const change of this.inputHistory()) {
      if (change.t > time) break;
      sim.setInputs(change.inputs, change.t);
    }
    sim.setInputs(inputs, time);
    sim.advanceTo(time);
    return sim.read(node);
  }

  /** Timed samples for the analyzer; hidden fault stays inside the simulation. */
  analyzerTrace(nodes: AnalyzerNode[], options?: AnalyzerOptions): AnalyzerTrace {
    if (this.preset.circuit.kind === "analog") {
      throw new Error("Use the oscilloscope for analog circuits");
    }
    return buildAnalyzerTrace(
      applyFault(this.preset.circuit, this.hiddenFault),
      this.inputHistory(),
      nodes,
      options,
    );
  }

  /** Oscilloscope samples with the hidden fault kept inside the simulator. */
  scopeTrace(
    nodes: ScopeNode[],
    inputs: Record<string, number> = {},
    options?: ScopeOptions,
  ): ScopeTrace {
    return buildScopeTrace(
      applyFault(this.preset.circuit, this.hiddenFault),
      nodes,
      inputs,
      options,
    );
  }

  /** Last logged reading for a node, or null before it has been probed. */
  lastReading(node: string): LogicValue | number | null {
    for (let i = this.observations.length - 1; i >= 0; i -= 1) {
      const value = this.observations[i].value;
      if (this.observations[i].node === node) {
        return Array.isArray(value) ? null : (value as LogicValue | number);
      }
    }
    return null;
  }

  /** Log one logic-probe reading and remove inconsistent suspects. */
  probe(node: string, time?: number): ProbeObservation {
    const at = time ?? this.currentTime;
    const inputs = this.inputsAt(at);
    const value = this.readNode(node, at, inputs);
    const observation: ProbeObservation = { t: at, inputs, node, value };
    this.observations.push(observation);
    this.observations = [...this.observations].sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
    this.remaining = filterSuspects(this.suspects, this.observations, this.preset.circuit);
    this.remainingCounts.push(this.remaining.length);

    if (this.prediction !== null) {
      this.predictionRecords.push({ predicted: this.prediction, actual: value });
      this.prediction = null;
    }
    this.message = `Probe ${node} at t=${at}: ${value}. ${this.remaining.length} suspects remain.`;
    return observation;
  }

  /** Guess a location and fault type. Identical answers are accepted. */
  guess(choice: DiagnosisChoice): boolean {
    const trueGroup = this.suspects.find((suspect) =>
      suspect.faults.some((fault) => fault.id === this.hiddenFault.id),
    );
    const correct =
      trueGroup?.faults.some(
        (fault) =>
          fault.target === choice.target &&
          fault.kind === choice.kind &&
          (choice.to === undefined || fault.params?.to === choice.to),
      ) ?? false;

    this.guesses.push({ ...choice, correct });

    if (correct) {
      this.done = true;
      this.diagnosis = choice;
      this.message = "Correct diagnosis. Attempt complete.";
    } else {
      this.wrongGuesses += 1;
      this.message = "Not quite. That answer does not match the observations.";
    }
    return correct;
  }

  /** Hidden fault is only revealed after a finished attempt. */
  reveal(): Fault | null {
    return this.done ? this.hiddenFault : null;
  }

  /** Serializable event log used by offline storage and server-side scoring. */
  eventLog(): AttemptEvent[] {
    const events: AttemptEvent[] = [
      {
        type: "start",
        t: 0,
        circuitId: this.preset.circuit.id,
        mode: this.mode,
        initialSuspects: this.initialSuspectCount,
        bestProbeCount: this.bestProbeCount,
      },
    ];
    const observations = $state.snapshot(this.observations);
    const guesses = $state.snapshot(this.guesses);

    observations.forEach((observation, index) => {
      events.push({
        type: "probe",
        t: observation.t ?? index * this.probeGap,
        node: observation.node,
        inputs: observation.inputs,
        value: observation.value,
        remaining: this.remainingCounts[index] ?? this.remaining.length,
      });
    });

    guesses.forEach((guess, index) => {
      events.push({
        type: "guess",
        t: (observations.at(-1)?.t ?? 0) + index + 1,
        target: guess.target,
        kind: guess.kind,
        ...(guess.to === undefined ? {} : { to: guess.to }),
        correct: guess.correct,
      });
    });

    events.push({ type: "complete", t: this.currentTime, correct: this.done });
    return events;
  }

  score(): ScoreResult {
    return scoreAttempt({
      initialSuspects: this.initialSuspectCount,
      remainingAfterProbes: this.remainingCounts,
      bestProbeCount: this.bestProbeCount,
      probeCount: this.probeCount,
      correctDiagnosis: this.done,
      wrongGuesses: this.wrongGuesses,
    });
  }

  predictionRate(): number {
    return predictionAccuracy(this.predictionRecords);
  }

  /** Unique selectable locations from the observable candidate faults. */
  candidateTargets(): string[] {
    return this.suspects
      .flatMap((suspect) => suspect.faults.map((fault) => fault.target))
      .filter((target, index, targets) => targets.indexOf(target) === index)
      .sort();
  }

  /** Fault types available in this level. */
  candidateKinds(): Fault["kind"][] {
    return this.suspects
      .flatMap((suspect) => suspect.faults.map((fault) => fault.kind))
      .filter((kind, index, kinds) => kinds.indexOf(kind) === index);
  }
}
