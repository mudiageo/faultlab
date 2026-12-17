<script lang="ts">
	import type { PageProps } from './$types';
	import { wrongDiagnosisLabel } from '#lib/scoring/dashboard.ts';
	import { draftAttemptFeedback, saveAttemptFeedback, sendAttemptFeedback } from '#lib/teacher.remote.ts';

	let { data }: PageProps = $props();

	let feedbackStatus = $state('');
	let feedbackBusy = $state(false);
	let feedbackDraft = $state<{ id: string; text: string } | null>(null);
	let feedbackSentAtLocal = $state<{ id: string; value: string | null } | null>(null);

	const feedbackText = $derived(
		feedbackDraft?.id === data.attempt.id ? feedbackDraft.text : (data.feedback?.draft ?? '')
	);
	const feedbackSentAt = $derived(
		feedbackSentAtLocal?.id === data.attempt.id
			? feedbackSentAtLocal.value
			: (data.feedback?.sentAt ? new Date(data.feedback.sentAt).toLocaleString() : null)
	);

	function setFeedbackText(value: string): void {
		feedbackDraft = { id: data.attempt.id, text: value };
	}

	// Remote commands refresh the query; local draft text is managed by user edits.

	async function handleDraft(): Promise<void> {
		feedbackBusy = true;
		feedbackStatus = '';
		try {
			const saved = await draftAttemptFeedback({ attemptId: data.attempt.id });
			feedbackDraft = { id: data.attempt.id, text: saved.draft };
			feedbackSentAtLocal = { id: data.attempt.id, value: saved.sentAt ? new Date(saved.sentAt).toLocaleString() : null };
			feedbackStatus = 'Draft generated. Review and edit before sending.';
		} catch (error) {
			feedbackStatus = error instanceof Error ? error.message : 'Could not generate draft.';
		} finally {
			feedbackBusy = false;
		}
	}

	async function handleSave(): Promise<void> {
		feedbackBusy = true;
		feedbackStatus = '';
		try {
			const saved = await saveAttemptFeedback({ attemptId: data.attempt.id, text: feedbackText });
			feedbackDraft = { id: data.attempt.id, text: saved.draft };
			feedbackStatus = 'Draft saved.';
		} catch (error) {
			feedbackStatus = error instanceof Error ? error.message : 'Could not save draft.';
		} finally {
			feedbackBusy = false;
		}
	}

	async function handleSend(): Promise<void> {
		const confirmed = window.confirm('Mark this feedback as sent to the student record? It will be saved exactly as shown.');
		if (!confirmed) return;
		feedbackBusy = true;
		feedbackStatus = '';
		try {
			const saved = await sendAttemptFeedback({ attemptId: data.attempt.id, text: feedbackText });
			feedbackDraft = { id: data.attempt.id, text: saved.final ?? saved.draft };
			feedbackSentAtLocal = { id: data.attempt.id, value: saved.sentAt ? new Date(saved.sentAt).toLocaleString() : null };
			feedbackStatus = 'Feedback marked as sent.';
		} catch (error) {
			feedbackStatus = error instanceof Error ? error.message : 'Could not send feedback.';
		} finally {
			feedbackBusy = false;
		}
	}

	let currentIndex = $state(0);
	const steps = $derived(data.steps);
	const hasSteps = $derived(steps.length > 0);
	const currentStep = $derived(hasSteps ? steps[Math.min(currentIndex, steps.length - 1)] : null);
	const currentNumber = $derived(hasSteps ? Math.min(currentIndex, steps.length - 1) + 1 : 0);

	function clampIndex(index: number): number {
		if (steps.length === 0) return 0;
		return Math.max(0, Math.min(index, steps.length - 1));
	}

	function goFirst(): void {
		currentIndex = 0;
	}

	function goPrevious(): void {
		currentIndex = clampIndex(currentIndex - 1);
	}

	function goNext(): void {
		currentIndex = clampIndex(currentIndex + 1);
	}

	function goLast(): void {
		currentIndex = clampIndex(steps.length - 1);
	}

	function selectStep(index: number): void {
		currentIndex = clampIndex(index);
	}

	function formatValue(value: number | string | boolean | number[]): string {
		if (Array.isArray(value)) return value.join(', ');
		return String(value);
	}

	function formatTime(ms: number): string {
		if (!Number.isFinite(ms) || ms < 0) return '0 ms';
		const seconds = ms / 1000;
		if (seconds < 10) return `${seconds.toFixed(2)} s (${ms} ms)`;
		return `${seconds.toFixed(1)} s (${ms} ms)`;
	}

	function formatWrongGuesses(
		guesses: Array<{ target: string; kind: string; to?: string }>
	): string[] {
		return guesses.map((guess) => wrongDiagnosisLabel(guess));
	}
