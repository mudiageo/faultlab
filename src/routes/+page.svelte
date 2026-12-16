<script lang="ts">
	import { onMount } from 'svelte';
	import { LabStore } from '#lib/circuit/labStore.svelte';
	import { levels } from '#lib/levels/levels.ts';
	import { flags } from '#lib/flags';
	import { AGE_GATE_KEY, isAgeConfirmed } from '#lib/ai/ageGate.ts';
	import SchematicView from '#lib/views/schematic/SchematicView.svelte';
	import DiagnosisPanel from '#lib/views/schematic/DiagnosisPanel.svelte';
	import AgeGate from '#lib/views/ai/AgeGate.svelte';
	import AiPartnerPanel from '#lib/views/ai/AiPartnerPanel.svelte';

	const store = new LabStore();
	let ageConfirmed = $state(false);

	onMount(() => {
		try {
			ageConfirmed = isAgeConfirmed(localStorage.getItem(AGE_GATE_KEY));
		} catch {
			ageConfirmed = false;
		}
	});

	function confirmAge(): void {
		try {
			localStorage.setItem(AGE_GATE_KEY, '18+');
		} catch {
			// Storage is optional; the confirmation still applies for this session.
		}
		ageConfirmed = true;
	}

	function handleLevelChange(event: Event): void {
		store.selectLevel((event.currentTarget as HTMLSelectElement).value);
	}

	function handleModeChange(event: Event): void {
		const value = (event.currentTarget as HTMLSelectElement).value;
		if (value === 'practice' || value === 'test') store.setMode(value);
	}
</script>

<svelte:head>
	<title>FaultLab — 2D lab</title>
</svelte:head>

