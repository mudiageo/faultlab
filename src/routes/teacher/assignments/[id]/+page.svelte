<script lang="ts">
	import type { PageProps } from './$types';
	import { wrongDiagnosisLabel } from '#lib/scoring/dashboard.ts';
	import { flags } from '#lib/flags';
	import { startLiveSession, stopLiveSession } from '#lib/teacher.remote.ts';

	let { data }: PageProps = $props();
	let liveBusy = $state(false);
	let liveError = $state('');
	let liveSession = $state<typeof data.liveSession>(null);
	$effect(() => {
		liveSession = data.liveSession;
	});

	async function handleStartLive() {
		liveBusy = true;
		liveError = '';
		try {
			liveSession = await startLiveSession({ assignmentId: data.assignment.id });
		} catch (e) {
			liveError = e instanceof Error ? e.message : 'Could not start live session.';
		} finally {
			liveBusy = false;
		}
	}

	async function handleStopLive() {
		liveBusy = true;
		liveError = '';
		try {
			await stopLiveSession({ assignmentId: data.assignment.id });
			liveSession = null;
		} catch (e) {
			liveError = e instanceof Error ? e.message : 'Could not stop live session.';
		} finally {
			liveBusy = false;
		}
	}

	function formatDate(value: string | null): string {
		if (!value) return 'Not completed';
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return 'Not completed';
		return date.toLocaleString();
	}

	function formatDueDate(value: string | null): string {
		if (!value) return 'No due date';
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return 'No due date';
		return date.toLocaleString();
	}

	function wrongGuessSummary(
		guesses: Array<{ target: string; kind: string; to?: string }>
	): string {
		if (guesses.length === 0) return 'None';
		return guesses.map((guess) => wrongDiagnosisLabel(guess)).join('; ');
	}
</script>

<svelte:head>
	<title>{data.assignment.title} dashboard — FaultLab</title>
</svelte:head>

