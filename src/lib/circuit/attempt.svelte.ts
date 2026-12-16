import type { CircuitPreset, Fault, LogicValue } from "./types";
import { observableFaults } from "../faults/candidates";
import type { ValidityOptions } from "../faults/validity";
import { applyFault } from "../faults/apply";
import { DigitalSimulator } from "../sim/digital/simulator";
import { toLogicValue } from "../sim/digital/logic";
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

  inputs = $state<Record<string, LogicValue>>({});
  observations = $state<ProbeObservation[]>([]);
  remaining = $state<Suspect[]>([]);
  remainingCounts = $state<number[]>([]);
  wrongGuesses = $state(0);
  prediction = $state<LogicValue | null>(null);
  predictionRecords = $state<PredictionRecord[]>([]);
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
    this.inputs[id] = toLogicValue(value);
  }

  toggleInput(id: string): void {
    this.setInput(id, this.inputs[id] === 1 ? 0 : 1);
  }

  /**
   * Current value at a pin, component or net with the hidden fault applied.
   * Earlier probes are replayed so latches and flip-flops keep their history.
   */
  readNode(node: string): LogicValue {
    const faulty = applyFault(this.preset.circuit, this.hiddenFault);
    const sim = new DigitalSimulator(faulty);
    let time = 0;
    for (const observation of this.observations) {
      sim.setInputs(
        Object.fromEntries(
          Object.entries(observation.inputs).map(([id, value]) => [id, toLogicValue(value)]),
        ),
        time,
      );
      time += 10;
      sim.advanceTo(time - 1);
    }
    sim.setInputs(this.inputs, time);
    sim.advanceTo(time + 9);
    return sim.read(node);
  }

  /** Last logged reading for a node, or null before it has been probed. */
  lastReading(node: string): LogicValue | null {
    for (let i = this.observations.length - 1; i >= 0; i -= 1) {
      if (this.observations[i].node === node) return this.observations[i].value as LogicValue;
    }
    return null;
  }

  /** Log one logic-probe reading and remove inconsistent suspects. */
  probe(node: string): ProbeObservation {
    const value = this.readNode(node);
    const observation: ProbeObservation = {
      t: this.probeCount * 10,
      inputs: { ...this.inputs },
      node,
      value,
    };
    this.observations.push(observation);
    this.remaining = filterSuspects(this.remaining, [observation], this.preset.circuit);
    this.remainingCounts.push(this.remaining.length);

    if (this.prediction !== null) {
      this.predictionRecords.push({ predicted: this.prediction, actual: value });
      this.prediction = null;
    }
    this.message = `Probe ${node}: ${value}. ${this.remaining.length} suspects remain.`;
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
