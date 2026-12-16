<script lang="ts">
	import type { LabStore } from '#lib/circuit/labStore.svelte';
	import { sanitizeContext } from '#lib/ai/context.ts';
	import { askPartner, type PartnerResponse } from '#lib/ai/partner.remote';
	import { ruleBasedHint } from '#lib/ai/ruleBased.ts';

	let { store, enabled }: { store: LabStore; enabled: boolean } = $props();

	let busy = $state(false);
	let reply = $state<PartnerResponse | null>(null);

	async function ask(): Promise<void> {
		if (!enabled || busy) return;
		busy = true;
		const context = store.partnerContext();
		try {
			reply = await askPartner(context);
		} catch {
			// Offline, no server or a failed request: never block the attempt.
			reply = {
				...ruleBasedHint(sanitizeContext(context)),
				source: 'rule-based',
				notice: 'AI is unavailable; using a local hint.'
			};
		} finally {
			busy = false;
		}
	}
</script>

<section class="panel" aria-labelledby="partner-heading">
	<h2 id="partner-heading">AI lab partner</h2>
	<p class="intro">Optional study hints. They never change your score or reveal the hidden fault.</p>

	<button type="button" class="ask-button" disabled={!enabled || busy} onclick={ask}>
		{busy ? 'Thinking…' : 'Ask lab partner'}
	</button>
	{#if !enabled}
		<p class="locked">Confirm you are 18 or older to use the AI lab partner.</p>
	{/if}

	<div class={['reply', { 'has-reply': reply !== null }]} aria-live="polite" aria-atomic="true">
		{#if reply}
			<p class="status-line">
				{reply.source === 'ai' ? 'AI hint' : 'Rule-based hint (offline)'}
			</p>
			<p class="message">{reply.message}</p>
			{#if reply.question}
				<p class="question">{reply.question}</p>
			{/if}
			{#if reply.notice}
				<p class="notice">{reply.notice}</p>
			{/if}
		{/if}
	</div>
</section>

<style>
	.panel {
		margin-top: 1rem;
		padding: 1rem;
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
		max-width: 100%;
	}
	h2 { margin: 0 0 0.4rem; font-size: 1.1rem; color: #16342f; }
	.intro, .locked, .notice {
		margin: 0 0 0.7rem;
		color: #4b6560;
		font-size: 0.88rem;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	.ask-button {
		min-height: 2.75rem;
		max-width: 100%;
		padding: 0.7rem 1rem;
		border-radius: 0.6rem;
		border: 2px solid #145f57;
		background: #196f66;
		color: #fff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.ask-button:hover:enabled { background: #145f57; }
	.ask-button:disabled { opacity: 0.55; cursor: not-allowed; }
	.ask-button:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}
	.reply.has-reply {
		margin-top: 0.8rem;
		padding-top: 0.8rem;
		border-top: 1px solid #dce8e3;
	}
	.status-line {
		margin: 0 0 0.45rem;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #4b6a64;
	}
	.message, .question {
		margin: 0 0 0.5rem;
		color: #23413d;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	.question { font-weight: 700; }
	.notice { margin-bottom: 0; }
	@media (prefers-reduced-motion: reduce) {
		.ask-button { transition: none; }
	}
</style>
