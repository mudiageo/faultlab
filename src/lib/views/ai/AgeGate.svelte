<script lang="ts">
	let { confirmed, onconfirm }: { confirmed: boolean; onconfirm: () => void } = $props();
</script>

{#if !confirmed}
	<section class="gate" aria-labelledby="age-gate-heading">
		<h2 id="age-gate-heading">Age confirmation</h2>
		<p class="gate-text">
			The optional AI lab partner is a university-level tool and is for users aged 18+.
			Please confirm you are 18 or older before using it. No account, name, email address or
			birthday is collected.
		</p>
		<button type="button" class="confirm-button" onclick={onconfirm}>
			I confirm I am 18 or older
		</button>
	</section>
{/if}

<style>
	.gate {
		margin-top: 1rem;
		padding: 1rem;
		background: #fffdf5;
		border: 1px solid #d8cf9e;
		border-radius: 0.9rem;
		max-width: 100%;
	}
	.gate h2 {
		margin: 0 0 0.5rem;
		font-size: 1.05rem;
		color: #3b3a20;
	}
	.gate-text {
		margin: 0 0 0.8rem;
		color: #3f4230;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	.confirm-button {
		min-height: 2.75rem;
		max-width: 100%;
		padding: 0.7rem 1rem;
		border-radius: 0.6rem;
		border: 2px solid #7a6c2e;
		background: #f6efcf;
		color: #29270e;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.confirm-button:hover { background: #efe5b8; }
	.confirm-button:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.confirm-button { transition: none; }
	}
</style>
