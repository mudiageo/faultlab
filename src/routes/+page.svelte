<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { page } from '$app/state';
	import { LabStore } from '#lib/circuit/labStore.svelte';
	import { levels } from '#lib/levels/levels.ts';
	import { flags } from '#lib/flags';
	import { AGE_GATE_KEY, isAgeConfirmed } from '#lib/ai/ageGate.ts';
	import { supportsWebGL } from '#lib/views/bench3d/capability.ts';
	import { decodeChallenge, challengeFaultIndex } from '#lib/circuit/challenge.ts';
	import { toPreset } from '#lib/circuit/builder.ts';
	import { observablePresetFaults } from '#lib/faults/candidates.ts';
	import { skillMap } from '#lib/levels/skillMap.ts';
	import { studentAssignment } from '#lib/student.remote.ts';
	import SchematicView from '#lib/views/schematic/SchematicView.svelte';
	import DiagnosisPanel from '#lib/views/schematic/DiagnosisPanel.svelte';
	import AgeGate from '#lib/views/ai/AgeGate.svelte';
	import AiPartnerPanel from '#lib/views/ai/AiPartnerPanel.svelte';
	import LogicAnalyzer from '#lib/views/analyzer/LogicAnalyzer.svelte';
	import OscilloscopePanel from '#lib/views/scope/OscilloscopePanel.svelte';

	type BenchViewComponent = Component<{
		store: LabStore;
		onfallback: (reason: string) => void;
	}>;

	const store = new LabStore();
	let ageConfirmed = $state(false);
	let view = $state<'3d' | '2d'>('2d');
	let force2d = $state(false);
	let fallbackReason = $state('');
	let challengeNotice = $state('');
	let BenchView = $state<BenchViewComponent | null>(null);
	let loadingBench = false;
	const skillRows = $derived(skillMap(levels, store.progress));

	function fallbackTo2d(reason: string): void {
		force2d = true;
		fallbackReason = reason;
		view = '2d';
	}

	async function ensureBenchView(): Promise<void> {
		if (BenchView || loadingBench) return;
		loadingBench = true;
		try {
			const mod = await import('#lib/views/bench3d/Bench3dView.svelte');
			BenchView = mod.default as BenchViewComponent;
		} catch {
			fallbackTo2d('3D view could not load; using the 2D schematic.');
		} finally {
			loadingBench = false;
		}
	}

	onMount(() => {
		try {
			ageConfirmed = isAgeConfirmed(localStorage.getItem(AGE_GATE_KEY));
		} catch {
			ageConfirmed = false;
		}

		const challengeToken = page.url.searchParams.get('challenge');
		if (challengeToken) {
			const decoded = decodeChallenge(challengeToken);
			if (decoded) {
				const preset = toPreset(decoded.state);
				const candidates = observablePresetFaults(preset);
				const faultIndex = challengeFaultIndex(decoded.seed, candidates.length);
				store.startCustom(preset, faultIndex, `Challenge: ${decoded.state.label}`);
				challengeNotice = `Challenge loaded: ${decoded.state.label}. The hidden fault is active, but it is not shown.`;
			} else {
				challengeNotice = 'Challenge link is invalid.';
			}
		}

		const assignmentId = page.url.searchParams.get('assignment');
		if (assignmentId) {
			void (async () => {
				try {
					const assignment = await studentAssignment({ assignmentId });
					if (assignment) {
						store.startAssignment(assignment);
						challengeNotice = `Assignment loaded: ${assignment.title}. Complete it and your result will be submitted.`;
						void store.flushPendingSubmissions();
					} else {
						challengeNotice = 'Join your class to open this assignment.';
					}
				} catch (error) {
					challengeNotice = error instanceof Error ? error.message : 'Could not load assignment.';
				}
			})();
		}

		if (flags.bench3d && supportsWebGL()) {
			view = '3d';
			void ensureBenchView();
		} else if (flags.bench3d) {
			fallbackTo2d('WebGL is unavailable; using the 2D schematic.');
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

	function handleViewChange(event: Event): void {
		const value = (event.currentTarget as HTMLSelectElement).value;
		if (value === '2d') {
			view = '2d';
			return;
		}
		if (value === '3d' && !force2d && flags.bench3d) {
			view = '3d';
			void ensureBenchView();
		}
	}
</script>

<svelte:head>
	<title>FaultLab — {view === '3d' ? '3D lab' : '2D lab'}</title>
</svelte:head>

<main class="app-shell">
	<header class="hero">
		<p class="eyebrow">Digital fault-finding lab</p>
		<h1>FaultLab</h1>
		<p class="lede">Probe the circuit, narrow the suspects, and diagnose the hidden fault.</p>
		{#if flags.teacherMode}
			<nav class="account-nav" aria-label="Account links">
				<span class="account-nav-label">Class access</span>
				<a class="account-link" href="/student">Student assignments</a>
				<a class="account-link" href="/join">Join class</a>
				<a class="account-link" href="/teacher/login">Teacher sign-in</a>
			</nav>
		{/if}
		{#if flags.customBuilder}
			<p class="builder-link-row">
				<a class="account-link" href="/builder">Build a circuit</a>
			</p>
		{/if}
	</header>

	<section class="controls" aria-label="Lab controls">
		{#if store.customPreset}
			<div class="custom-banner" role="status">
				<div>
					<p class="custom-banner-title">{store.activeAssignment ? `Assignment: ${store.activeAssignment.title}` : `Custom challenge: ${store.level.title}`}</p>
					<p class="custom-banner-copy">
						{store.activeAssignment
							? `Mode: ${store.activeAssignment.settings.mode}. Probe limit: ${store.activeAssignment.settings.probeLimit}. ${store.assignmentSubmitted ? 'Result submitted.' : 'Finish diagnosis to submit your result.'}`
							: 'This circuit is separate from level progress. The hidden fault is not shown.'}
					</p>
					{#if store.assignmentSubmitError}
						<p class="custom-banner-copy error-copy">{store.assignmentSubmitError}</p>
					{/if}
				</div>
				<button type="button" class="action-button" onclick={() => { if (store.activeAssignment) store.leaveAssignment(); else store.leaveCustom(); challengeNotice = ''; }}>
					{store.activeAssignment ? 'Exit assignment' : 'Back to levels'}
				</button>
			</div>
		{/if}
		<div class="control-field">
			<label class="control-label" for="level-select">Level</label>
			<select id="level-select" class="control" value={store.customPreset ? '' : store.levelId} onchange={handleLevelChange} disabled={!!store.customPreset}>
				{#if store.customPreset}
					<option value="" selected>Custom challenge</option>
				{/if}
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
			<select id="mode-select" class="control" value={store.mode} onchange={handleModeChange} disabled={!!store.activeAssignment}>
				<option value="practice">Practice (shows suspect count)</option>
				<option value="test">Test (hides suspect count until end)</option>
			</select>
		</div>

		{#if flags.bench3d}
			<div class="control-field">
				<label class="control-label" for="view-select">View</label>
				<select id="view-select" class="control" value={view} onchange={handleViewChange}>
					<option value="3d" disabled={force2d}>3D bench</option>
					<option value="2d">2D schematic</option>
				</select>
			</div>
		{/if}

		<div class="control-actions">
			<button type="button" class="action-button primary" onclick={() => store.start()}>Start / Apply</button>
			<button type="button" class="action-button" onclick={() => store.reset()}>Reset attempt</button>
		</div>
	</section>

	{#if flags.bench3d && fallbackReason}
		<p class="fallback-note" role="status">{fallbackReason}</p>
	{/if}

	{#if challengeNotice}
		<p class="challenge-note" role="status">{challengeNotice}</p>
	{/if}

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

	<section class="skill-map" aria-labelledby="skill-map-heading">
		<div class="tutorial-head">
			<div>
				<h2 id="skill-map-heading">Skill map</h2>
				<p class="skill-map-copy">Coverage from shipped levels and your on-device progress.</p>
			</div>
		</div>
		<div class="skill-map-grid">
			{#each [{ title: 'Fault types', category: 'fault' as const }, { title: 'Circuit types', category: 'circuit' as const }] as group (group.category)}
				{@const rows = skillRows.filter((row) => row.category === group.category)}
				<div class="skill-card">
					<h3>{group.title}</h3>
					{#if rows.length === 0}
						<p class="muted-skill">No skills in this group yet.</p>
					{:else}
						<ul class="skill-list">
							{#each rows as row (row.skill)}
								<li class="skill-row">
									<span class="skill-name">{row.skill}</span>
									<span class="skill-meta">{row.completed}/{row.levels} done</span>
									<span class="skill-meta">{row.attempts} tries</span>
									<span class="skill-meta">best {row.bestScore}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/each}
		</div>
	</section>

	<div class="workspace">
		<div class="workspace-main">
			{#if view === '3d' && flags.bench3d && !force2d}
				{#if BenchView}
					<BenchView {store} onfallback={fallbackTo2d} />
				{:else}
					<section class="loading-panel" aria-label="Loading 3D bench">
						<p>Loading 3D bench…</p>
					</section>
				{/if}
			{:else}
				<SchematicView {store} />
			{/if}
		</div>
		<div class="workspace-side">
			<DiagnosisPanel {store} />
			{#if flags.aiPartner}
				<AiPartnerPanel {store} enabled={ageConfirmed} />
			{/if}
		</div>
	</div>

	{#if flags.logicAnalyzer}
		<LogicAnalyzer {store} />
	{/if}

	{#if flags.analog}
		<OscilloscopePanel {store} />
	{/if}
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
	.fallback-note {
		margin: 0.85rem 0 0;
		padding: 0.75rem 0.9rem;
		border-radius: 0.65rem;
		border: 1px solid #d8c68a;
		background: #fff9df;
		color: #5a4a12;
		line-height: 1.45;
	}
	.challenge-note {
		margin: 0.85rem 0 0;
		padding: 0.75rem 0.9rem;
		border-radius: 0.65rem;
		border: 1px solid #b9d8cf;
		background: #edf7f4;
		color: #18463f;
		line-height: 1.45;
	}
	.custom-banner {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.75rem;
		align-items: center;
		padding: 0.85rem 0.9rem;
		border-radius: 0.75rem;
		border: 1px solid #b9d8cf;
		background: #edf7f4;
		grid-column: 1 / -1;
	}
	.custom-banner-title {
		margin: 0;
		font-weight: 700;
		color: #173330;
	}
	.custom-banner-copy {
		margin: 0.2rem 0 0;
		color: #35514c;
		font-size: 0.9rem;
		line-height: 1.45;
	}
	.builder-link-row { margin: 0.35rem 0 0; }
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
		justify-content: space-between;
		gap: 0.5rem;
		align-items: baseline;
		margin-bottom: 0.35rem;
	}
	.tutorial h2 {
		margin: 0;
		font-size: 1rem;
		color: #16342f;
	}
	.tutorial h3 {
		margin: 0.25rem 0 0.35rem;
		font-size: 1rem;
		color: #1f3f3a;
	}
	.step-count {
		font-size: 0.82rem;
		color: #56706a;
		font-weight: 700;
	}
	.tutorial-body {
		margin: 0;
		color: #35514c;
		line-height: 1.55;
		max-width: 52rem;
	}
	.tutorial-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		margin-top: 0.85rem;
	}
	.skill-map {
		margin-top: 1rem;
		padding: 1rem;
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
	}
	.skill-map-copy {
		margin: 0.2rem 0 0;
		color: #4a655f;
		font-size: 0.9rem;
		line-height: 1.45;
	}
	.skill-map-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
		margin-top: 0.75rem;
	}
	.skill-card {
		padding: 0.85rem;
		border: 1px solid #d8e5e0;
		border-radius: 0.75rem;
		background: #fff;
	}
	.skill-card h3 {
		margin: 0 0 0.65rem;
		font-size: 0.98rem;
		color: #1f3f3a;
	}
	.skill-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.skill-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.2rem 0.75rem;
		padding: 0.6rem 0;
		border-top: 1px solid #e6eeeb;
		align-items: baseline;
	}
	.skill-row:first-child {
		border-top: 0;
		padding-top: 0;
	}
	.skill-name {
		font-weight: 700;
		color: #173330;
		overflow-wrap: anywhere;
	}
	.skill-meta {
		color: #4a655f;
		font-size: 0.86rem;
	}
	.muted-skill {
		margin: 0;
		color: #4a655f;
		line-height: 1.5;
	}
	.workspace {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
		margin-top: 1rem;
		align-items: start;
	}
	.workspace-main,
	.workspace-side {
		min-width: 0;
	}
	.workspace-side {
		display: grid;
		gap: 1rem;
	}
	.loading-panel {
		padding: 1rem;
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
		color: #35514c;
	}
	@media (min-width: 900px) {
		.controls {
			grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 0.8fr) auto;
			align-items: end;
		}
		.workspace {
			grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
		}
		.skill-map-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (min-width: 900px) and (max-width: 1120px) {
		.controls {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
	@media (max-width: 420px) {
		.app-shell { padding: 0.75rem 0.75rem 2rem; }
		.controls, .tutorial { padding: 0.85rem; }
		.action-button { width: 100%; }
		.control-actions { flex-direction: column; align-items: stretch; }
	}
	@media (prefers-reduced-motion: reduce) {
		* {
			scroll-behavior: auto;
		}
	}
</style>
