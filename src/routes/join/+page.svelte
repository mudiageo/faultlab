<script lang="ts">
	import { goto } from '$app/navigation';
	import { joinClassWithNickname } from '#lib/student.remote.ts';

	let joinCode = $state('');
	let nickname = $state('');
	let status = $state('');
	let busy = $state(false);

	async function handleJoin(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		status = '';
		busy = true;
		try {
			await joinClassWithNickname({ joinCode, nickname });
			await goto('/student');
		} catch (error) {
			status = error instanceof Error ? error.message : 'Could not join the class.';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Join class — FaultLab</title>
</svelte:head>

<main class="join-page">
	<header class="hero">
		<p class="eyebrow">Student join</p>
		<h1>Join your class</h1>
		<p class="lede">Enter the class code from your teacher and a nickname. No name, email, or birthday is needed.</p>
		<p class="back-link"><a href="/">Back to the lab</a></p>
	</header>

	<section class="panel" aria-labelledby="join-heading">
		<h2 id="join-heading">Class details</h2>
		<form class="form" onsubmit={handleJoin}>
			<label class="field">
				<span>Join code</span>
				<input
					class="input"
					type="text"
					name="join-code"
					required
					autocomplete="off"
					autocapitalize="characters"
					spellcheck="false"
					bind:value={joinCode}
					placeholder="Code from your teacher"
				/>
			</label>

			<label class="field">
				<span>Nickname</span>
				<input
					class="input"
					type="text"
					name="nickname"
					required
					maxlength="24"
					autocomplete="nickname"
					bind:value={nickname}
					placeholder="Short nickname"
				/>
			</label>

			<p class="privacy-note">Use a nickname only. Do not enter your real name or email address.</p>

			<button class="action primary" type="submit" disabled={busy}>
				{busy ? 'Joining…' : 'Join class'}
			</button>

			{#if status}
				<p class="status error" role="alert" aria-live="polite">{status}</p>
			{/if}
		</form>
	</section>
</main>

<style>
	.join-page {
		display: grid;
		gap: 1rem;
		padding: 1.25rem 1rem 2.5rem;
		max-width: 760px;
		margin: 0 auto;
	}

	.hero {
		display: grid;
		gap: 0.45rem;
		padding: 1.1rem 1.15rem;
		border-radius: 1rem;
		border: 1px solid #cfe3d3;
		background: linear-gradient(180deg, #f8fcf9 0%, #edf7f0 100%);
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
		font-size: clamp(1.6rem, 4vw, 2.3rem);
		line-height: 1.1;
		color: #173224;
	}

	h2 {
		font-size: 1.2rem;
		color: #173224;
	}

	.lede,
	.back-link,
	.privacy-note {
		color: #385547;
		line-height: 1.5;
	}

	.back-link a {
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

	.form {
		display: grid;
		gap: 0.9rem;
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
		padding: 0.72rem 1rem;
		border-radius: 0.75rem;
		border: 1px solid #1f6a47;
		background: #1f6a47;
		color: #ffffff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}

	.action:disabled {
		opacity: 0.7;
		cursor: progress;
	}

	.input:focus-visible,
	.action:focus-visible,
	.back-link a:focus-visible {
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

	@media (max-width: 420px) {
		.join-page {
			padding: 0.9rem 0.75rem 2rem;
		}

		.hero,
		.panel {
			padding: 0.9rem;
		}

		.action {
			width: 100%;
			justify-self: stretch;
		}
	}
</style>
