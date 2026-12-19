import { LabAttempt, type DiagnosisChoice, type LabMode } from '#lib/circuit/attempt.svelte.ts';
import type { PartnerContext } from '#lib/ai/context.ts';
import type { CircuitPreset, Fault, LogicValue } from '#lib/circuit/types';
import { allCircuitPresets, c4Presets, c4RcLowPass } from '#lib/circuit/presets.ts';
import { observablePresetFaults } from '#lib/faults/candidates.ts';
import { selectFaultIndex, type AssignmentSettings } from '#lib/circuit/assignment.ts';
import {
	getLevel,
	levels,
	tutorialLevelId,
	type Level
} from '#lib/levels/levels.ts';
import {
	completedCount as countCompleted,
	isLevelUnlocked,
	nextLevel,
	recordResult,
	type LevelProgress
} from '#lib/levels/progress.ts';
import { tutorialSteps } from '#lib/levels/tutorial.ts';
import {
	analyzerNodes as buildAnalyzerNodes,
	type AnalyzerNode,
	type AnalyzerOptions,
	type AnalyzerTrace
} from '#lib/sim/digital/analyzer.ts';
import {
	scopeNodes as buildScopeNodes,
	type ScopeNode,
	type ScopeOptions,
	type ScopeTrace
} from '#lib/sim/analog/oscilloscope.ts';
import {
	addAttempt,
	loadProgress as loadStoredProgress,
	markAttemptSynced,
	saveProgress,
	unsyncedAttempts
} from '#lib/db/local.ts';
import { submitStudentAttempt } from '#lib/student.remote.ts';

function defaultTarget(attempt: LabAttempt): string {
	return attempt.candidateTargets()[0] ?? '';
}

function defaultKind(attempt: LabAttempt): Fault['kind'] {
	return attempt.candidateKinds()[0] ?? 'sa0';
}

function analogPreset(id: string): CircuitPreset {
	return c4Presets.find((preset) => preset.id === id) ?? c4RcLowPass;
}

function newScopeAttempt(id: string): LabAttempt {
	return new LabAttempt(analogPreset(id), { faultIndex: 0 });
}

function partnerValue(value: unknown): string | number {
	if (typeof value === 'boolean') return value ? 1 : 0;
	if (typeof value === 'number') return value;
	return String(value);
}

export class LabStore {
	levelId = $state(tutorialLevelId);
	progress = $state<LevelProgress>({});
	startedAt = $state(Date.now());
	tutorialStep = $state(0);
	mode = $state<LabMode>('practice');
	customPreset = $state<CircuitPreset | null>(null);
	customFaultIndex = $state(0);
	customPrompt = $state('Custom circuit: probe the outputs and diagnose the hidden fault.');
	activeAssignment = $state<{ id: string; title: string; circuitId: string; settings: AssignmentSettings; liveSessionId?: string; liveCode?: string } | null>(null);
	assignmentSubmitted = $state(false);
	assignmentSubmitError = $state('');
	attempt = $state<LabAttempt>(
		new LabAttempt(levels[0]!.preset, {
			mode: 'practice',
			faultIndex: levels[0]!.faultIndex
		})
	);
	selectedNode = $state<string | null>(null);
	predictionChoice = $state<'none' | LogicValue | number | string>('none');
	guessTarget = $state('');
	guessKind = $state<Fault['kind']>('sa0');
	guessTo = $state('');
	scopePresetId = $state(c4RcLowPass.id);
	scopeFrequency = $state(1_000);
	scopeAmplitude = $state(1);
	scopeVoltsPerDiv = $state(1);
	scopeTimePerDiv = $state(0.002);
	scopeDuration = $state(0.01);
	private scopeAttempt = $state(newScopeAttempt(c4RcLowPass.id));

