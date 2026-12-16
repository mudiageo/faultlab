<script lang="ts">
	import type { PageProps } from './$types';
	import { wrongDiagnosisLabel } from '#lib/scoring/dashboard.ts';

	let { data }: PageProps = $props();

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

	function printReport(): void {
		window.print();
	}
</script>

<svelte:head>
	<title>{data.assignment.title} report — FaultLab</title>
</svelte:head>

<main class="page">
	<header class="hero">
		<div class="hero-copy">
			<p class="eyebrow">Teacher report</p>
			<h1>{data.assignment.title}</h1>
			<p class="lede">Printable assignment summary for {data.assignment.className}.</p>
		</div>
		<div class="hero-actions no-print">
			<a class="secondary-link" href={`/teacher/assignments/${data.assignment.id}`}>Back to dashboard</a>
			<a class="secondary-link" href={`/teacher/classes/${data.assignment.classId}`}>Back to class</a>
			<button class="action" type="button" onclick={printReport}>Print report</button>
		</div>
	</header>

	<section class="panel report-meta" aria-labelledby="details-heading">
		<h2 id="details-heading">Assignment details</h2>
		<dl class="meta-grid">
			<div class="meta-item">
				<dt>Class</dt>
				<dd>{data.assignment.className}</dd>
			</div>
			<div class="meta-item">
				<dt>Circuit</dt>
				<dd>{data.assignment.circuitId}</dd>
			</div>
			<div class="meta-item">
				<dt>Mode</dt>
				<dd>{data.assignment.settings.mode}</dd>
			</div>
			<div class="meta-item">
				<dt>Probe limit</dt>
				<dd>{data.assignment.settings.probeLimit}</dd>
			</div>
			<div class="meta-item">
				<dt>Due date</dt>
				<dd>{formatDueDate(data.assignment.settings.dueAt)}</dd>
			</div>
		</dl>
	</section>

	<section class="panel" aria-labelledby="stats-heading">
		<h2 id="stats-heading">Stats summary</h2>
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
			{#if data.stats.commonWrong.length === 0}
				<p class="panel-copy">No wrong diagnoses recorded.</p>
			{:else}
				<ul class="report-list">
					{#each data.stats.commonWrong as item (item.label)}
						<li class="report-row">
							<span class="row-main">{item.label}</span>
							<span class="row-meta">{item.count} {item.count === 1 ? 'student' : 'students'}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="panel" aria-labelledby="attention-heading">
			<h2 id="attention-heading">Students needing attention</h2>
			{#if data.stats.stuck.length === 0}
				<p class="panel-copy">No students currently flagged.</p>
			{:else}
				<ul class="report-list">
					{#each data.stats.stuck as student (student.nickname)}
						<li class="report-row">
							<span class="row-main">{student.nickname}</span>
							<span class="row-meta">Attempts: {student.attempts}, latest score: {student.latestScore}</span>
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
						</tr>
					</thead>
					<tbody>
						{#each data.records as record (record.id)}
							<tr>
								<td data-label="Nickname">{record.nickname}</td>
								<td data-label="Score">{record.score}</td>
								<td data-label="Completed">{formatDate(record.completedAt)}</td>
								<td data-label="Probes">{record.probeCount}</td>
								<td data-label="Result">{record.correct ? 'Correct' : 'Not correct'}</td>
								<td data-label="Wrong diagnoses" class="wrap-cell">{wrongGuessSummary(record.wrongGuesses)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>

	<p class="print-footer">FaultLab teacher report. Hidden fault details are not included.</p>
</main>

<style>
	.page {
		display: grid;
		gap: 1rem;
		padding: 1.25rem 1rem 2.5rem;
		max-width: 1100px;
		margin: 0 auto;
		color: #173224;
	}

	.hero {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: flex-start;
		padding: 1rem 1.1rem;
		border-radius: 1rem;
		border: 1px solid #cfe3d3;
		background: linear-gradient(180deg, #f8fcf9 0%, #edf7f0 100%);
	}

	.hero-copy {
		display: grid;
		gap: 0.4rem;
	}

	.hero-actions {
		display: flex;
		gap: 0.75rem 1rem;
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
		font-size: clamp(1.55rem, 4vw, 2.1rem);
		line-height: 1.15;
		color: #173224;
	}

	h2 {
		font-size: 1.1rem;
		color: #173224;
	}

	.lede,
	.panel-copy,
	.print-footer {
		color: #385547;
		line-height: 1.5;
	}

	.secondary-link {
		color: #1f5f3f;
		font-weight: 600;
		text-underline-offset: 0.18em;
	}

	.action {
		padding: 0.7rem 1rem;
		border-radius: 0.7rem;
		border: 1px solid #1f6a45;
		background: #1f6a45;
		color: #ffffff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}

	.action:hover {
		background: #19563a;
	}

	.action:focus-visible,
	.secondary-link:focus-visible {
		outline: 3px solid #1f6a45;
		outline-offset: 2px;
	}

	.panel {
		display: grid;
		gap: 0.8rem;
		padding: 1rem;
		border-radius: 1rem;
		border: 1px solid #d6e6da;
		background: #ffffff;
	}

	.meta-grid {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: 0.65rem 1rem;
	}

	.meta-item {
		display: grid;
		gap: 0.2rem;
		min-width: 0;
	}

	dt {
		font-size: 0.82rem;
		font-weight: 700;
		color: #456353;
		text-transform: uppercase;
		letter-spacing: 0.02em;
	}

	dd {
		margin: 0;
		color: #173224;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	.stats-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
		gap: 0.75rem;
	}

	.stat {
		padding: 0.8rem;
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
		font-size: 1.6rem;
		font-weight: 700;
		color: #173224;
		line-height: 1.1;
	}

	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 1rem;
	}

	.report-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.55rem;
	}

	.report-row {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.65rem 0.75rem;
		border-radius: 0.75rem;
		border: 1px solid #e1ece5;
		background: #fbfefd;
		flex-wrap: wrap;
	}

	.row-main {
		color: #173224;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.row-meta {
		color: #456353;
	}

	.table-wrap {
		overflow-x: auto;
	}

	.attempts-table {
		width: 100%;
		border-collapse: collapse;
		min-width: 680px;
	}

	.attempts-table th,
	.attempts-table td {
		padding: 0.7rem 0.6rem;
		text-align: left;
		vertical-align: top;
		border-bottom: 1px solid #dce9e1;
		color: #244233;
	}

	.attempts-table th {
		font-size: 0.82rem;
		text-transform: uppercase;
		letter-spacing: 0.02em;
		color: #456353;
		background: #f7faf8;
	}

	.wrap-cell {
		min-width: 12rem;
		overflow-wrap: anywhere;
	}

	.print-footer {
		font-size: 0.9rem;
		padding: 0 0.2rem;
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
			break-inside: avoid;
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

	@media print {
		.page {
			max-width: none;
			padding: 0;
			gap: 0.75rem;
			background: #ffffff;
			color: #000000;
		}

		.no-print {
			display: none !important;
		}

		.hero,
		.panel,
		.stat,
		.report-row,
		.attempts-table tr {
			background: #ffffff !important;
			box-shadow: none !important;
		}

		.hero,
		.panel {
			border: 1px solid #999999;
			border-radius: 0;
			padding: 0.75rem;
		}

		.stat,
		.report-row {
			border-color: #999999;
		}

		.lede,
		.panel-copy,
		.print-footer,
		.row-meta,
		.stat-label,
		dt,
		.attempts-table th,
		.attempts-table td {
			color: #000000;
		}

		.attempts-table {
			min-width: 0;
			font-size: 10pt;
		}

		.attempts-table th,
		.attempts-table td {
			padding: 0.35rem 0.3rem;
		}

		.attempts-table tr,
		.report-row,
		.meta-item,
		.stat {
			break-inside: avoid;
			page-break-inside: avoid;
		}

		.columns {
			grid-template-columns: 1fr 1fr;
			gap: 0.75rem;
		}

		.secondary-link,
		.action {
			color: #000000;
		}
	}
</style>