<main class="page">
	<header class="hero">
		<div class="hero-copy">
			<p class="eyebrow">Teacher dashboard</p>
			<h1>{data.assignment.title}</h1>
			<p class="lede">
				Class: <span class="strong">{data.assignment.className}</span>
				<span class="sep" aria-hidden="true">·</span>
				Circuit: <span class="strong">{data.assignment.circuitId}</span>
				<span class="sep" aria-hidden="true">·</span>
				Mode: <span class="strong">{data.assignment.settings.mode}</span>
				<span class="sep" aria-hidden="true">·</span>
				Probe limit: <span class="strong">{data.assignment.settings.probeLimit}</span>
				<span class="sep" aria-hidden="true">·</span>
				Due: <span class="strong">{formatDueDate(data.assignment.settings.dueAt)}</span>
			</p>
			<p class="privacy-note">Fault details are hidden from this view. Scores and diagnoses only.</p>
		</div>
		<div class="hero-actions">
			<a class="secondary-link" href={`/teacher/classes/${data.assignment.classId}`}>Back to class</a>
			<a class="secondary-link" href={`/teacher/assignments/${data.assignment.id}/report`}>Printable report</a>
			{#if flags.liveChallenge}
				<a class="secondary-link" href={`/teacher/assignments/${data.assignment.id}/projector`}>Live projector view</a>
			{/if}
			<a class="action-link" href={`/teacher/assignments/${data.assignment.id}/export`} download>Download CSV</a>
		</div>
	</header>

	{#if flags.liveChallenge}
		<section class="panel" aria-labelledby="live-heading">
			<div class="section-head">
				<div>
					<h2 id="live-heading">Live challenge</h2>
					<p class="panel-copy">Start a live session for this assignment. Students join with the code on the student page. Projector view shows anonymised totals only.</p>
				</div>
				<div class="hero-actions">
					{#if liveSession}
						<button type="button" class="secondary-link live-btn" onclick={handleStopLive} disabled={liveBusy}>{liveBusy ? 'Stopping…' : 'End live session'}</button>
					{:else}
						<button type="button" class="action-link live-btn" onclick={handleStartLive} disabled={liveBusy}>{liveBusy ? 'Starting…' : 'Start live session'}</button>
					{/if}
				</div>
			</div>
			{#if liveError}<p class="status-error" role="alert">{liveError}</p>{/if}
			{#if liveSession}
				<p class="panel-copy">Active code: <strong class="live-code">{liveSession.code}</strong>. Students enter this on <a class="table-link" href="/student">/student</a>. Projector: <a class="table-link" href={`/teacher/assignments/${data.assignment.id}/projector`}>open projector view</a>.</p>
			{:else}
				<p class="panel-copy">No active live session.</p>
			{/if}
		</section>
	{/if}

	<section class="panel" aria-labelledby="summary-heading">
		<h2 id="summary-heading">Summary</h2>
		<div class="stats-grid">
			<div class="stat">
				<p class="stat-label">Attempts</p>
				<p class="stat-value">{data.stats.attempts}</p>
			</div>
			<div class="stat">
				<p class="stat-label">Students</p>
				<p class="stat-value">{data.stats.students}</p>
			</div>
			<div class="stat">
				<p class="stat-label">Average score</p>
				<p class="stat-value">{data.stats.averageScore}</p>
			</div>
			<div class="stat">
				<p class="stat-label">Correct diagnoses</p>
				<p class="stat-value">{data.stats.correct}</p>
			</div>
		</div>
	</section>

	<div class="columns">
		<section class="panel" aria-labelledby="common-wrong-heading">
			<h2 id="common-wrong-heading">Common wrong diagnoses</h2>
			<p class="panel-copy">Labels show the kind and target students selected. Hidden fault identity is not shown.</p>
			{#if data.stats.commonWrong.length === 0}
				<p class="panel-copy">No wrong diagnoses recorded.</p>
			{:else}
				<ol class="count-list">
					{#each data.stats.commonWrong as item (item.label)}
						<li class="count-row">
							<span class="count-label">{item.label}</span>
							<span class="count-value">{item.count} {item.count === 1 ? 'student' : 'students'}</span>
						</li>
					{/each}
				</ol>
			{/if}
		</section>

		<section class="panel" aria-labelledby="stuck-heading">
			<h2 id="stuck-heading">Students needing attention</h2>
			<p class="panel-copy">Based on latest attempt being incorrect or below the attention score.</p>
			{#if data.stats.stuck.length === 0}
				<p class="panel-copy">No students currently flagged.</p>
			{:else}
				<ul class="stuck-list">
					{#each data.stats.stuck as student (student.nickname)}
						<li class="stuck-row">
							<span class="stuck-name">{student.nickname}</span>
							<span class="stuck-meta">Attempts: {student.attempts}</span>
							<span class="stuck-meta">Latest score: {student.latestScore}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<section class="panel" aria-labelledby="attempts-heading">
		<h2 id="attempts-heading">Attempts</h2>
		{#if data.records.length === 0}
			<p class="panel-copy">No attempts yet.</p>
		{:else}
			<div class="table-wrap">
				<table class="attempts-table">
					<thead>
						<tr>
							<th scope="col">Nickname</th>
							<th scope="col">Score</th>
							<th scope="col">Completed</th>
							<th scope="col">Probes</th>
							<th scope="col">Result</th>
							<th scope="col">Wrong diagnoses</th>
							<th scope="col">Replay</th>
						</tr>
					</thead>
					<tbody>
						{#each data.records as record (record.id)}
							<tr>
								<td data-label="Nickname">{record.nickname}</td>
								<td data-label="Score">{record.score}</td>
								<td data-label="Completed">{formatDate(record.completedAt)}</td>
								<td data-label="Probes">{record.probeCount}</td>
								<td data-label="Result">
									<span class={record.correct ? 'result correct' : 'result incorrect'}>
										{record.correct ? 'Correct' : 'Not correct'}
									</span>
								</td>
								<td data-label="Wrong diagnoses" class="wrap-cell">{wrongGuessSummary(record.wrongGuesses)}</td>
								<td data-label="Replay">
									<a class="table-link" href={`/teacher/attempts/${record.id}`}>Replay</a>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</main>

<style>
	.page {
		display: grid;
		gap: 1rem;
		padding: 1.25rem 1rem 2.5rem;
		max-width: 1200px;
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

	}

	.hero-copy {
		display: grid;
		gap: 0.45rem;
		min-width: 0;
	}

	.hero-actions {
		display: flex;
		gap: 0.7rem 1rem;
		align-items: center;
		flex-wrap: wrap;
		justify-content: flex-end;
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
	p {
		margin: 0;
	}

	h1 {
		font-size: clamp(1.55rem, 4vw, 2.2rem);
		line-height: 1.15;
		color: #173224;
		overflow-wrap: anywhere;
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
	.section-head { display:flex; justify-content:space-between; gap:1rem; align-items:flex-start; flex-wrap:wrap; }
	.live-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size:1.2rem; letter-spacing:0.08em; color:#173224; background:#eef7f1; padding:0.1rem 0.4rem; border-radius:0.4rem; }
	.live-btn { cursor:pointer; font:inherit; }
	.status-error { margin:0; color:#8a2f24; font-weight:600; }

	.privacy-note {
		font-size: 0.92rem;
	}

	.secondary-link,
	.table-link {
		color: #1f5f3f;
		font-weight: 600;
		text-underline-offset: 0.18em;
	}

	.action-link {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.65rem 0.95rem;
		border-radius: 0.7rem;
		border: 1px solid #1f6a45;
		background: #1f6a45;
		color: #ffffff;
		font-weight: 700;
		text-decoration: none;
	}

	.action-link:hover {
		background: #19563a;
	}

	.action-link:focus-visible,
	.secondary-link:focus-visible,
	.table-link:focus-visible {
		outline: 3px solid #1f6a45;
		outline-offset: 2px;
	}

	.panel {
		display: grid;
		gap: 0.85rem;
		padding: 1rem;
		border-radius: 1rem;
		border: 1px solid #d6e6da;
		background: #ffffff;
	}

	.stats-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 0.75rem;
	}

	.stat {
		padding: 0.85rem;
		border-radius: 0.85rem;
		border: 1px solid #dbeade;
		background: #f8fcf9;
	}

	.stat-label {
		font-size: 0.88rem;
		color: #456353;
	}

	.stat-value {
		margin-top: 0.25rem;
		font-size: 1.7rem;
		font-weight: 700;
		color: #173224;
		line-height: 1.1;
	}

	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		gap: 1rem;
	}

	.count-list,
	.stuck-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}

	.count-row,
	.stuck-row {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		align-items: baseline;
		padding: 0.75rem 0.85rem;
		border-radius: 0.75rem;
		border: 1px solid #e1ece5;
		background: #fbfefd;
		flex-wrap: wrap;
	}

	.count-label,
	.stuck-name {
		color: #173224;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.count-value,
	.stuck-meta {
		color: #456353;
		font-size: 0.94rem;
	}

	.stuck-row {
		justify-content: flex-start;
	}

	.table-wrap {
		overflow-x: auto;
	}

	.attempts-table {
		width: 100%;
		border-collapse: collapse;
		min-width: 720px;
	}

	.attempts-table th,
	.attempts-table td {
		padding: 0.75rem 0.65rem;
		text-align: left;
		vertical-align: top;
		border-bottom: 1px solid #dce9e1;
		color: #244233;
	}

	.attempts-table th {
		font-size: 0.84rem;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: #456353;
		background: #f7faf8;
	}

	.wrap-cell {
		min-width: 14rem;
		overflow-wrap: anywhere;
	}

	.result {
		display: inline-block;
		padding: 0.15rem 0.5rem;
		border-radius: 999px;
		font-size: 0.88rem;
		font-weight: 700;
	}

	.result.correct {
		color: #1a5a3a;
		background: #e8f5ee;
	}

	.result.incorrect {
		color: #7a3a24;
		background: #fbf1ed;
	}

	@media (max-width: 760px) {
		.hero {
			flex-direction: column;
		}

		.hero-actions {
			justify-content: flex-start;
		}

		.table-wrap {
			overflow-x: visible;
		}

		.attempts-table,
		.attempts-table tbody,
		.attempts-table tr,
		.attempts-table td {
			display: block;
			width: 100%;
			min-width: 0;
		}

		.attempts-table thead {
			position: absolute;
			width: 1px;
			height: 1px;
			padding: 0;
			margin: -1px;
			overflow: hidden;
			clip: rect(0, 0, 1px, 1px);
			white-space: nowrap;
			border: 0;
		}

		.attempts-table tr {
			padding: 0.75rem;
			border: 1px solid #dce9e1;
			border-radius: 0.85rem;
			background: #fbfefd;
			margin-bottom: 0.75rem;
		}

		.attempts-table td {
			display: grid;
			grid-template-columns: minmax(6.5rem, 38%) 1fr;
			gap: 0.5rem;
			padding: 0.35rem 0;
			border-bottom: none;
		}

		.attempts-table td::before {
			content: attr(data-label);
			font-weight: 700;
			color: #456353;
		}
	}

	@media (max-width: 420px) {
		.page {
			padding: 1rem 0.75rem 2rem;
		}

		.attempts-table td {
			grid-template-columns: 1fr;
			gap: 0.15rem;
		}
	}
</style>