	level = $derived(
		this.customPreset
			? ({
					id: `custom:${this.customPreset.id}`,
					title: this.customPreset.label,
					preset: this.customPreset,
					faultIndex: this.customFaultIndex,
					prompt: this.customPrompt,
					skills: ['custom'],
				} satisfies Level)
			: (getLevel(this.levelId) ?? levels[0]!)
	);
	unlockedLevelIds = $derived.by(() =>
		levels
			.filter((level) => isLevelUnlocked(levels, this.progress, level.id))
			.map((level) => level.id)
	);
	completedCount = $derived(countCompleted(levels, this.progress));
	progressSummary = $derived.by(() => ({
		completed: countCompleted(levels, this.progress),
		total: levels.length,
		next: nextLevel(levels, this.progress)
	}));
	tutorialStepData = $derived(tutorialSteps[this.tutorialStep] ?? tutorialSteps[0]!);
	scopePreset = $derived(analogPreset(this.scopePresetId));
	tutorialStepCount = $derived(tutorialSteps.length);
	suspectCount = $derived(this.attempt.suspectCount);
	probeCount = $derived(this.attempt.probeCount);
	score = $derived(this.attempt.done ? this.attempt.score() : null);
	revealedFault = $derived(this.attempt.reveal());
	canGuess = $derived(!this.attempt.done && this.guessTarget.length > 0);
	needsTo = $derived(this.guessKind === 'wrongGate');
	probeLimit = $derived(this.activeAssignment?.settings.probeLimit ?? this.level.probeLimit ?? null);
	canProbe = $derived(!this.attempt.done && !!this.selectedNode && (this.probeLimit === null || this.attempt.probeCount < this.probeLimit));
	isAnalogCircuit = $derived(this.attempt.preset.circuit.kind === 'analog');

	constructor() {
		this.start();
		if (typeof window !== 'undefined') {
			void this.loadProgress();
		}
	}

	async loadProgress(): Promise<void> {
		try {
			const stored = await loadStoredProgress();
			const loaded: LevelProgress = {};
			for (const entry of stored) {
				loaded[entry.levelId] = {
					completed: entry.completed,
					bestScore: entry.bestScore,
					attempts: entry.attempts,
					updatedAt: entry.updatedAt
				};
			}
			const merged: LevelProgress = { ...loaded };
			for (const [id, current] of Object.entries(this.progress)) {
				const previous = merged[id];
				merged[id] = previous
					? {
							completed: previous.completed || current.completed,
							bestScore: Math.max(previous.bestScore, current.bestScore),
							attempts: Math.max(previous.attempts, current.attempts),
							updatedAt: Math.max(previous.updatedAt, current.updatedAt)
						}
					: current;
			}
			this.progress = merged;
		} catch {
			// Device storage is optional; the lab still works in memory.
		}
	}

	start(): void {
		this.startedAt = Date.now();
		this.applyAttempt(
			new LabAttempt(this.level.preset, {
				mode: this.mode,
				faultIndex: this.level.faultIndex
			})
		);
	}

	selectLevel(id: string): void {
		const level: Level | undefined = getLevel(id);
		if (!level || !this.unlockedLevelIds.includes(id)) return;
		this.activeAssignment = null;
		this.customPreset = null;
		this.levelId = id;
		this.start();
	}

	/** Run a custom or challenge circuit without changing level progress. */
	startCustom(preset: CircuitPreset, faultIndex: number, prompt?: string): void {
		this.activeAssignment = null;
		this.customPreset = preset;
		this.customFaultIndex = Number.isInteger(faultIndex) && faultIndex >= 0 ? faultIndex : 0;
		this.customPrompt = prompt?.trim().slice(0, 160) || 'Custom circuit: probe the outputs and diagnose the hidden fault.';
		this.levelId = `custom:${preset.id}`;
		this.start();
	}

	leaveCustom(): void {
		this.customPreset = null;
		this.activeAssignment = null;
		this.levelId = tutorialLevelId;
		this.start();
	}

	/** Run a teacher assignment in the lab. Hidden fault is chosen deterministically server-compatible. */
	startAssignment(input: { id: string; title: string; circuitId: string; settings: AssignmentSettings; faults?: Array<{ kind: Fault['kind']; target?: string }>; liveSessionId?: string; liveCode?: string }, attemptNumber = 1): void {
		const preset = allCircuitPresets.find((entry) => entry.id === input.circuitId);
		if (!preset) throw new Error('Assignment circuit is not available');
		const candidates = observablePresetFaults(preset);
		const allowed = input.faults && input.faults.length > 0
			? candidates.filter((fault) => input.faults!.some((f) => f.kind === fault.kind && (f.target === undefined || f.target === fault.target)))
			: candidates;
		const usable = allowed.length > 0 ? allowed : candidates;
		if (usable.length === 0) throw new Error('Assignment circuit has no observable faults');
		const chosen = usable[selectFaultIndex(usable.length, input.id, attemptNumber)]!;
		const faultIndex = Math.max(0, candidates.findIndex((fault) => fault.kind === chosen.kind && fault.target === chosen.target && (fault.params?.to ?? '') === (chosen.params?.to ?? '')));
		this.activeAssignment = { id: input.id, title: input.title, circuitId: input.circuitId, settings: input.settings, liveSessionId: input.liveSessionId, liveCode: input.liveCode };
		this.assignmentSubmitted = false;
		this.assignmentSubmitError = '';
		this.customPreset = preset;
		this.customFaultIndex = faultIndex;
		this.customPrompt = `Assignment: ${input.title}. Probe the circuit and diagnose the fault.`;
		this.mode = input.settings.mode;
		this.levelId = `assignment:${input.id}`;
		this.start();
	}

