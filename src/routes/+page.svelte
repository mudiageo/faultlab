<script lang="ts">
	import { flags } from '#lib/flags';
</script>

<main class="app-shell">
	<header class="hero">
		<p class="eyebrow">Ryze Hacks 2026</p>
		<h1>FaultLab</h1>
		<p class="lede">
			Find the hidden fault in a circuit. Probe, reason, and diagnose.
		</p>
	</header>

	<section class="status-card" aria-label="Build status">
		<h2>Scaffold ready</h2>
		<p>Core systems are being built. This deploy confirms the app shell, routing, and flags.</p>
		<ul>
			<li><span class="dot" data-on={flags.practiceMode}></span>Practice mode: {flags.practiceMode ? 'enabled' : 'off'}</li>
			<li><span class="dot" data-on={flags.bench3d}></span>3D bench: {flags.bench3d ? 'enabled' : 'hidden'}</li>
			<li><span class="dot" data-on={flags.aiPartner}></span>AI lab partner: {flags.aiPartner ? 'enabled' : 'hidden'}</li>
		</ul>
	</section>
</main>

<style>
	.app-shell {
		min-height: 100vh;
		padding: 2rem 1rem 3rem;
		max-width: 56rem;
		margin: 0 auto;
		font-family: "IBM Plex Sans", "Aptos", system-ui, sans-serif;
		color: #1c2a2f;
		background: linear-gradient(180deg, #f4f7f5 0%, #e9efec 100%);
	}
	.hero { padding: 2rem 0 1.5rem; }
	.eyebrow {
		margin: 0 0 0.5rem;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #4b6a64;
	}
	h1 {
		margin: 0;
		font-size: clamp(2.2rem, 8vw, 4rem);
		line-height: 0.95;
		letter-spacing: -0.03em;
		color: #16342f;
	}
	.lede { max-width: 34rem; font-size: 1.05rem; line-height: 1.6; margin: 1rem 0 0; }
	.status-card {
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 1rem;
		padding: 1.25rem;
		box-shadow: 0 8px 24px rgba(22, 52, 47, 0.06);
	}
	.status-card h2 { margin: 0 0 0.5rem; font-size: 1.1rem; color: #16342f; }
	.status-card p { margin: 0 0 1rem; line-height: 1.5; }
	ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.6rem; }
	li { display: flex; align-items: center; gap: 0.6rem; }
	.dot {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #b7c7c1;
		flex: 0 0 auto;
	}
	.dot[data-on='true'] { background: #1f8f6a; }
	:global(body) { margin: 0; background: #e9efec; }
	@media (min-width: 700px) {
		.app-shell { padding: 3rem 2rem 4rem; }
		.status-card { padding: 1.5rem; }
	}
</style>
