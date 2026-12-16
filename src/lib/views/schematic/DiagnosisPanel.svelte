<script lang="ts">
	import type { LabStore } from '#lib/circuit/labStore.svelte';
	import type { Fault } from '#lib/circuit/types';

	let { store }: { store: LabStore } = $props();

	const kindLabels: Record<Fault['kind'], string> = {
		sa0: 'Stuck-at-0',
		sa1: 'Stuck-at-1',
		open: 'Open / floating',
		wrongGate: 'Wrong gate type',
		delay: 'Delay / race',
		floatGnd: 'Floating ground',
		loading: 'Loading / impedance'
	};

	const gateOptions = ['and', 'or', 'not', 'nand', 'nor', 'xor', 'xnor'] as const;

	function kindLabel(kind: Fault['kind']): string {
		return kindLabels[kind] ?? kind;
	}

	function handlePredictionChange(event: Event): void {
		const value = (event.currentTarget as HTMLSelectElement).value;
		if (value === 'none') {
			store.setPrediction('none');
		} else if (value === '0') {
			store.setPrediction(0);
		} else if (value === '1') {
			store.setPrediction(1);
		} else if (value === 'X') {
			store.setPrediction('X');
		}
	}

	function handleTargetChange(event: Event): void {
		store.guessTarget = (event.currentTarget as HTMLSelectElement).value;
	}

	function handleKindChange(event: Event): void {
		store.guessKind = (event.currentTarget as HTMLSelectElement).value as Fault['kind'];
		if (store.guessKind !== 'wrongGate') store.guessTo = '';
	}

	function handleToChange(event: Event): void {
		store.guessTo = (event.currentTarget as HTMLSelectElement).value;
	}

	function submitGuess(event: SubmitEvent): void {
		event.preventDefault();
		store.guess();
	}
</script>