	leaveAssignment(): void {
		this.activeAssignment = null;
		this.assignmentSubmitted = false;
		this.assignmentSubmitError = '';
		this.customPreset = null;
		this.levelId = tutorialLevelId;
		this.start();
	}

	setMode(mode: LabMode): void {
		this.mode = mode;
		this.start();
	}

	previousTutorialStep(): void {
		this.tutorialStep = Math.max(0, this.tutorialStep - 1);
	}

	nextTutorialStep(): void {
		this.tutorialStep = Math.min(this.tutorialStepCount - 1, this.tutorialStep + 1);
	}

	toggleInput(id: string): void {
		this.attempt.toggleInput(id);
	}

	selectNode(node: string): void {
		this.selectedNode = node;
	}

	probe(): void {
		if (!this.selectedNode || this.attempt.done) return;
		if (this.probeLimit !== null && this.attempt.probeCount >= this.probeLimit) {
			this.attempt.message = `Probe limit reached (${this.probeLimit}). Make your diagnosis.`;
			return;
		}
		this.logProbe(this.selectedNode);
	}

	probeAt(node: string, time: number): void {
		if (!node || this.attempt.done) return;
		if (this.probeLimit !== null && this.attempt.probeCount >= this.probeLimit) {
			this.attempt.message = `Probe limit reached (${this.probeLimit}). Make your diagnosis.`;
			return;
		}
		this.logProbe(node, time);
	}

	analyzerNodes(): AnalyzerNode[] {
		return buildAnalyzerNodes(this.attempt.preset.circuit);
	}

	analyzerTrace(nodes: AnalyzerNode[], options?: AnalyzerOptions): AnalyzerTrace {
		return this.attempt.analyzerTrace(nodes, options);
	}

	inputsAt(time: number): Record<string, LogicValue | number> {
		return this.attempt.inputsAt(time);
	}

	setPrediction(value: 'none' | LogicValue | number | string): void {
		this.predictionChoice = value;
	}

	scopeNodeOptions(): ScopeNode[] {
		return buildScopeNodes(this.scopePreset.circuit);
	}

	scopeInputs(): Record<string, number> {
		return Object.fromEntries(this.scopePreset.inputs.map((id) => [id, this.scopeAmplitude]));
	}

	selectScopePreset(id: string): void {
		const preset = analogPreset(id);
		if (preset.id !== id) return;
		this.scopePresetId = id;
		this.scopeAttempt = newScopeAttempt(id);
	}

	setScopeFrequency(hertz: number): void {
		if (Number.isFinite(hertz) && hertz >= 0) this.scopeFrequency = hertz;
	}

	setScopeAmplitude(volts: number): void {
		if (!Number.isFinite(volts)) return;
		this.scopeAmplitude = volts;
		for (const id of this.scopePreset.inputs) this.scopeAttempt.setInput(id, volts);
	}

	setScopeVoltsPerDiv(volts: number): void {
		if (Number.isFinite(volts) && volts > 0) this.scopeVoltsPerDiv = volts;
	}

	setScopeTimePerDiv(seconds: number): void {
		if (Number.isFinite(seconds) && seconds > 0) this.scopeTimePerDiv = seconds;
	}

	scopeTrace(nodes: ScopeNode[], options?: ScopeOptions): ScopeTrace {
		return this.scopeAttempt.scopeTrace(nodes, this.scopeInputs(), {
			frequency: this.scopeFrequency,
			duration: this.scopeDuration,
			step: this.scopeTimePerDiv / 20,
			voltsPerDiv: this.scopeVoltsPerDiv,
			timePerDiv: this.scopeTimePerDiv,
			...options
		});
	}

