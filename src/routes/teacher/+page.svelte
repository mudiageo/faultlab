<script lang="ts">
	import { authClient } from '#lib/auth-client.ts';
	import { createClassForTeacher, removeClassForTeacher, teacherClasses } from '#lib/teacher.remote.ts';

	let className = $state('');
	let status = $state('');
	let statusKind = $state<'info' | 'error'>('info');
	let busy = $state(false);
	let classesPromise = $state(teacherClasses());

	function showStatus(message: string, kind: 'info' | 'error' = 'info'): void {
		status = message;
		statusKind = kind;
	}

	function refreshClasses(): void {
		classesPromise = teacherClasses();
	}

	async function handleSignOut(): Promise<void> {
		status = '';
		busy = true;
		try {
			await authClient.signOut();
			window.location.href = '/teacher/login';
		} catch {
			showStatus('Sign-out failed. Check your connection and try again.', 'error');
		} finally {
			busy = false;
		}
	}

	async function handleCreateClass(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		const name = className.trim();
		if (!name) {
			showStatus('Enter a class name before creating a class.', 'error');
			return;
		}
		busy = true;
		status = '';
		try {
			await createClassForTeacher({ name });
			className = '';
			showStatus('Class created.');
			refreshClasses();
		} catch (error) {
			showStatus(error instanceof Error ? error.message : 'Could not create the class.', 'error');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteClass(classId: string, name: string): Promise<void> {
		const confirmed = window.confirm(`Delete "${name}"? This removes the class record.`);
		if (!confirmed) return;
		busy = true;
		status = '';
		try {
			await removeClassForTeacher({ classId });
			showStatus('Class deleted.');
			refreshClasses();
		} catch (error) {
			showStatus(error instanceof Error ? error.message : 'Could not delete the class.', 'error');
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Teacher dashboard — FaultLab</title>
</svelte:head>

<main class="teacher-page">
	<header class="hero">
		<div class="hero-copy">
			<p class="eyebrow">Teacher dashboard</p>
			<h1>Your classes</h1>
			<p class="lede">Create classes, share join codes, and manage assignments for FaultLab.</p>
		</div>
		<div class="hero-actions">
			<a class="secondary-link" href="/">Back to lab</a>
			<button class="action" type="button" onclick={handleSignOut} disabled={busy}>Sign out</button>
		</div>
	</header>

	<section class="panel" aria-labelledby="create-class-heading">
		<h2 id="create-class-heading">Create a class</h2>
		<p class="panel-copy">Students join with a class code and a nickname only.</p>
		<form class="create-form" onsubmit={handleCreateClass}>
			<label class="field">
				<span>Class name</span>
				<input
					class="input"
					type="text"
					name="class-name"
					maxlength="60"
					required
					bind:value={className}
					placeholder="For example: Year 10 Electronics"
				/>
			</label>
			<button class="action primary" type="submit" disabled={busy}>Create class</button>
		</form>
	</section>

	{#if status}
		<p class={`status ${statusKind}`} role={statusKind === 'error' ? 'alert' : 'status'} aria-live="polite">
			{status}
		</p>
	{/if}

	<section class="panel" aria-labelledby="classes-heading">
		<div class="section-head">
			<h2 id="classes-heading">Existing classes</h2>
			<button class="action subtle" type="button" onclick={refreshClasses} disabled={busy}>Refresh</button>
		</div>

		{#await classesPromise}
			<p class="panel-copy">Loading classes…</p>
		{:then classes}
			{#if classes.length === 0}
				<p class="panel-copy">No classes yet. Create one to get a join code.</p>
			{:else}
				<ul class="class-list">
					{#each classes as schoolClass (schoolClass.id)}
						<li class="class-card">
							<div class="class-main">
								<h3 class="class-name">
									<a class="class-link" href={`/teacher/classes/${schoolClass.id}`}>{schoolClass.name}</a>
								</h3>
								<p class="meta">
									<span class="meta-label">Join code:</span>
									<code class="join-code">{schoolClass.joinCode}</code>
								</p>
							</div>
							<div class="class-actions">
								<a class="action link-action" href={`/teacher/classes/${schoolClass.id}`}>Open class</a>
								<button
									class="action danger"
									type="button"
									disabled={busy}
									onclick={() => handleDeleteClass(schoolClass.id, schoolClass.name)}
								>
									Delete
								</button>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		{:catch error}
			<p class="status error" role="alert">
				{error instanceof Error ? error.message : 'Could not load classes.'}
			</p>
		{/await}
	</section>
</main>

<style>
	.teacher-page {
		display: grid;
		gap: 1rem;
		padding: 1.25rem 1rem 2.5rem;
		max-width: 1100px;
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
	.meta {
		color: #385547;
		line-height: 1.5;
	}

	.panel {
		display: grid;
		gap: 0.85rem;
		padding: 1rem;
		border-radius: 1rem;
		border: 1px solid #d6e6da;
		background: #ffffff;
	}

	.section-head {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		align-items: center;
		flex-wrap: wrap;
	}

	.create-form {
		display: grid;
		gap: 0.85rem;
		max-width: 36rem;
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

	.secondary-link,
	.class-link {
		color: #1f5f3f;
		font-weight: 600;
		text-underline-offset: 0.18em;
	}

	.input:focus-visible,
	.action:focus-visible,
	.secondary-link:focus-visible,
	.class-link:focus-visible {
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

	.class-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.85rem;
	}

	.class-card {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: flex-start;
		padding: 0.95rem;
		border-radius: 0.9rem;
		border: 1px solid #dbe8df;
		background: #fbfefd;
	}

	.class-main {
		display: grid;
		gap: 0.4rem;
		min-width: 0;
	}

	.class-name {
		font-size: 1.05rem;
		color: #173224;
	}

	.meta-label {
		font-weight: 600;
	}

	.join-code {
		display: inline-block;
		padding: 0.15rem 0.45rem;
		border-radius: 0.45rem;
		background: #edf6f0;
		border: 1px solid #cfe1d5;
		color: #173224;
		font-size: 0.95em;
		word-break: break-word;
	}

	.class-actions {
		display: flex;
		gap: 0.6rem;
		flex-wrap: wrap;
		justify-content: flex-end;
	}

	.link-action {
		display: inline-flex;
		align-items: center;
	}

	@media (max-width: 700px) {
		.hero,
		.class-card {
			flex-direction: column;
		}

		.class-actions {
			justify-content: flex-start;
		}
	}

	@media (max-width: 420px) {
		.teacher-page {
			padding: 0.9rem 0.75rem 2rem;
		}

		.hero,
		.panel {
			padding: 0.9rem;
		}

		.action,
		.class-actions .action {
			width: 100%;
			justify-self: stretch;
			justify-content: center;
		}

		.class-actions {
			width: 100%;
			flex-direction: column;
		}
	}
</style>