<section class="panel" aria-labelledby="diagnosis-heading">
	<h2 id="diagnosis-heading">Diagnosis</h2>

	<div class="status-grid" aria-label="Attempt status">
		<div class="status-item">
			<span class="status-label">Mode</span>
			<span class="status-value">{store.mode === 'practice' ? 'Practice' : 'Test'}</span>
		</div>
		<div class="status-item">
			<span class="status-label">Probes used</span>
			<span class="status-value">{store.probeCount}</span>
		</div>
		<div class="status-item">
			<span class="status-label">Suspects remaining</span>
			<span class="status-value">
				{#if store.mode === 'practice' || store.attempt.done}
					{store.suspectCount}
				{:else}
					Hidden until attempt ends
				{/if}
			</span>
		</div>
		<div class="status-item">
			<span class="status-label">Wrong guesses</span>
			<span class="status-value">{store.attempt.wrongGuesses}</span>
		</div>
	</div>

	<div class="block">
		<label class="field-label" for="prediction-select">Prediction before next probe (optional)</label>
		<p class="field-help">Tracked for learning, not penalised.</p>
		<select id="prediction-select" class="control" value={store.predictionChoice} onchange={handlePredictionChange}>
			<option value="none">None</option>
			<option value="0">0</option>
			<option value="1">1</option>
			<option value="X">X</option>
		</select>
	</div>

	<div class="block">
		<h3>Probe log</h3>
		<div class="log-wrap">
			{#if store.attempt.observations.length === 0}
				<p class="empty-log">No probes yet.</p>
			{:else}
				<ol class="log-list" aria-live="polite">
					{#each store.attempt.observations as obs, index (`${obs.t}-${obs.node}-${index}`)}
						<li class="log-item">
							<span class="log-t">t={obs.t}</span>
							<span class="log-main">node <strong>{obs.node}</strong> read <strong>{obs.value}</strong></span>
							<span class="log-inputs">inputs: {Object.entries(obs.inputs).map(([k, v]) => `${k}=${v}`).join(', ')}</span>
						</li>
					{/each}
				</ol>
			{/if}
		</div>
	</div>

	<form class="block diagnosis-form" onsubmit={submitGuess}>
		<h3>Submit diagnosis</h3>
		<p class="field-help">Pick the fault location and type. Identical faults count as the same answer.</p>

		<label class="field-label" for="fault-target">Fault location</label>
		<select id="fault-target" class="control" value={store.guessTarget} onchange={handleTargetChange} disabled={store.attempt.done}>
			{#each store.attempt.candidateTargets() as target (target)}
				<option value={target}>{target}</option>
			{/each}
		</select>

		<label class="field-label" for="fault-kind">Fault type</label>
		<select id="fault-kind" class="control" value={store.guessKind} onchange={handleKindChange} disabled={store.attempt.done}>
			{#each store.attempt.candidateKinds() as kind (kind)}
				<option value={kind}>{kindLabel(kind)}</option>
			{/each}
		</select>

		{#if store.needsTo}
			<label class="field-label" for="fault-to">Wrong gate behaves as (optional)</label>
			<select id="fault-to" class="control" value={store.guessTo} onchange={handleToChange} disabled={store.attempt.done}>
				<option value="">Not specified</option>
				{#each gateOptions as gate (gate)}
					<option value={gate}>{gate}</option>
				{/each}
			</select>
		{/if}

		<button type="submit" class="submit-button" disabled={!store.canGuess}>Submit diagnosis</button>
	</form>

	<div class="block message-block" aria-live="polite">
		<h3>Status</h3>
		<p class="message">{store.attempt.message}</p>
	</div>

	{#if store.attempt.done && store.score}
		<div class="block result-block" aria-label="Score result">
			<h3>Result</h3>
			<p class="score-total">Score: <strong>{store.score.total}</strong> / 100</p>
			<ul class="score-list">
				<li>Diagnosis: {store.score.breakdown.diagnosis}</li>
				<li>Information gained: {store.score.breakdown.information}</li>
				<li>Probe efficiency: {store.score.breakdown.efficiency}</li>
				<li>Wrong-guess penalty: {store.score.breakdown.wrongGuessPenalty}</li>
			</ul>
			{#if store.revealedFault}
				<div class="revealed">
					<p class="revealed-title">Revealed fault (after attempt)</p>
					<p class="revealed-detail">
						<strong>{store.revealedFault.label ?? store.revealedFault.id}</strong>
					</p>
					<p class="revealed-detail">Location: {store.revealedFault.target}</p>
					<p class="revealed-detail">Type: {kindLabel(store.revealedFault.kind)}{store.revealedFault.params?.to ? ` (behaves as ${store.revealedFault.params.to})` : ''}</p>
				</div>
			{/if}
		</div>
	{/if}
</section>

<style>
	.panel {
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
		padding: 1rem;
	}
	h2, h3 { margin: 0; color: #16342f; }
	h2 { font-size: 1.15rem; margin-bottom: 0.85rem; }
	h3 { font-size: 0.98rem; margin-bottom: 0.55rem; }
	.status-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;
	}
	.status-item {
		background: #f3f8f6;
		border: 1px solid #d8e6e0;
		border-radius: 0.7rem;
		padding: 0.7rem;
		min-width: 0;
	}
	.status-label {
		display: block;
		font-size: 0.76rem;
		color: #55706a;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		margin-bottom: 0.2rem;
	}
	.status-value {
		color: #183431;
		font-weight: 700;
		line-height: 1.35;
		word-break: break-word;
	}
	.block {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid #dce8e3;
	}
	.field-label {
		display: block;
		font-weight: 700;
		color: #1f3f3a;
		margin-bottom: 0.3rem;
		font-size: 0.92rem;
	}
	.field-help {
		margin: 0 0 0.6rem;
		color: #4b6560;
		font-size: 0.86rem;
		line-height: 1.45;
	}
	.control {
		width: 100%;
		min-height: 2.75rem;
		padding: 0.55rem 0.7rem;
		border-radius: 0.6rem;
		border: 1px solid #8aa39a;
		background: #ffffff;
		color: #173330;
		font: inherit;
	}
	.control:focus-visible,
	.submit-button:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}
	.log-wrap {
		background: #f7faf9;
		border: 1px solid #d8e6e0;
		border-radius: 0.7rem;
		padding: 0.75rem;
	}
	.empty-log { margin: 0; color: #4f6762; }
	.log-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	.log-item {
		padding: 0.6rem 0.65rem;
		background: #ffffff;
		border: 1px solid #dbe7e2;
		border-radius: 0.6rem;
		display: grid;
		gap: 0.15rem;
	}
	.log-t {
		font-size: 0.76rem;
		color: #59716c;
		font-weight: 700;
		text-transform: uppercase;
	}
	.log-main, .log-inputs { color: #23413d; line-height: 1.4; font-size: 0.9rem; word-break: break-word; }
	.log-inputs { color: #4f6762; font-size: 0.83rem; }
	.diagnosis-form { display: grid; gap: 0.2rem; }
	.diagnosis-form .field-label { margin-top: 0.55rem; }
	.submit-button {
		margin-top: 0.9rem;
		min-height: 2.85rem;
		padding: 0.7rem 1rem;
		border-radius: 0.6rem;
		border: 2px solid #145f57;
		background: #196f66;
		color: #fff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.submit-button:hover:enabled { background: #145f57; }
	.submit-button:disabled { opacity: 0.55; cursor: not-allowed; }
	.message-block .message {
		margin: 0;
		padding: 0.75rem;
		background: #f3f8f6;
		border: 1px solid #d8e6e0;
		border-radius: 0.7rem;
		color: #23413d;
		line-height: 1.5;
	}
	.result-block { background: #f2f8f5; margin-left: -1rem; margin-right: -1rem; margin-bottom: -1rem; padding: 1rem; border-bottom-left-radius: 0.9rem; border-bottom-right-radius: 0.9rem; }
	.score-total { margin: 0 0 0.6rem; color: #16342f; font-size: 1.05rem; }
	.score-list { margin: 0; padding-left: 1.1rem; color: #29423e; line-height: 1.6; }
	.revealed {
		margin-top: 0.9rem;
		padding: 0.75rem;
		background: #ffffff;
		border: 1px solid #cfe0d8;
		border-radius: 0.7rem;
	}
	.revealed-title {
		margin: 0 0 0.35rem;
		font-weight: 700;
		color: #16342f;
	}
	.revealed-detail { margin: 0.2rem 0; color: #2a433f; line-height: 1.45; }

	@media (max-width: 420px) {
		.status-grid { grid-template-columns: 1fr; }
	}
	@media (prefers-reduced-motion: reduce) {
		.submit-button { transition: none; }
	}
</style>