	/**
	 * Allowlisted, plain context for the AI lab partner. NEVER include
	 * hiddenFault, suspects, candidate fault details, or any answer field.
	 * Built only from level id/prompt, mode, logged observations, suspect
	 * counts, completion state, score (when done) and prediction rate.
	 */
	partnerContext(): PartnerContext {
		const done = this.attempt.done;
		return {
			levelId: this.levelId,
			prompt: this.level.prompt,
			mode: this.mode,
			observations: this.attempt.observations.map((observation) => ({
				...(observation.t === undefined ? {} : { t: observation.t }),
				node: observation.node,
				value: partnerValue(observation.value),
				inputs: Object.fromEntries(
					Object.entries(observation.inputs).map(([id, value]) => [id, partnerValue(value)])
				)
			})),
			suspectCounts: [this.attempt.initialSuspectCount, ...this.attempt.remainingCounts],
			done,
			...(done ? { score: this.attempt.score().total } : {}),
			predictionRate: this.attempt.predictionRate() * 100
		};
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
		if (this.attempt.done) {
			void this.persistResult(this.attempt, this.levelId, this.startedAt, !this.customPreset);
			if (this.activeAssignment) void this.submitAssignmentResult();
		}
	}

	async submitAssignmentResult(): Promise<void> {
		if (!this.activeAssignment || !this.attempt.done || this.assignmentSubmitted) return;
		this.assignmentSubmitError = '';
		try {
			await submitStudentAttempt({
				assignmentId: this.activeAssignment.id,
				events: this.attempt.eventLog(),
				liveSessionId: this.activeAssignment.liveSessionId,
			});
			this.assignmentSubmitted = true;
			this.attempt.message += ' Result submitted to your teacher.';
			await this.flushPendingSubmissions();
		} catch (error) {
			const localId = await addAttempt({
				levelId: this.levelId,
				startedAt: this.startedAt,
				finishedAt: Date.now(),
				events: this.attempt.eventLog(),
				assignmentId: this.activeAssignment.id,
				score: this.attempt.score().total,
				synced: false,
			});
			this.assignmentSubmitError = error instanceof Error ? error.message : 'Could not submit result.';
			this.attempt.message += localId
				? ' Submission saved on this device and will retry when online.'
				: ' Submission failed and could not be saved on this device.';
		}
	}

	async flushPendingSubmissions(): Promise<number> {
		const pending = await unsyncedAttempts();
		let sent = 0;
		for (const item of pending) {
			if (!item.assignmentId || item.id === undefined) continue;
			try {
				await submitStudentAttempt({ assignmentId: item.assignmentId, events: item.events });
				await markAttemptSynced(item.id);
				sent += 1;
			} catch {
				// Keep unsynced; next online attempt will retry.
			}
		}
		return sent;
	}

	reset(): void {
		this.start();
	}

	private logProbe(node: string, time?: number): void {
		this.attempt.prediction = this.predictionChoice === 'none' ? null : this.predictionChoice;
		this.attempt.probe(node, time);
		this.predictionChoice = 'none';
	}

	private applyAttempt(attempt: LabAttempt): void {
		this.attempt = attempt;
		this.selectedNode = null;
		this.predictionChoice = 'none';
		this.guessTarget = defaultTarget(attempt);
		this.guessKind = defaultKind(attempt);
		this.guessTo = '';
	}

	private async persistResult(
		attempt: LabAttempt,
		levelId: string,
		startedAt: number,
		recordProgress = true
	): Promise<void> {
		const score = attempt.score().total;
		const finishedAt = Date.now();
		const events = attempt.eventLog();
		let storageFailed = false;

		try {
			if (this.activeAssignment) {
				// Assignment attempts are submitted to the server when complete.
			} else {
				await addAttempt({ levelId, startedAt, finishedAt, events, score });
			}
		} catch {
			storageFailed = true;
		}

		if (!recordProgress) {
			if (storageFailed) {
				attempt.message += ' Progress could not be saved on this device.';
			}
			return;
		}

		this.progress = recordResult(this.progress, levelId, score, finishedAt);
		const entry = this.progress[levelId];
		if (entry) {
			try {
				await saveProgress({ levelId, ...entry });
			} catch {
				storageFailed = true;
			}
		}

		if (storageFailed) {
			attempt.message += ' Progress could not be saved on this device.';
		}
	}
}