<main class="app-shell">
	<header class="hero">
		<p class="eyebrow">Digital fault-finding lab</p>
		<h1>FaultLab</h1>
		<p class="lede">Probe the circuit, narrow the suspects, and diagnose the hidden fault.</p>
	</header>

	<section class="controls" aria-label="Lab controls">
		<div class="control-field">
			<label class="control-label" for="level-select">Level</label>
			<select id="level-select" class="control" value={store.levelId} onchange={handleLevelChange}>
				{#each levels as level (level.id)}
					{@const unlocked = store.unlockedLevelIds.includes(level.id)}
					{@const entry = store.progress[level.id]}
					<option value={level.id} disabled={!unlocked}>
						{level.title}{entry?.completed ? ` — best ${entry.bestScore}` : ''}{unlocked ? '' : ' — locked'}
					</option>
				{/each}
			</select>
		</div>

		<div class="control-field">
			<label class="control-label" for="mode-select">Mode</label>
			<select id="mode-select" class="control" value={store.mode} onchange={handleModeChange}>
				<option value="practice">Practice (shows suspect count)</option>
				<option value="test">Test (hides suspect count until end)</option>
			</select>
		</div>

		<div class="control-actions">
			<button type="button" class="action-button primary" onclick={() => store.start()}>Start / Apply</button>
			<button type="button" class="action-button" onclick={() => store.reset()}>Reset attempt</button>
		</div>
	</section>

	{#if flags.aiPartner}
		<AgeGate confirmed={ageConfirmed} onconfirm={confirmAge} />
	{/if}

	<div class="level-info">
		<p class="progress-line">
			Progress: <strong>{store.progressSummary.completed} / {store.progressSummary.total}</strong> levels completed
			{#if store.progressSummary.next}
				· Next: {store.progressSummary.next.title}
			{/if}
		</p>
		<p class="level-prompt"><strong>{store.level.title}:</strong> {store.level.prompt}</p>
		<p class="circuit-name">Circuit: {store.level.preset.label} — {store.level.preset.description}</p>
	</div>

	<section class="tutorial" aria-labelledby="tutorial-heading">
		<div class="tutorial-head">
			<h2 id="tutorial-heading">Quick tutorial</h2>
			<span class="step-count">Step {store.tutorialStep + 1} of {store.tutorialStepCount}</span>
		</div>
		<h3>{store.tutorialStepData.title}</h3>
		<p class="tutorial-body">{store.tutorialStepData.body}</p>
		<div class="tutorial-actions">
			<button
				type="button"
				class="action-button"
				onclick={() => store.previousTutorialStep()}
				disabled={store.tutorialStep === 0}
			>
				Previous step
			</button>
			<button
				type="button"
				class="action-button"
				onclick={() => store.nextTutorialStep()}
				disabled={store.tutorialStep === store.tutorialStepCount - 1}
			>
				Next step
			</button>
		</div>
	</section>

	<div class="workspace">
		<div class="workspace-main">
			<SchematicView {store} />
		</div>
		<div class="workspace-side">
			<DiagnosisPanel {store} />
			{#if flags.aiPartner}
				<AiPartnerPanel {store} enabled={ageConfirmed} />
			{/if}
		</div>
	</div>
</main>

<style>
	.app-shell {
		min-height: 100vh;
		padding: 1rem 1rem 2.5rem;
		max-width: 78rem;
		margin: 0 auto;
		font-family: "IBM Plex Sans", "Aptos", system-ui, sans-serif;
		color: #1c2a2f;
	}
	.hero { padding: 0.75rem 0 1rem; }
	.eyebrow {
		margin: 0 0 0.4rem;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #4b6a64;
	}
	h1 {
		margin: 0;
		font-size: clamp(2rem, 8vw, 3.4rem);
		line-height: 0.95;
		letter-spacing: -0.03em;
		color: #16342f;
	}
	.lede {
		max-width: 40rem;
		font-size: 1rem;
		line-height: 1.6;
		margin: 0.8rem 0 0;
		color: #314846;
	}
	.controls {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
		padding: 1rem;
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
		box-shadow: 0 8px 24px rgba(22, 52, 47, 0.05);
	}
	.control-field { min-width: 0; }
	.control-label {
		display: block;
		margin-bottom: 0.35rem;
		font-weight: 700;
		color: #1f3f3a;
		font-size: 0.92rem;
	}
	.control {
		width: 100%;
		max-width: 100%;
		min-height: 2.75rem;
		padding: 0.55rem 0.7rem;
		border-radius: 0.6rem;
		border: 1px solid #8aa39a;
		background: #ffffff;
		color: #173330;
		font: inherit;
	}
	.control:focus-visible,
	.action-button:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}
	.control-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		align-items: end;
	}
	.action-button {
		min-height: 2.75rem;
		padding: 0.7rem 1rem;
		border-radius: 0.6rem;
		border: 2px solid #7f9991;
		background: #f7faf9;
		color: #173330;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.action-button:hover:enabled { background: #edf4f1; }
	.action-button:disabled { opacity: 0.55; cursor: not-allowed; }
	.action-button.primary {
		border-color: #145f57;
		background: #196f66;
		color: #fff;
	}
	.action-button.primary:hover:enabled { background: #145f57; }
	.level-info {
		margin-top: 0.9rem;
		display: grid;
		gap: 0.35rem;
		min-width: 0;
	}
	.progress-line {
		margin: 0;
		padding: 0 0.15rem;
		color: #35514c;
		font-size: 0.9rem;
		line-height: 1.5;
	}
	.level-prompt {
		margin: 0;
		padding: 0 0.15rem;
		color: #23413d;
		line-height: 1.5;
	}
	.circuit-name {
		margin: 0;
		padding: 0 0.15rem;
		color: #4a655f;
		font-size: 0.88rem;
		line-height: 1.5;
	}
	.tutorial {
		margin-top: 1rem;
		padding: 1rem;
		background: #f5faf7;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
	}
	.tutorial-head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 0.8rem;
		align-items: baseline;
		justify-content: space-between;
	}
	.tutorial h2 { margin: 0; font-size: 1.1rem; color: #16342f; }
	.tutorial h3 { margin: 0.75rem 0 0.3rem; font-size: 0.98rem; color: #1f3f3a; }
	.tutorial .tutorial-body { margin: 0; color: #35514c; line-height: 1.5; }
	.step-count { font-size: 0.85rem; font-weight: 700; color: #4b6a64; }
	.tutorial-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		margin-top: 0.85rem;
	}
	.workspace {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
		margin-top: 1rem;
		align-items: start;
	}
	.workspace-main, .workspace-side { min-width: 0; }

	@media (min-width: 900px) {
		.app-shell { padding: 1.5rem 1.5rem 3rem; }
		.controls {
			grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1fr) auto;
			align-items: end;
		}
		.workspace {
			grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.action-button { transition: none; }
	}
	:global(body) {
		margin: 0;
		background: #e9efec;
	}
</style>
