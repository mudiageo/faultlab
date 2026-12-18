<script lang="ts">
	import { AGE_GATE_KEY, isAgeConfirmed } from '#lib/ai/ageGate.ts';
	import { onMount } from 'svelte';

	let confirmed = $state(true); // default true to avoid flash; set on mount

	onMount(() => {
		try {
			confirmed = isAgeConfirmed(localStorage.getItem(AGE_GATE_KEY));
		} catch {
			confirmed = false;
		}
	});

	function confirm() {
		try { localStorage.setItem(AGE_GATE_KEY, '18+'); } catch {}
		confirmed = true;
	}
</script>

{#if !confirmed}
	<div class="gate-backdrop" role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
		<div class="gate-card">
			<p class="eyebrow">Before you continue</p>
			<h2 id="age-gate-title">Confirm you are 18 or older</h2>
			<p class="copy">
				FaultLab is for users aged 18+. It uses optional AI services that require adult users.
				No name, email, or birthday is collected for this confirmation.
			</p>
			<div class="actions">
				<button type="button" class="primary" onclick={confirm}>I am 18 or older</button>
				<a class="secondary" href="https://www.google.com">Leave</a>
			</div>
		</div>
	</div>
{/if}

<style>
	.gate-backdrop {
		position: fixed;
		inset: 0;
		z-index: 100;
		background: rgba(17, 32, 30, 0.42);
		display: grid;
		place-items: center;
		padding: 1rem;
	}
	.gate-card {
		width: min(100%, 32rem);
		background: #fff;
		border: 1px solid #d7e4e1;
		border-radius: 1.25rem;
		padding: 1.5rem;
		box-shadow: 0 20px 50px rgba(10, 25, 23, 0.18);
	}
	.eyebrow { margin: 0 0 0.4rem; font-size: 0.74rem; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #56706c; }
	h2 { margin: 0; font-size: 1.6rem; line-height: 1.2; color: #16312d; }
	.copy { margin: 0.8rem 0 0; color: #4f6762; line-height: 1.6; }
	.actions { display: flex; gap: 0.75rem; margin-top: 1.25rem; flex-wrap: wrap; }
	.primary, .secondary {
		display: inline-flex; align-items: center; justify-content: center;
		min-height: 2.75rem; padding: 0.7rem 1rem; border-radius: 0.85rem;
		font-weight: 700; text-decoration: none; border: 1px solid transparent; cursor: pointer;
	}
	.primary { background: #175a54; color: #f7fbfa; }
	.secondary { background: #f3f8f7; color: #24413d; border-color: #d7e4e1; }
</style>
