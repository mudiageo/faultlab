<script lang="ts">
	import { Canvas } from '@threlte/core';
	import type { LabStore } from '#lib/circuit/labStore.svelte';
	import type { LogicValue } from '#lib/circuit/types';
	import { buildBenchScene } from './sceneData.ts';
	import BenchScene from './BenchScene.svelte';

	let { store, onfallback }: { store: LabStore; onfallback: (reason: string) => void } = $props();

	const scene = $derived(buildBenchScene(store.attempt.preset.circuit));
	let resetCamera = $state<(() => void) | null>(null);

	const inputComponents = $derived(
		store.attempt.preset.circuit.components.filter((c) => c.type === 'switch')
	);

	function readingText(value: LogicValue | number | null): string {
		return value === null ? '—' : String(value);
	}

	function nodeReading(node: string): string {
		return readingText(store.attempt.lastReading(node));
	}

	function isSelected(node: string): boolean {
		return store.selectedNode === node;
	}

	function handleFallback(): void {
		onfallback('3D view is running slowly on this device; using the 2D schematic.');
	}

	function handleResetReady(reset: () => void): void {
		resetCamera = reset;
	}
</script>

<section class="bench3d" aria-labelledby="bench3d-heading">
	<div class="section-head">
		<div>
			<h2 id="bench3d-heading">3D bench</h2>
			<p class="hint">
				Explore the bench, then select and probe a node. Readings appear in the probe points panel.
			</p>
		</div>
		<button
			type="button"
			class="action-button"
			onclick={() => resetCamera?.()}
			disabled={!resetCamera}
			aria-label="Reset camera view"
		>
			Reset camera
		</button>
	</div>

	<div class="canvas-wrap">
		<div class="canvas-frame" aria-label="3D circuit bench" role="img">
			<Canvas>
				<BenchScene
					{scene}
					selectedNode={store.selectedNode}
					onselect={(node) => store.selectNode(node)}
					onfallback={handleFallback}
					onresetready={handleResetReady}
				/>
			</Canvas>
		</div>
		<p class="canvas-note">
			Tip: drag to rotate, scroll/pinch to zoom. The 3D view is a visual aid; use the probe points
			panel for precise node selection.
		</p>
	</div>

	<div class="group">
		<h3>Inputs</h3>
		<div class="component-grid">
			{#each inputComponents as component (component.id)}
				<div class="component-card input-card">
					<p class="component-title">{component.label ?? component.id}</p>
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
		<h3>Probe points</h3>
		<div class="component-grid">
			{#each scene.chips as chip (chip.id)}
				<div class="component-card">
					<p class="component-title">{chip.label} <span class="type-tag">({chip.type})</span></p>
					<div class="pin-list">
						{#each chip.pins as pin (pin.id)}
							{@const reading = nodeReading(pin.id)}
							<button
								type="button"
								class={['node-button', { selected: isSelected(pin.id) }]}
								aria-pressed={isSelected(pin.id)}
								onclick={() => store.selectNode(pin.id)}
								aria-label={`Select node ${pin.id}, pin ${pin.number} ${pin.label}, last reading ${reading}`}
							>
								<span class="pin-top">
									<span class="pin-badge">Pin {pin.number}</span>
									<span class="node-label">{pin.label}</span>
								</span>
								<span class="node-id">{pin.id}</span>
								<span class="node-reading">Reading: {reading}</span>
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
			disabled={!store.selectedNode || store.attempt.done}
		>
			Probe selected node
		</button>
	</div>
</section>

<style>
	.bench3d {
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
		padding: 1rem;
		box-shadow: 0 8px 24px rgba(22, 52, 47, 0.05);
		min-width: 0;
	}
	.section-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.75rem 1rem;
		margin-bottom: 0.9rem;
	}
	h2 {
		margin: 0;
		font-size: 1.2rem;
		color: #16342f;
	}
	h3 {
		margin: 0 0 0.65rem;
		font-size: 0.95rem;
		color: #23413d;
	}
	.hint {
		margin: 0.25rem 0 0;
		color: #4a655f;
		font-size: 0.9rem;
		line-height: 1.45;
	}
	.canvas-wrap {
		margin-bottom: 1rem;
	}
	.canvas-frame {
		width: 100%;
		height: min(56vw, 28rem);
		min-height: 18rem;
		border: 1px solid #b8cbc4;
		border-radius: 0.8rem;
		overflow: hidden;
		background: linear-gradient(180deg, #eef5f2 0%, #dfeae6 100%);
	}
	.canvas-note {
		margin: 0.5rem 0 0;
		color: #4a655f;
		font-size: 0.84rem;
		line-height: 1.45;
	}
	.group + .group {
		margin-top: 1rem;
	}
	.component-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.75rem;
	}
	.component-card {
		border: 1px solid #ccd9d4;
		border-radius: 0.75rem;
		padding: 0.8rem;
		background: #f7faf9;
		min-width: 0;
	}
	.input-card {
		background: #f4f8f2;
	}
	.component-title {
		margin: 0 0 0.65rem;
		font-weight: 700;
		color: #1f3f3a;
		font-size: 0.92rem;
		overflow-wrap: anywhere;
	}
	.type-tag {
		font-weight: 600;
		color: #56706a;
	}
	.pin-list {
		display: grid;
		gap: 0.55rem;
	}
	.node-button {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.18rem;
		width: 100%;
		min-height: 3rem;
		padding: 0.7rem 0.75rem;
		border-radius: 0.65rem;
		border: 2px solid #8ea7a0;
		background: #ffffff;
		color: #173330;
		text-align: left;
		font: inherit;
		cursor: pointer;
	}
	.node-button:hover {
		background: #eef5f2;
		border-color: #5f8480;
	}
	.node-button:focus-visible,
	.action-button:focus-visible,
	.probe-button:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}
	.node-button.selected {
		border-color: #0f766e;
		background: #dff3ef;
		box-shadow: inset 0 0 0 1px #0f766e;
	}
	.input-toggle {
		background: #fffef8;
	}
	.pin-top {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		align-items: center;
	}
	.pin-badge {
		display: inline-block;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: #e6eeeb;
		color: #27413d;
		font-size: 0.76rem;
		font-weight: 700;
		letter-spacing: 0.01em;
	}
	.node-label {
		font-weight: 700;
		font-size: 0.95rem;
		color: #173330;
	}
	.node-id,
	.node-reading,
	.node-meta,
	.selected-reading {
		font-size: 0.8rem;
		color: #4a655f;
		overflow-wrap: anywhere;
	}
	.node-reading {
		color: #244542;
		font-weight: 600;
	}
	.probe-bar {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid #ccd9d4;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		align-items: flex-start;
	}
	.selected-node {
		margin: 0;
		color: #23413d;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	.action-button,
	.probe-button {
		min-height: 2.75rem;
		padding: 0.7rem 1rem;
		border-radius: 0.6rem;
		border: 2px solid #7f9991;
		background: #f7faf9;
		color: #173330;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.action-button:hover:enabled,
	.probe-button:hover:enabled {
		background: #edf4f1;
	}
	.probe-button {
		border-color: #145f57;
		background: #196f66;
		color: #fff;
	}
	.probe-button:hover:enabled {
		background: #145f57;
	}
	.action-button:disabled,
	.probe-button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	@media (min-width: 700px) {
		.component-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.probe-bar {
			flex-direction: row;
			justify-content: space-between;
			align-items: center;
		}
	}
	@media (min-width: 1100px) {
		.component-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	@media (max-width: 420px) {
		.bench3d {
			padding: 0.85rem;
		}
		.canvas-frame {
			min-height: 14rem;
		}
		.node-button,
		.action-button,
		.probe-button {
			width: 100%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		* {
			scroll-behavior: auto;
		}
	}
</style>