</script>

<svelte:head>
	<title>Attempt replay — FaultLab</title>
</svelte:head>

<main class="page">
	<header class="hero">
		<div class="hero-copy">
			<p class="eyebrow">Teacher replay</p>
			<h1>Attempt replay</h1>
			<p class="lede">
				Student: <span class="strong">{data.attempt.nickname}</span>
				<span class="sep" aria-hidden="true">·</span>
				Score: <span class="strong">{data.attempt.score}</span>
				<span class="sep" aria-hidden="true">·</span>
				Status:
				<span class={data.correct ? 'status-pill correct' : 'status-pill incorrect'}>
					{data.correct ? 'Correct diagnosis' : 'Not correct'}
				</span>
			</p>
			<p class="privacy-note">Replay shows recorded probe steps only. Hidden fault details are not shown.</p>
		</div>
		<div class="hero-actions">
			<a class="secondary-link" href={`/teacher/assignments/${data.attempt.assignmentId}`}>Back to dashboard</a>
		</div>
	</header>

	<section class="panel" aria-labelledby="summary-heading">
		<h2 id="summary-heading">Attempt summary</h2>
		<div class="summary-grid">
			<div class="summary-item">
				<p class="summary-label">Nickname</p>
				<p class="summary-value">{data.attempt.nickname}</p>
			</div>
			<div class="summary-item">
				<p class="summary-label">Score</p>
				<p class="summary-value">{data.attempt.score}</p>
			</div>
			<div class="summary-item">
				<p class="summary-label">Recorded steps</p>
				<p class="summary-value">{steps.length}</p>
			</div>
		</div>

		<div class="wrong-guesses">
			<h3 class="subheading">Wrong diagnoses</h3>
			{#if data.wrongGuesses.length === 0}
				<p class="panel-copy">No wrong diagnoses recorded.</p>
			{:else}
				<ul class="plain-list">
					{#each formatWrongGuesses(data.wrongGuesses) as guess, index (`${guess}-${index}`)}
						<li>{guess}</li>
					{/each}
				</ul>
			{/if}
		</div>
	</section>

	<section class="panel" aria-labelledby="feedback-heading">
		<div class="replay-head">
			<div>
				<h2 id="feedback-heading">Feedback draft</h2>
				<p class="panel-copy">Generate a draft from visible attempt facts, edit it, then explicitly mark it as sent. Nothing is sent automatically.</p>
			</div>
			{#if feedbackSentAt}
				<p class="sent-note" aria-live="polite">Sent: {feedbackSentAt}</p>
			{/if}
		</div>

		<label class="feedback-label" for="feedback-text">Feedback message</label>
		<textarea id="feedback-text" class="feedback-input" value={feedbackText} oninput={(e) => setFeedbackText((e.currentTarget as HTMLTextAreaElement).value)} rows="7" placeholder="Generate a draft or write feedback for this student..."></textarea>

		<div class="feedback-actions">
			<button class="control" type="button" onclick={handleDraft} disabled={feedbackBusy}>Generate draft</button>
			<button class="control" type="button" onclick={handleSave} disabled={feedbackBusy || feedbackText.trim().length === 0}>Save draft</button>
			<button class="control primary" type="button" onclick={handleSend} disabled={feedbackBusy || feedbackText.trim().length === 0}>Mark as sent</button>
		</div>
		<p class="feedback-status" aria-live="polite">{feedbackStatus}</p>
	</section>

	<section class="panel" aria-labelledby="replay-heading">
		<div class="replay-head">
			<div>
				<h2 id="replay-heading">Probe timeline</h2>
				<p class="panel-copy" aria-live="polite">
					{#if hasSteps}
						Step {currentNumber} of {steps.length}
					{:else}
						No probe readings recorded.
					{/if}
				</p>
			</div>
		</div>

		{#if !hasSteps || !currentStep}
			<p class="empty">No probe readings recorded.</p>
		{:else}
			<div class="controls" aria-label="Replay controls">
				<button class="control" type="button" onclick={goFirst} disabled={currentIndex === 0} aria-label="Go to first step">
					First
				</button>
				<button class="control" type="button" onclick={goPrevious} disabled={currentIndex === 0} aria-label="Go to previous step">
					Previous
				</button>
				<button
					class="control"
					type="button"
					onclick={goNext}
					disabled={currentIndex === steps.length - 1}
					aria-label="Go to next step"
				>
					Next
				</button>
				<button
					class="control"
					type="button"
					onclick={goLast}
					disabled={currentIndex === steps.length - 1}
					aria-label="Go to last step"
				>
					Last
				</button>
			</div>

			<div class="replay-layout">
				<article class="step-card" aria-labelledby="current-step-heading">
					<h3 id="current-step-heading" class="subheading">Current step</h3>
					<dl class="detail-grid">
						<div class="detail">
							<dt>Step</dt>
							<dd>{currentNumber} of {steps.length}</dd>
						</div>
						<div class="detail">
							<dt>Time</dt>
							<dd>{formatTime(currentStep.t)}</dd>
						</div>
						<div class="detail">
							<dt>Node</dt>
							<dd><code class="node">{currentStep.node}</code></dd>
						</div>
						<div class="detail">
							<dt>Value</dt>
							<dd><code class="node">{formatValue(currentStep.value)}</code></dd>
						</div>
						<div class="detail">
							<dt>Suspects remaining</dt>
							<dd>{currentStep.remaining}</dd>
						</div>
					</dl>

					<div class="inputs-block">
						<h4 class="inputs-heading">Inputs</h4>
						{#if Object.keys(currentStep.inputs).length === 0}
							<p class="panel-copy">No input values recorded.</p>
						{:else}
							<ul class="inputs-list">
								{#each Object.entries(currentStep.inputs) as [name, value] (name)}
									<li class="input-row">
										<span class="input-name">{name}</span>
										<span class="input-value">{String(value)}</span>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				</article>

				<div class="steps-list-panel" aria-labelledby="all-steps-heading">
					<h3 id="all-steps-heading" class="subheading">All steps</h3>
					<ol class="steps-list">
						{#each steps as step, index (step.t + '-' + step.node + '-' + index)}
							<li>
								<button
									type="button"
									class={['step-button', { current: index === currentIndex }]}
									aria-current={index === currentIndex ? 'step' : undefined}
									aria-label={`Go to step ${index + 1}, node ${step.node}`}
									onclick={() => selectStep(index)}
								>
									<span class="step-number">Step {index + 1}</span>
									<span class="step-node">{step.node}</span>
									<span class="step-meta">{formatValue(step.value)}</span>
								</button>
							</li>
						{/each}
					</ol>
				</div>
			</div>
		{/if}
	</section>
</main>

<style>
	.page {
		display: grid;
		gap: 1rem;
		padding: 1.25rem 1rem 2.5rem;
		max-width: 1180px;
		margin: 0 auto;
	}

	.hero {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: flex-start;
		padding: 1.1rem 1.15rem;
		border-radius: 1rem;
		border: 1px solid #cfe3d3;
		background: linear-gradient(180deg, #f8fcf9 0%, #edf7f0 100%);
	}

	.hero-copy {
		display: grid;
		gap: 0.45rem;
		min-width: 0;
	}

	.hero-actions {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		flex-wrap: wrap;
	}

	.eyebrow {
		margin: 0;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #35644a;
	}

	h1,
	h2,
	h3,
	h4,
	p {
		margin: 0;
	}

	h1 {
		font-size: clamp(1.55rem, 4vw, 2.2rem);
		line-height: 1.15;
		color: #173224;
	}

	h2 {
		font-size: 1.2rem;
		color: #173224;
	}

	.lede,
	.panel-copy,
	.privacy-note {
		color: #385547;
		line-height: 1.55;
	}

	.strong {
		color: #173224;
		font-weight: 600;
	}

	.sep {
		margin: 0 0.35rem;
		color: #6a8a7a;
	}

	.privacy-note {
		font-size: 0.92rem;
	}

	.status-pill {
		display: inline-block;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		font-size: 0.9rem;
		font-weight: 700;
	}

	.status-pill.correct {
		color: #1a5a3a;
		background: #e8f5ee;
	}

	.status-pill.incorrect {
		color: #7a3a24;
		background: #fbf1ed;
	}

	.secondary-link {
		color: #1f5f3f;
		font-weight: 600;
		text-underline-offset: 0.18em;
	}

	.secondary-link:focus-visible,
	.control:focus-visible,
	.step-button:focus-visible {
		outline: 3px solid #1f6a45;
		outline-offset: 2px;
	}

	.panel {
		display: grid;
		gap: 0.9rem;
		padding: 1rem;
		border-radius: 1rem;
		border: 1px solid #d6e6da;
		background: #ffffff;
	}

	.summary-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
		gap: 0.75rem;
	}

	.summary-item {
		padding: 0.85rem;
		border-radius: 0.85rem;
		border: 1px solid #dbeade;
		background: #f8fcf9;
	}

	.summary-label {
		font-size: 0.88rem;
		color: #456353;
	}

	.summary-value {
		margin-top: 0.25rem;
		font-size: 1.35rem;
		font-weight: 700;
		color: #173224;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.subheading {
		font-size: 1rem;
		color: #173224;
	}

	.wrong-guesses {
		display: grid;
		gap: 0.45rem;
	}

	.plain-list {
		margin: 0;
		padding-left: 1.2rem;
		color: #385547;
		line-height: 1.6;
	}

	.replay-head {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		align-items: flex-start;
		flex-wrap: wrap;
	}

	.controls {
		display: flex;
		gap: 0.6rem;
		flex-wrap: wrap;
	}

	.control {
		padding: 0.7rem 0.95rem;
		border-radius: 0.7rem;
		border: 1px solid #9db8a8;
		background: #f7faf8;
		color: #204233;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
		min-width: 5.5rem;
	}

	.control:hover:enabled {
		background: #edf5f0;
		border-color: #6fa287;
	}

	.control:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.replay-layout {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
		gap: 1rem;
		align-items: start;
	}

	.step-card,
	.steps-list-panel {
		display: grid;
		gap: 0.85rem;
		padding: 0.95rem;
		border-radius: 0.9rem;
		border: 1px solid #dbeade;
		background: #fbfefd;
		min-width: 0;
	}

	.detail-grid {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
		gap: 0.75rem;
	}

	.detail {
		padding: 0.75rem;
		border-radius: 0.75rem;
		background: #f4f8f6;
		border: 1px solid #e1ece5;
		min-width: 0;
	}

	dt {
		font-size: 0.84rem;
		font-weight: 700;
		color: #456353;
		margin-bottom: 0.25rem;
	}

	dd {
		margin: 0;
		color: #173224;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	.node {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.95em;
		overflow-wrap: anywhere;
	}

	.inputs-block {
		display: grid;
		gap: 0.55rem;
	}

	.inputs-heading {
		font-size: 0.95rem;
		color: #244233;
	}

	.inputs-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.45rem;
	}

	.input-row {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.6rem 0.75rem;
		border-radius: 0.65rem;
		background: #f7faf8;
		border: 1px solid #e1ece5;
	}

	.input-name {
		font-weight: 600;
		color: #244233;
	}

	.input-value {
		color: #173224;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		overflow-wrap: anywhere;
		text-align: right;
	}

	.steps-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.55rem;
		max-height: 32rem;
		overflow: auto;
	}

	.step-button {
		width: 100%;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: 0.5rem 0.75rem;
		align-items: center;
		padding: 0.75rem 0.8rem;
		border-radius: 0.75rem;
		border: 1px solid #d6e6da;
		background: #ffffff;
		color: #244233;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.step-button:hover {
		background: #f5faf7;
		border-color: #9fc0ad;
	}

	.step-button.current {
		border-color: #1f6a45;
		background: #edf7f0;
		box-shadow: inset 0 0 0 1px #1f6a45;
	}

	.step-number {
		font-weight: 700;
		color: #173224;
	}

	.step-node {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		overflow-wrap: anywhere;
		min-width: 0;
	}

	.step-meta {
		color: #456353;
		font-size: 0.92rem;
		overflow-wrap: anywhere;
		text-align: right;
	}

	.empty {
		margin: 0;
		padding: 0.9rem 1rem;
		border-radius: 0.8rem;
		background: #f7faf8;
		border: 1px dashed #bfd4c7;
		color: #456353;
	}

	@media (max-width: 900px) {
		.replay-layout {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 700px) {
		.hero {
			flex-direction: column;
		}

		.step-button {
			grid-template-columns: 1fr;
			align-items: start;
		}

		.step-meta {
			text-align: left;
		}
	}

	@media (max-width: 420px) {
		.page {
			padding: 1rem 0.75rem 2rem;
		}

		.control {
			flex: 1 1 calc(50% - 0.6rem);
			min-width: 0;
		}

		.input-row {
			flex-direction: column;
			align-items: flex-start;
		}

		.input-value {
			text-align: left;
		}
	}

	.feedback-label { display:block; margin-top:0.85rem; font-size:0.85rem; font-weight:700; color:#35514c; }
	.feedback-input { width:100%; margin-top:0.4rem; padding:0.8rem 0.9rem; border:1px solid #b9cdc6; border-radius:0.75rem; background:#fff; color:#16312d; font:inherit; resize:vertical; min-height:8rem; }
	.feedback-actions { display:flex; flex-wrap:wrap; gap:0.6rem; margin-top:0.85rem; }
	.feedback-status, .sent-note { margin:0.7rem 0 0; color:#4f6763; font-size:0.9rem; min-height:1.2em; }
	.control.primary { background:#1f6a5a; border-color:#1f6a5a; color:#fff; }
	.feedback-input:focus-visible { outline:2px solid #1f6a5a; outline-offset:2px; }
</style>
