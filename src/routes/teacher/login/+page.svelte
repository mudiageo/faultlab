<script lang="ts">
	import { goto } from '$app/navigation';
	import { authClient } from '#lib/auth-client.ts';

	let signInEmail = $state('');
	let signInPassword = $state('');
	let signUpName = $state('');
	let signUpEmail = $state('');
	let signUpPassword = $state('');
	let signInStatus = $state('');
	let signUpStatus = $state('');
	let signInBusy = $state(false);
	let signUpBusy = $state(false);

	async function handleSignIn(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		signInStatus = '';
		signInBusy = true;
		try {
			const result = await authClient.signIn.email({
				email: signInEmail,
				password: signInPassword
			});
			if (result.error) {
				signInStatus = result.error.message ?? 'Sign-in failed. Check your email and password.';
				return;
			}
			await goto('/teacher');
		} catch {
			signInStatus = 'Sign-in failed. Check your connection and try again.';
		} finally {
			signInBusy = false;
		}
	}

	async function handleSignUp(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		signUpStatus = '';
		signUpBusy = true;
		try {
			const result = await authClient.signUp.email({
				name: signUpName,
				email: signUpEmail,
				password: signUpPassword
			});
			if (result.error) {
				signUpStatus =
					result.error.message ?? 'Registration failed. Access is limited to configured teacher emails.';
				return;
			}
			await goto('/teacher');
		} catch {
			signUpStatus = 'Registration failed. Check your connection and try again.';
		} finally {
			signUpBusy = false;
		}
	}
</script>

<svelte:head>
	<title>Teacher sign-in — FaultLab</title>
</svelte:head>

<main class="auth-page">
	<header class="hero">
		<p class="eyebrow">Teacher access</p>
		<h1>Sign in to FaultLab</h1>
		<p class="lede">
			Teacher accounts are for class setup and assignment management. Students do not need an
			account.
		</p>
		<p class="back-link"><a href="/">Back to the lab</a></p>
	</header>

	<div class="panels">
		<section class="panel" aria-labelledby="sign-in-heading">
			<h2 id="sign-in-heading">Sign in</h2>
			<p class="panel-copy">Use your configured teacher email and password.</p>
			<form class="form" onsubmit={handleSignIn}>
				<label class="field">
					<span>Email</span>
					<input
						class="input"
						type="email"
						name="email"
						autocomplete="email"
						required
						bind:value={signInEmail}
					/>
				</label>
				<label class="field">
					<span>Password</span>
					<input
						class="input"
						type="password"
						name="password"
						autocomplete="current-password"
						required
						bind:value={signInPassword}
					/>
				</label>
				<button class="action primary" type="submit" disabled={signInBusy}>
					{signInBusy ? 'Signing in…' : 'Sign in'}
				</button>
				{#if signInStatus}
					<p class="status error" role="alert" aria-live="polite">{signInStatus}</p>
				{/if}
			</form>
		</section>

		<section class="panel" aria-labelledby="sign-up-heading">
			<h2 id="sign-up-heading">Teacher registration</h2>
			<p class="panel-copy">
				Registration is restricted to configured teacher emails. If your email is not configured,
				registration will be rejected.
			</p>
			<form class="form" onsubmit={handleSignUp}>
				<label class="field">
					<span>Name</span>
					<input
						class="input"
						type="text"
						name="name"
						autocomplete="name"
						required
						maxlength="80"
						bind:value={signUpName}
					/>
				</label>
				<label class="field">
					<span>Email</span>
					<input
						class="input"
						type="email"
						name="email"
						autocomplete="email"
						required
						bind:value={signUpEmail}
					/>
				</label>
				<label class="field">
					<span>Password</span>
					<input
						class="input"
						type="password"
						name="password"
						autocomplete="new-password"
						required
						minlength="8"
						bind:value={signUpPassword}
					/>
				</label>
				<button class="action" type="submit" disabled={signUpBusy}>
					{signUpBusy ? 'Creating account…' : 'Create teacher account'}
				</button>
				{#if signUpStatus}
					<p class="status error" role="alert" aria-live="polite">{signUpStatus}</p>
				{/if}
			</form>
		</section>
	</div>
</main>

<style>
	.auth-page {
		display: grid;
		gap: 1.25rem;
		padding: 1.25rem 1rem 2.5rem;
		max-width: 1100px;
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
		font-size: clamp(1.6rem, 4vw, 2.4rem);
		line-height: 1.1;
		color: #173224;
	}

	h2 {
		font-size: 1.2rem;
		color: #173224;
	}

	.lede,
	.panel-copy,
	.back-link {
		color: #385547;
		line-height: 1.5;
	}

	.back-link a {
		color: #1f5f3f;
		font-weight: 600;
		text-underline-offset: 0.18em;
	}

	.panels {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		gap: 1rem;
		align-items: start;
	}

	.panel {
		display: grid;
		gap: 0.85rem;
		padding: 1rem;
		border-radius: 1rem;
		border: 1px solid #d6e6da;
		background: #ffffff;
	}

	.form {
		display: grid;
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

	.action {
		justify-self: start;
		padding: 0.72rem 1rem;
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
		.auth-page {
			padding: 0.9rem 0.75rem 2rem;
		}

		.panel,
		.hero {
			padding: 0.9rem;
		}

		.action {
			width: 100%;
			justify-self: stretch;
		}
	}
</style>
