<script lang="ts">
	import { joinLiveSessionByCode, leaveStudentClass, studentAssignments, studentLiveSessionByCode, studentSession } from '#lib/student.remote.ts';
	import { goto } from '$app/navigation';

	let sessionPromise = $state(studentSession());
	let assignmentsPromise = $state(studentAssignments());
	let status = $state('');
	let busy = $state(false);
	let liveCode = $state('');
	let liveBusy = $state(false);
	let liveStatus = $state('');

	async function handleJoinLive(event: SubmitEvent) {
		event.preventDefault();
		liveBusy = true;
		liveStatus = '';
		try {
			const joined = await joinLiveSessionByCode({ code: liveCode.trim().toUpperCase() });
			const session = await studentLiveSessionByCode({ code: joined.code });
			if (!session) throw new Error('Live session not found.');
			await goto(`/?assignment=${encodeURIComponent(session.assignmentId)}&live=${encodeURIComponent(session.id)}&liveCode=${encodeURIComponent(session.code)}`);
		} catch (e) {
			liveStatus = e instanceof Error ? e.message : 'Could not join live challenge.';
		} finally {
			liveBusy = false;
		}
	}

	function refresh(): void {
		sessionPromise = studentSession();
		assignmentsPromise = studentAssignments();
	}

	async function handleLeave(): Promise<void> {
		const confirmed = window.confirm('Leave this class on this device?');
		if (!confirmed) return;
		busy = true;
		status = '';
		try {
			await leaveStudentClass();
			refresh();
		} catch (error) {
			status = error instanceof Error ? error.message : 'Could not leave the class.';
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
</script>

<svelte:head>
	<title>Student assignments — FaultLab</title>
</svelte:head>

<main class="student-page">
	<header class="hero">
		<div class="hero-copy">
			<p class="eyebrow">Student view</p>
			<h1>Your assignments</h1>
			<p class="lede">See the assignments for your class. Hidden fault details are never shown here.</p>
		</div>
		<div class="hero-actions">
			<a class="secondary-link" href="/">Back to lab</a>
		</div>
	</header>

	{#if status}
		<p class="status error" role="alert" aria-live="polite">{status}</p>
	{/if}

	{#await sessionPromise}
		<section class="panel" aria-label="Loading session">
			<p class="panel-copy">Loading your class session…</p>
		</section>
	{:then session}
		{#if !session}
			<section class="panel" aria-labelledby="join-needed-heading">
				<h2 id="join-needed-heading">Join a class first</h2>
				<p class="panel-copy">You need a class code from your teacher and a nickname. No account is required.</p>
				<a class="action primary" href="/join">Join a class</a>
			</section>
		{:else}
			<section class="panel session" aria-labelledby="session-heading">
				<div>
					<h2 id="session-heading">Class session</h2>
					<p class="panel-copy">
						<span class="meta-label">Nickname:</span> {session.nickname}
						<span class="sep" aria-hidden="true">•</span>
						<span class="meta-label">Class:</span> {session.className}
					</p>
				</div>
				<div class="session-actions">
					<button class="action" type="button" onclick={refresh} disabled={busy}>Refresh</button>
					<button class="action danger" type="button" onclick={handleLeave} disabled={busy}>Leave class</button>
					<a class="action secondary" href="/">Open lab</a>
				</div>
			</section>

			<section class="panel" aria-labelledby="live-heading">
				<h2 id="live-heading">Join live challenge</h2>
				<p class="panel-copy">Enter the live code from your teacher to join the active challenge.</p>
				<form class="live-form" onsubmit={handleJoinLive}>
					<label class="live-label" for="live-code">Live code</label>
					<div class="live-row">
						<input id="live-code" class="live-input" bind:value={liveCode} maxlength={12} autocomplete="off" placeholder="e.g. ABC123" />
						<button class="action primary" type="submit" disabled={liveBusy || !liveCode.trim()}>{liveBusy ? 'Joining…' : 'Join live challenge'}</button>
					</div>
				</form>
				{#if liveStatus}<p class="status error" role="alert">{liveStatus}</p>{/if}
			</section>

			<section class="panel" aria-labelledby="assignments-heading">
				<h2 id="assignments-heading">Assignments</h2>
				{#await assignmentsPromise}
					<p class="panel-copy">Loading assignments…</p>
				{:then assignments}
					{#if assignments.length === 0}
						<p class="panel-copy">No assignments yet. Check back after your teacher creates one.</p>
					{:else}
						<ul class="assignment-list">
							{#each assignments as assignment (assignment.id)}
								<li class="assignment-card">
									<h3 class="assignment-title">{assignment.title}</h3>
									<dl class="details">
										<div class="detail">
											<dt>Circuit</dt>
											<dd>{assignment.circuitId}</dd>
										</div>
										<div class="detail">
											<dt>Mode</dt>
											<dd>{assignment.settings.mode}</dd>
										</div>
										<div class="detail">
											<dt>Probe limit</dt>
											<dd>{assignment.settings.probeLimit}</dd>
										</div>
										<div class="detail">
											<dt>Due</dt>
											<dd>{formatDueDate(assignment.settings.dueAt)}</dd>
										</div>
									</dl>
									<a class="action primary" href={`/?assignment=${assignment.id}`}>Start assignment</a>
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
		{/if}
	{:catch error}
		<section class="panel" aria-label="Session error">
			<p class="status error" role="alert">
				{error instanceof Error ? error.message : 'Could not load your student session.'}
			</p>
			<a class="action" href="/join">Go to join page</a>
		</section>
	{/await}
</main>

<style>
	.student-page {
		display: grid;
		gap: 1rem;
		padding: 0.25rem 0 2rem;
		max-width: 980px;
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
	.panel-copy {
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

	.session {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: flex-start;
	}

	.session-actions {
		display: flex;
		gap: 0.65rem;
		flex-wrap: wrap;
	}

	.meta-label {
		font-weight: 700;
		color: #244233;
	}

	.sep {
		margin: 0 0.45rem;
		color: #6a8376;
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
		text-decoration: none;
		display: inline-flex;
		align-items: center;
	}

	.action.primary {
		background: #1f6a47;
		border-color: #1f6a47;
		color: #ffffff;
	}

	.action.danger {
		background: #fff8f7;
		border-color: #d8a79d;
		color: #7a2c1d;
	}

	.live-form { display:grid; gap:0.5rem; }
	.live-label { font-weight:700; color:#244233; }
	.live-row { display:flex; gap:0.65rem; flex-wrap:wrap; align-items:end; }
	.live-input { min-height:2.8rem; padding:0.65rem 0.8rem; border-radius:0.75rem; border:1px solid #8aa39a; font:inherit; min-width:12rem; text-transform:uppercase; letter-spacing:0.06em; }
	.live-input:focus-visible,.action:focus-visible,.secondary-link:focus-visible { outline:3px solid #1f6a45; outline-offset:2px; }
	.action:disabled {
		opacity: 0.7;
		cursor: progress;
	}

	.action:focus-visible,
	.secondary-link:focus-visible {
		outline: 3px solid #1f6a47;
		outline-offset: 2px;
	}

	.status {
		padding: 0.75rem 0.85rem;
		border-radius: 0.75rem;
		line-height: 1.45;
	}

	.status.error {
		background: #fff4f2;
		border: 1px solid #e7b8ad;
		color: #7a2c1d;
	}

	.assignment-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.85rem;
	}

	.assignment-card {
		display: grid;
		gap: 0.75rem;
		padding: 0.95rem;
		border-radius: 0.9rem;
		border: 1px solid #dbe8df;
		background: #fbfefd;
	}

	.assignment-title {
		font-size: 1.05rem;
		color: #173224;
	}

	.details {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
		gap: 0.7rem 1rem;
	}

	.detail {
		display: grid;
		gap: 0.2rem;
	}

	dt {
		font-weight: 700;
		color: #244233;
	}

	dd {
		margin: 0;
		color: #385547;
		word-break: break-word;
	}

	@media (max-width: 700px) {
		.hero,
		.session {
			flex-direction: column;
		}
	}

	@media (max-width: 420px) {
		.student-page {
			padding: 0.9rem 0.75rem 2rem;
		}

		.hero,
		.panel {
			padding: 0.9rem;
		}

		.action,
		.session-actions .action {
			width: 100%;
			justify-content: center;
		}

		.session-actions {
			width: 100%;
			flex-direction: column;
		}
	}
</style>
