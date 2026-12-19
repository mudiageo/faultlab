<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let refreshedAt = $state('');

	const lastUpdated = $derived(
		refreshedAt || new Date(data.generatedAt).toLocaleTimeString()
	);
	let refreshing = $state(false);

	async function refresh(): Promise<void> {
		refreshing = true;
		try {
			await invalidateAll();
			refreshedAt = new Date().toLocaleTimeString();
		} finally {
			refreshing = false;
		}
	}

	onMount(() => {
		const timer = setInterval(() => {
			void refresh();
		}, 3000);
		return () => clearInterval(timer);
	});
</script>

<svelte:head>
	<title>{data.assignment.title} live view — FaultLab</title>
</svelte:head>

<main class="page">
	<header class="hero">
		<div>
			<p class="eyebrow">Live challenge (anonymised)</p>
			<h1>{data.assignment.title}</h1>
			<p class="lede">{data.assignment.className} · {data.assignment.circuitId}. No student names are shown.</p>
		</div>
		<div class="hero-actions">
			<button class="secondary-link" type="button" onclick={refresh} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh now'}</button>
			<a class="secondary-link" href={`/teacher/assignments/${data.assignment.id}`}>Back to dashboard</a>
		</div>
	</header>

	<p class="live-note" aria-live="polite">Updates every 3 seconds. Last update: {lastUpdated}</p>

	{#if data.live}
		<section class="panel live-panel" aria-labelledby="live-session-heading">
			<h2 id="live-session-heading">Live session</h2>
			<p class="lede">Join code: <strong class="live-code">{data.live.code}</strong> <span class="sep">·</span> Students join at <strong>/student</strong> and enter this code.</p>
			<div class="stats" aria-label="Live session totals">
				<div class="stat"><p class="label">Joined</p><p class="value">{data.live.total}</p></div>
				<div class="stat"><p class="label">Submitted</p><p class="value">{data.live.submitted}</p></div>
				<div class="stat"><p class="label">Correct</p><p class="value">{data.live.correct}</p></div>
				<div class="stat"><p class="label">Avg score</p><p class="value">{data.live.avgScore}</p></div>
			</div>
		</section>
	{:else}
		<section class="panel" aria-label="Live session">
			<h2>Live session</h2>
			<p class="empty">No active live session. Start one from the teacher assignment page.</p>
		</section>
	{/if}

	<section class="stats" aria-label="Assignment totals">
		<div class="stat"><p class="label">Attempts</p><p class="value">{data.stats.attempts}</p></div>
		<div class="stat"><p class="label">Students participating</p><p class="value">{data.stats.uniqueStudents}</p></div>
		<div class="stat"><p class="label">Average score</p><p class="value">{data.stats.averageScore}</p></div>
		<div class="stat"><p class="label">Correct diagnosis</p><p class="value">{data.stats.correctRate}%</p></div>
	</section>

	<section class="panel" aria-labelledby="wrong-heading">
		<h2 id="wrong-heading">Common wrong diagnoses</h2>
		{#if data.stats.commonWrongDiagnoses.length === 0}
			<p class="empty">No wrong diagnoses recorded yet.</p>
		{:else}
			<ol class="wrong-list">
				{#each data.stats.commonWrongDiagnoses as item (item.label)}
					<li class="wrong-row"><span>{item.label}</span><strong>{item.count}</strong></li>
				{/each}
			</ol>
		{/if}
	</section>
</main>

<style>
	.page { max-width: 70rem; margin: 0 auto; padding: 1.25rem 1rem 3rem; color: #16312d; }
	.hero, .panel, .stat { background: #fbfdfc; border: 1px solid #c9d8d2; border-radius: 1rem; }
	.hero { display:flex; justify-content:space-between; gap:1rem; align-items:flex-start; padding:1.25rem; }
	.eyebrow { margin:0 0 0.35rem; color:#4f6763; font-size:0.8rem; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; }
	h1,h2,p { margin:0; }
	h1 { font-size:clamp(1.8rem,4vw,3rem); line-height:1.1; }
	.lede,.live-note,.label,.empty { color:#4f6763; }
	.lede { margin-top:0.5rem; }
	.hero-actions { display:flex; gap:0.75rem; flex-wrap:wrap; }
	.secondary-link { display:inline-flex; align-items:center; min-height:2.75rem; padding:0.7rem 1rem; border-radius:0.75rem; border:1px solid #b9cdc6; background:#fff; color:#1f5c50; font:inherit; font-weight:700; text-decoration:none; }
	.live-note { margin:1rem 0; }
	.stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(11rem,1fr)); gap:0.85rem; margin:1rem 0; }
	.stat { padding:1rem; }
	.label { font-size:0.85rem; font-weight:700; }
	.value { margin-top:0.35rem; font-size:2rem; font-weight:800; color:#16312d; }
	.panel { padding:1rem; }
	.wrong-list { list-style:none; padding:0; margin:0.85rem 0 0; display:grid; gap:0.6rem; }
	.wrong-row { display:flex; justify-content:space-between; gap:1rem; padding:0.8rem 0.9rem; background:#f4f8f6; border:1px solid #d8e5e0; border-radius:0.8rem; }
	.secondary-link:focus-visible { outline:2px solid #1f6a5a; outline-offset:2px; }
	@media (max-width:700px){ .hero{flex-direction:column;} }
</style>
