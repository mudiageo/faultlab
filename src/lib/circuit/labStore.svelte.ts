import { LabAttempt, type DiagnosisChoice, type LabMode } from '#lib/circuit/attempt.svelte.ts';
import type { CircuitPreset, Fault, LogicValue } from '#lib/circuit/types';
import { c1GatePresets, c2HalfAdder } from '#lib/circuit/presets';

export const labPresets: CircuitPreset[] = [...c1GatePresets, c2HalfAdder];

function defaultTarget(attempt: LabAttempt): string {
	return attempt.candidateTargets()[0] ?? '';
}

function defaultKind(attempt: LabAttempt): Fault['kind'] {
	return attempt.candidateKinds()[0] ?? 'sa0';
}

export class LabStore {
	presetId = $state(labPresets[0].id);
	mode = $state<LabMode>('practice');
	attempt = $state<LabAttempt>(new LabAttempt(labPresets[0], { mode: 'practice' }));
	selectedNode = $state<string | null>(null);
	predictionChoice = $state<'none' | LogicValue>('none');
	guessTarget = $state('');
	guessKind = $state<Fault['kind']>('sa0');
	guessTo = $state('');

	preset = $derived.by(() => labPresets.find((preset) => preset.id === this.presetId) ?? labPresets[0]);
	suspectCount = $derived(this.attempt.suspectCount);
	probeCount = $derived(this.attempt.probeCount);
	score = $derived(this.attempt.done ? this.attempt.score() : null);
	revealedFault = $derived(this.attempt.reveal());
	canGuess = $derived(!this.attempt.done && this.guessTarget.length > 0);
	needsTo = $derived(this.guessKind === 'wrongGate');

	constructor() {
		this.start();
	}

	start(): void {
		const preset = this.preset;
		this.attempt = new LabAttempt(preset, { mode: this.mode });
		this.selectedNode = null;
		this.predictionChoice = 'none';
		this.guessTarget = defaultTarget(this.attempt);
		this.guessKind = defaultKind(this.attempt);
		this.guessTo = '';
	}

	selectPreset(id: string): void {
		if (!labPresets.some((preset) => preset.id === id)) return;
		this.presetId = id;
		this.start();
	}

	setMode(mode: LabMode): void {
		this.mode = mode;
		this.start();
	}

	toggleInput(id: string): void {
		this.attempt.toggleInput(id);
	}

	selectNode(node: string): void {
		this.selectedNode = node;
	}

	probe(): void {
		if (!this.selectedNode || this.attempt.done) return;
		this.attempt.prediction = this.predictionChoice === 'none' ? null : this.predictionChoice;
		this.attempt.probe(this.selectedNode);
		this.predictionChoice = 'none';
	}

	setPrediction(value: 'none' | LogicValue): void {
		this.predictionChoice = value;
	}

	guess(): void {
		if (!this.canGuess) return;
		const choice: DiagnosisChoice = {
			target: this.guessTarget,
			kind: this.guessKind
		};
		if (this.guessKind === 'wrongGate' && this.guessTo) {
			choice.to = this.guessTo;
		}
		this.attempt.guess(choice);
	}

	reset(): void {
		this.start();
	}
}
