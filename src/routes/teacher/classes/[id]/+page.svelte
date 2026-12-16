<script lang="ts">
	import { allCircuitPresets } from '#lib/circuit/presets.ts';
	import type { PageProps } from './$types';
	import {
		classAssignments,
		classStudents,
		createAssignmentForTeacher,
		removeAssignmentForTeacher,
		teacherClasses
	} from '#lib/teacher.remote.ts';

	let { data }: PageProps = $props();

	const faultKinds = [
		{ value: 'sa0', label: 'Stuck-at 0' },
		{ value: 'sa1', label: 'Stuck-at 1' },
		{ value: 'open', label: 'Open circuit' },
		{ value: 'wrongGate', label: 'Wrong gate' },
		{ value: 'delay', label: 'Delay' },
		{ value: 'floatGnd', label: 'Float ground' },
		{ value: 'loading', label: 'Loading' }
	] as const;

	let title = $state('');
	let circuitId = $state(allCircuitPresets[0]?.id ?? '');
	let selectedFaults = $state<string[]>(faultKinds.map((fault) => fault.value));
	let probeLimit = $state(20);
	let mode = $state<'practice' | 'test'>('practice');
	let dueAtLocal = $state('');
	let status = $state('');
	let statusKind = $state<'info' | 'error'>('info');
	let busy = $state(false);

	let refreshKey = $state(0);
	let assignmentsPromise = $derived.by(() => {
		void refreshKey;
		return classAssignments({ classId: data.classId });
	});
	let studentsPromise = $derived.by(() => {
		void refreshKey;
		return classStudents({ classId: data.classId });
	});
	let classesPromise = $derived.by(() => {
		void refreshKey;
		return teacherClasses();
	});

	function showStatus(message: string, kind: 'info' | 'error' = 'info'): void {
		status = message;
		statusKind = kind;
	}

	function refreshAll(): void {
		refreshKey += 1;
	}

	function toggleFault(kind: string): void {
		if (selectedFaults.includes(kind)) {
			selectedFaults = selectedFaults.filter((value) => value !== kind);
		} else {
			selectedFaults = [...selectedFaults, kind];
		}
	}

	function toIsoOrNull(localValue: string): string | null {
		if (!localValue) return null;
		const date = new Date(localValue);
		if (Number.isNaN(date.getTime())) return null;
		return date.toISOString();
	}

	async function handleCreateAssignment(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		const cleanTitle = title.trim();
		if (!cleanTitle) {
			showStatus('Enter an assignment title.', 'error');
			return;
		}
		if (selectedFaults.length === 0) {
			showStatus('Select at least one fault kind.', 'error');
			return;
		}
		if (!Number.isInteger(probeLimit) || probeLimit < 1 || probeLimit > 100) {
			showStatus('Probe limit must be a whole number from 1 to 100.', 'error');
			return;
		}

		busy = true;
		status = '';
		try {
			await createAssignmentForTeacher({
				classId: data.classId,
				input: {
					title: cleanTitle,
					circuitId,
					faults: selectedFaults.map((kind) => ({ kind })),
					settings: {
						probeLimit,
						mode,
						dueAt: toIsoOrNull(dueAtLocal)
					}
				}
			});
			title = '';
			dueAtLocal = '';
			showStatus('Assignment created.');
			refreshKey += 1;
		} catch (error) {
			showStatus(error instanceof Error ? error.message : 'Could not create the assignment.', 'error');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteAssignment(assignmentId: string, assignmentTitle: string): Promise<void> {
		const confirmed = window.confirm(`Delete assignment "${assignmentTitle}"?`);
		if (!confirmed) return;
		busy = true;
		status = '';
		try {
			await removeAssignmentForTeacher({ assignmentId });
			showStatus('Assignment deleted.');
			refreshKey += 1;
		} catch (error) {
			showStatus(error instanceof Error ? error.message : 'Could not delete the assignment.', 'error');
		} finally {
			busy = false;
		}
	}

	function formatDueDate(value: string | null): string {
		if (!value) return 'No due date';
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return 'No due date';
		return date.toLocaleString();
	}

	function faultSummary(faults: Array<{ kind: string }>): string {
		if (faults.length === 0) return 'No fault filter';
		return faults.map((fault) => fault.kind).join(', ');
	}
</script>

<svelte:head>
	<title>Class details — FaultLab</title>
</svelte:head>

<main class="class-page">
	<header class="hero">
		<div class="hero-copy">
			<p class="eyebrow">Teacher class</p>
			{#await classesPromise}
				<h1>Class details</h1>
			{:then classes}
				{@const current = classes.find((entry) => entry.id === data.classId)}
				<h1>{current?.name ?? 'Class details'}</h1>
				<p class="lede">
					{#if current}
						Share join code <code class="join-code">{current.joinCode}</code> with students. Students join
						with a nickname only.
					{:else}
						Manage assignments and review who has joined this class.
					{/if}
				</p>
			{:catch}
				<h1>Class details</h1>
				<p class="lede">Manage assignments and review who has joined this class.</p>
			{/await}
		</div>
		<div class="hero-actions">
			<a class="secondary-link" href="/teacher">All classes</a>
			<a class="secondary-link" href="/">Back to lab</a>
		</div>
	</header>

	{#if status}
		<p class={`status ${statusKind}`} role={statusKind === 'error' ? 'alert' : 'status'} aria-live="polite">
			{status}
		</p>
	{/if}

	<section class="panel" aria-labelledby="assignment-builder-heading">
		<div class="section-head">
			<div>
				<h2 id="assignment-builder-heading">Create assignment</h2>
				<p class="panel-copy">
					Choose the circuit, allowed fault kinds, and attempt settings. Fault filters limit which kinds
					may be used; hidden fault details are never shown.
				</p>
			</div>
			<button class="action subtle" type="button" onclick={refreshAll} disabled={busy}>Refresh</button>
		</div>

		<form class="form" onsubmit={handleCreateAssignment}>
			<label class="field">
				<span>Assignment title</span>
				<input class="input" type="text" maxlength="80" required bind:value={title} />
			</label>

			<label class="field">
				<span>Circuit</span>
				<select class="input" bind:value={circuitId} required>
					{#each allCircuitPresets as preset (preset.id)}
						<option value={preset.id}>{preset.label}</option>
					{/each}
				</select>
			</label>

			<fieldset class="fieldset">
				<legend>Allowed fault kinds</legend>
				<p class="field-help">Select one or more kinds. This is only a filter, not a fault reveal.</p>
				<div class="checkbox-grid">
					{#each faultKinds as fault (fault.value)}
						<label class="checkbox-label">
							<input
								type="checkbox"
								checked={selectedFaults.includes(fault.value)}
								onchange={() => toggleFault(fault.value)}
							/>
							<span>{fault.label}</span>
						</label>
					{/each}
				</div>
			</fieldset>

			<div class="field-row">
				<label class="field">
					<span>Probe limit</span>
					<input class="input" type="number" min="1" max="100" required bind:value={probeLimit} />
				</label>

				<label class="field">
					<span>Due date (optional)</span>
					<input class="input" type="datetime-local" bind:value={dueAtLocal} />
				</label>
			</div>

			<fieldset class="fieldset">
				<legend>Mode</legend>
				<div class="radio-row">
					<label class="radio-label">
						<input type="radio" name="mode" value="practice" bind:group={mode} />
						<span>Practice</span>
					</label>
					<label class="radio-label">
						<input type="radio" name="mode" value="test" bind:group={mode} />
						<span>Test</span>
					</label>
				</div>
			</fieldset>

			<button class="action primary" type="submit" disabled={busy}>Create assignment</button>
		</form>
	</section>

	<div class="columns">
		<section class="panel" aria-labelledby="assignments-heading">
			<h2 id="assignments-heading">Assignments</h2>
			{#await assignmentsPromise}
				<p class="panel-copy">Loading assignments…</p>
			{:then assignments}
				{#if assignments.length === 0}
					<p class="panel-copy">No assignments yet.</p>
				{:else}
					<ul class="item-list">
						{#each assignments as assignment (assignment.id)}
							<li class="item-card">
								<div class="item-main">
									<h3 class="item-title">{assignment.title}</h3>
									<p class="meta"><span class="meta-label">Circuit:</span> {assignment.circuitId}</p>
									<p class="meta"><span class="meta-label">Mode:</span> {assignment.settings.mode}</p>
									<p class="meta"><span class="meta-label">Probe limit:</span> {assignment.settings.probeLimit}</p>
									<p class="meta"><span class="meta-label">Due:</span> {formatDueDate(assignment.settings.dueAt)}</p>
									<p class="meta"><span class="meta-label">Allowed fault kinds:</span> {faultSummary(assignment.faults)}</p>
								</div>
								<div class="item-actions">
									<a class="secondary-link" href={`/teacher/assignments/${assignment.id}`}>Dashboard</a>
									<button
										class="action danger"
										type="button"
										disabled={busy}
										onclick={() => handleDeleteAssignment(assignment.id, assignment.title)}
									>
										Delete assignment
									</button>
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			{:catch error}
				<p class="status error" role="alert">
					{error instanceof Error ? error.message : 'Could not load assignments.'}
				</p>
			{/await}
		</section>

		<section class="panel" aria-labelledby="students-heading">
			<h2 id="students-heading">Students</h2>
			<p class="panel-copy">Nicknames only. No student emails or personal profiles are collected.</p>
			{#await studentsPromise}
				<p class="panel-copy">Loading students…</p>
			{:then students}
				{#if students.length === 0}
					<p class="panel-copy">No students have joined yet.</p>
				{:else}
					<ul class="student-list">
						{#each students as student (student.id)}
							<li class="student-row">
								<span class="student-name">{student.nickname}</span>
								<span class="student-id">Joined record</span>
							</li>
						{/each}
					</ul>
				{/if}
			{:catch error}
				<p class="status error" role="alert">
					{error instanceof Error ? error.message : 'Could not load students.'}
				</p>
			{/await}
		</section>
	</div>
</main>

<style>
	.class-page {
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
	}

	.hero-actions {
		display: flex;
		gap: 0.9rem;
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
	p {
		margin: 0;
	}

	h1 {
		font-size: clamp(1.6rem, 4vw, 2.3rem);
		line-height: 1.1;
		color: #173224;
	}

	h2 {
		font-size: 1.2rem;
		color: #173224;
	}

	.lede,
	.panel-copy,
	.meta,
	.field-help {
		color: #385547;
		line-height: 1.5;
	}

	.secondary-link {
		color: #1f5f3f;
		font-weight: 600;
		text-underline-offset: 0.18em;
	}

	.panel {
		display: grid;
		gap: 0.9rem;
		padding: 1rem;
		border-radius: 1rem;
		border: 1px solid #d6e6da;
		background: #ffffff;
	}

	.section-head {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		align-items: flex-start;
		flex-wrap: wrap;
	}

	.form {
		display: grid;
		gap: 0.9rem;
	}

	.field-row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 0.85rem;
	}

	.field {
		display: grid;
		gap: 0.35rem;
		color: #244233;
		font-weight: 600;
	}

	.input {
		width: 100%;
		min-width: 0;
		padding: 0.7rem 0.8rem;
		border-radius: 0.7rem;
		border: 1px solid #9db8a8;
		background: #fbfefd;
		color: #173224;
		font: inherit;
	}

	.fieldset {
		margin: 0;
		padding: 0.85rem;
		border-radius: 0.85rem;
		border: 1px solid #d6e6da;
		display: grid;
		gap: 0.65rem;
	}

	.fieldset legend {
		padding: 0 0.35rem;
		color: #244233;
		font-weight: 700;
	}

	.checkbox-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 0.6rem 1rem;
	}

	.checkbox-label,
	.radio-label {
		display: flex;
		gap: 0.55rem;
		align-items: flex-start;
		color: #244233;
	}

	.radio-row {
		display: flex;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.action {
		justify-self: start;
		padding: 0.7rem 1rem;
		border-radius: 0.75rem;
		border: 1px solid #7da58f;
		background: #f4faf6;
		color: #173224;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}

	.action.primary {
		background: #1f6a47;
		border-color: #1f6a47;
		color: #ffffff;
	}

	.action.subtle {
		padding: 0.55rem 0.85rem;
	}

	.action.danger {
		background: #fff8f7;
		border-color: #d8a79d;
		color: #7a2c1d;
	}

	.action:disabled {
		opacity: 0.7;
		cursor: progress;
	}

	.input:focus-visible,
	.action:focus-visible,
	.secondary-link:focus-visible,
	.checkbox-label input:focus-visible,
	.radio-label input:focus-visible {
		outline: 3px solid #1f6a47;
		outline-offset: 2px;
	}

	.status {
		padding: 0.75rem 0.85rem;
		border-radius: 0.75rem;
		line-height: 1.45;
	}

	.status.info {
		background: #f2f9f5;
		border: 1px solid #c8ddcf;
		color: #204635;
	}

	.status.error {
		background: #fff4f2;
		border: 1px solid #e7b8ad;
		color: #7a2c1d;
	}

	.columns {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
		gap: 1rem;
		align-items: start;
	}

	.item-list,
	.student-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.8rem;
	}

	.item-card {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: flex-start;
		padding: 0.95rem;
		border-radius: 0.9rem;
		border: 1px solid #dbe8df;
		background: #fbfefd;
	}

	.item-actions {
		display: flex;
		gap: 0.75rem 1rem;
		align-items: center;
		flex-wrap: wrap;
		justify-content: flex-end;
	}

	.item-main {
		display: grid;
		gap: 0.35rem;
		min-width: 0;
	}

	.item-title {
		font-size: 1.03rem;
		color: #173224;
	}

	.meta-label {
		font-weight: 600;
		color: #244233;
	}

	.join-code {
		display: inline-block;
		padding: 0.1rem 0.4rem;
		border-radius: 0.4rem;
		background: #edf6f0;
		border: 1px solid #cfe1d5;
		color: #173224;
	}

	.student-row {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.75rem 0;
		border-bottom: 1px solid #e3ece6;
	}

	.student-row:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}

	.student-name {
		font-weight: 600;
		color: #173224;
		word-break: break-word;
	}

	.student-id {
		color: #587265;
		font-size: 0.92rem;
	}

	@media (max-width: 900px) {
		.columns {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 700px) {
		.hero,
		.item-card,
		.student-row {
			flex-direction: column;
		}
	}

	@media (max-width: 420px) {
		.class-page {
			padding: 0.9rem 0.75rem 2rem;
		}

		.hero,
		.panel {
			padding: 0.9rem;
		}

		.action {
			width: 100%;
			justify-self: stretch;
			justify-content: center;
		}
	}
</style>
