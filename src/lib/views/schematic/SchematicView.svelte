<script lang="ts">
	import type { LabStore } from '#lib/circuit/labStore.svelte';
	import type { Component, LogicValue } from '#lib/circuit/types';

	let { store }: { store: LabStore } = $props();

	function readingText(value: LogicValue | number | null): string {
		return value === null ? '—' : String(value);
	}

	function nodeReading(node: string): string {
		return readingText(store.attempt.lastReading(node));
	}

	function componentNodes(component: Component): { id: string; label: string; reading: string }[] {
		if (component.type === 'switch') {
			const value = store.attempt.inputs[component.id] ?? 0;
			return [{ id: component.id, label: component.label ?? component.id, reading: String(value) }];
		}
		if (component.type === 'source') {
			const value = store.attempt.inputs[component.id] ?? 0;
			return [{ id: component.id, label: component.label ?? component.id, reading: String(value) }];
		}
		return component.pins.map((pin) => {
			const id = `${component.id}.${pin.id}`;
			return {
				id,
				label: pin.label ?? pin.id,
				reading: nodeReading(id)
			};
		});
	}

	function componentTitle(component: Component): string {
		return component.label ? `${component.label} (${component.type})` : `${component.id} (${component.type})`;
	}

	function isSelected(node: string): boolean {
		return store.selectedNode === node;
	}

	const inputComponents = $derived(store.attempt.preset.circuit.components.filter((c) => c.type === 'switch' || c.type === 'source'));
	const otherComponents = $derived(store.attempt.preset.circuit.components.filter((c) => c.type !== 'switch'));
</script>

<section class="schematic" aria-labelledby="schematic-heading">
	<div class="section-head">
		<h2 id="schematic-heading">2D schematic</h2>
		<p class="hint">Select a node, then probe it. Readings show the last logged value.</p>
	</div>

	<div class="group">
		<h3>Inputs</h3>
		<div class="component-grid">
			{#each inputComponents as component (component.id)}
				<div class="component-card input-card">
					<p class="component-title">{componentTitle(component)}</p>
					<button
						type="button"
						class="node-button input-toggle"
						onclick={() => store.toggleInput(component.id)}
						aria-label={`Toggle input ${component.label ?? component.id}, current value ${store.attempt.inputs[component.id] ?? 0}`}
					>
						<span class="node-label">{component.label ?? component.id}</span>
						<span class="node-reading">Value: {store.attempt.inputs[component.id] ?? 0}</span>
						<span class="node-meta">toggle</span>
					</button>
				</div>
			{/each}
		</div>
	</div>

	<div class="group">
		<h3>Components and probe points</h3>
		<div class="component-grid">
			{#each otherComponents as component (component.id)}
				<div class="component-card">
					<p class="component-title">{componentTitle(component)}</p>
					<div class="pin-list">
						{#each componentNodes(component) as node (node.id)}
							<button
								type="button"
								class={['node-button', { selected: isSelected(node.id) }]}
								aria-pressed={isSelected(node.id)}
								onclick={() => store.selectNode(node.id)}
								aria-label={`Select node ${node.id}, last reading ${node.reading}`}
							>
								<span class="node-label">{node.label}</span>
								<span class="node-id">{node.id}</span>
								<span class="node-reading">Reading: {node.reading}</span>
							</button>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</div>

	<div class="probe-bar">
		<p class="selected-node">
			Selected node: <strong>{store.selectedNode ?? 'none'}</strong>
			{#if store.selectedNode}
				<span class="selected-reading">(last reading: {nodeReading(store.selectedNode)})</span>
			{/if}
		</p>
		<button
			type="button"
			class="probe-button"
			onclick={() => store.probe()}
			disabled={!store.canProbe}
		>
			Probe selected node
		</button>
		{#if store.probeLimit !== null}
			<span class="probe-limit">Probes: {store.probeCount}/{store.probeLimit}</span>
		{/if}
	</div>

	<div class="group">
		<h3>Wiring (nets)</h3>
		<ul class="net-list">
			{#each store.attempt.preset.circuit.nets as net (net.id)}
				<li class="net-item">
					<span class="net-name">{net.label ?? net.id}</span>
					<span class="net-id">({net.id})</span>
					<span class="net-pins">: {net.pins.join(', ')}</span>
				</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.schematic {
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
		padding: 1rem;
	}
	.section-head h2,
	.group h3 {
		margin: 0;
		color: #16342f;
	}
	.section-head h2 { font-size: 1.15rem; }
	.group h3 { font-size: 0.98rem; margin-bottom: 0.6rem; }
	.hint {
		margin: 0.35rem 0 0;
		color: #3f5a56;
		font-size: 0.92rem;
		line-height: 1.45;
	}
	.group { margin-top: 1rem; }
	.component-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.75rem;
	}
	.component-card {
		border: 1px solid #d5e2dc;
		border-radius: 0.75rem;
		padding: 0.75rem;
		background: #f7faf9;
	}
	.component-title {
		margin: 0 0 0.6rem;
		font-weight: 700;
		color: #1c3a36;
		font-size: 0.95rem;
	}
	.pin-list {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.node-button {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.15rem;
		min-width: 8.5rem;
		padding: 0.6rem 0.7rem;
		border-radius: 0.6rem;
		border: 2px solid #8aa39a;
		background: #ffffff;
		color: #183330;
		cursor: pointer;
		text-align: left;
		font: inherit;
	}
	.node-button:hover { background: #eef6f2; }
	.node-button:focus-visible,
	.probe-button:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}
	.node-button.selected {
		border-color: #0f766e;
		background: #e6f5f1;
		box-shadow: inset 0 0 0 1px #0f766e;
	}
	.input-toggle {
		min-width: 10rem;
		border-color: #5f8f7e;
	}
	.node-label { font-weight: 700; font-size: 0.95rem; }
	.node-id { font-size: 0.78rem; color: #56706a; word-break: break-word; }
	.node-reading { font-size: 0.86rem; color: #1f4a44; }
	.node-meta { font-size: 0.75rem; color: #56706a; text-transform: uppercase; letter-spacing: 0.04em; }
	.probe-bar {
		margin-top: 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		align-items: flex-start;
		padding: 0.85rem;
		background: #eef5f2;
		border-radius: 0.75rem;
		border: 1px solid #cfddd7;
	}
	.selected-node { margin: 0; color: #23413d; line-height: 1.45; }
	.selected-reading { color: #45645e; }
	.probe-button {
		padding: 0.7rem 1rem;
		border-radius: 0.6rem;
		border: 2px solid #145f57;
		background: #196f66;
		color: #ffffff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.probe-button:hover:enabled { background: #145f57; }
	.probe-button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}
	.net-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.45rem;
	}
	.net-item {
		padding: 0.55rem 0.7rem;
		background: #f6f9f8;
		border: 1px solid #dbe7e2;
		border-radius: 0.55rem;
		color: #29423e;
		line-height: 1.45;
		font-size: 0.9rem;
		word-break: break-word;
	}
	.net-name { font-weight: 700; }
	.net-id { color: #5a726d; }

	@media (min-width: 700px) {
		.component-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.probe-bar {
			flex-direction: row;
			justify-content: space-between;
			align-items: center;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.node-button, .probe-button { transition: none; }
	}
</style>
