<script lang="ts">
	import type { LabStore } from '#lib/circuit/labStore.svelte';
	import type { AnalyzerNode } from '#lib/sim/digital/analyzer';

	let { store }: { store: LabStore } = $props();

	const allNodes = $derived(store.analyzerNodes());
	const maxVisible = 8;
	const zoomOptions = [
		{ label: '0.5x', value: 18 },
		{ label: '1x', value: 28 },
		{ label: '2x', value: 42 },
		{ label: '4x', value: 64 }
	] as const;

	let selectedNodeIds = $state<string[] | null>(null);
	let zoomPx = $state(28);
	let cursorRequested = $state(0);

	function preferredDefault(node: AnalyzerNode): boolean {
		const n = node.node.toLowerCase();
		const label = node.label.toLowerCase();
		return (
			n.startsWith('sw') ||
			label.startsWith('in ') ||
			n.includes('.q') ||
			n.includes('q_inv') ||
			n.includes('y') ||
			label.includes('lamp')
		);
	}

	function defaultNodeIds(nodes: AnalyzerNode[]): string[] {
		const preferred = nodes.filter(preferredDefault).map((n) => n.node);
		const fallback = nodes.slice(0, maxVisible).map((n) => n.node);
		const picked = (preferred.length > 0 ? preferred : fallback).slice(0, maxVisible);
		return picked.length > 0 ? picked : fallback;
	}

	const defaultIds = $derived(defaultNodeIds(allNodes));

	const visibleIds = $derived.by(() => {
		const available = new Set(allNodes.map((node) => node.node));
		const base = selectedNodeIds ?? defaultIds;
		const filtered = base.filter((id) => available.has(id)).slice(0, maxVisible);
		if (filtered.length > 0) return filtered;
		return defaultIds.filter((id) => available.has(id)).slice(0, maxVisible);
	});

	const visibleNodes = $derived.by(() => {
		const byId = new Map(allNodes.map((node) => [node.node, node]));
		return visibleIds
			.map((id) => byId.get(id))
			.filter((node): node is AnalyzerNode => node !== undefined);
	});

	const traceDuration = $derived(Math.max(80, store.attempt.currentTime + 20));
	const trace = $derived(store.analyzerTrace(visibleNodes, { duration: traceDuration, step: 5 }));
	const times = $derived(trace.times);
	const maxTime = $derived(times[times.length - 1] ?? 0);

	function nearestTime(sampleTimes: number[], target: number): number {
		if (sampleTimes.length === 0) return 0;
		let nearest = sampleTimes[0];
		let best = Math.abs(nearest - target);
		for (const time of sampleTimes) {
			const dist = Math.abs(time - target);
			if (dist < best) {
				best = dist;
				nearest = time;
			}
		}
		return nearest;
	}

	const cursor = $derived.by(() => {
		if (times.length === 0) return 0;
		return nearestTime(times, cursorRequested);
	});

	const cursorInputs = $derived(store.inputsAt(cursor));

	function isVisible(nodeId: string): boolean {
		return visibleIds.includes(nodeId);
	}

	function toggleNode(nodeId: string): void {
		const current = visibleIds;
		if (current.includes(nodeId)) {
			if (current.length === 1) return;
			selectedNodeIds = current.filter((id) => id !== nodeId);
			return;
		}
		if (current.length >= maxVisible) return;
		selectedNodeIds = [...current, nodeId];
	}

	function setCursor(next: number): void {
		if (times.length === 0) {
			cursorRequested = 0;
			return;
		}
		const clamped = Math.min(maxTime, Math.max(0, next));
		cursorRequested = nearestTime(times, clamped);
	}

	function stepCursor(direction: -1 | 1): void {
		if (times.length === 0) return;
		const index = times.indexOf(cursor);
		const safeIndex = index === -1 ? 0 : index;
		const nextIndex = Math.min(times.length - 1, Math.max(0, safeIndex + direction));
		cursorRequested = times[nextIndex];
	}

	function handleCursorInput(event: Event): void {
		const value = Number((event.currentTarget as HTMLInputElement).value);
		setCursor(value);
	}

	function handleZoomChange(event: Event): void {
		zoomPx = Number((event.currentTarget as HTMLSelectElement).value);
	}

	function selectChannel(node: string): void {
		store.selectNode(node);
	}

	function handleCellActivate(node: string, time: number): void {
		selectChannel(node);
		setCursor(time);
	}

	function probeAtCursor(): void {
		const target = store.selectedNode ?? visibleNodes[0]?.node;
		if (!target) return;
		store.probeAt(target, cursor);
	}

	function valueLabel(value: 0 | 1 | 'X'): string {
		return value === 'X' ? 'X (unknown)' : String(value);
	}

	function formatInputs(inputs: Record<string, 0 | 1 | 'X' | number>): string {
		const entries = Object.entries(inputs);
		if (entries.length === 0) return 'none';
		return entries.map(([name, value]) => `${name}=${String(value)}`).join(', ');
	}

	const probeDisabled = $derived(store.attempt.done || visibleNodes.length === 0);
	const selectedForProbe = $derived(store.selectedNode ?? visibleNodes[0]?.node ?? null);
</script>

<section class="analyzer" aria-labelledby="analyzer-heading">
	<div class="section-head">
		<div>
			<p class="eyebrow">Timing view</p>
			<h2 id="analyzer-heading">Logic analyzer</h2>
			<p class="hint">
				Sample digital signals over time. Click a cell or use the cursor controls to inspect a moment,
				then probe the selected channel at that cursor.
			</p>
		</div>
		<div class="cursor-readout" aria-live="polite">
			<span class="readout-label">Cursor</span>
			<strong>t={cursor}</strong>
		</div>
	</div>

	<div class="controls-grid">
		<fieldset class="channels" aria-labelledby="channels-legend">
			<legend id="channels-legend">Channels <span class="legend-meta">(max {maxVisible})</span></legend>
			<div class="channel-list">
				{#each allNodes as node (node.node)}
					{@const checked = isVisible(node.node)}
					{@const disableAdd = !checked && visibleIds.length >= maxVisible}
					<label class={['channel-option', { disabled: disableAdd }]}>
						<input
							type="checkbox"
							checked={checked}
							disabled={disableAdd}
							onchange={() => toggleNode(node.node)}
							aria-label={`Show ${node.label} channel`}
						/>
						<span class="channel-label">{node.label}</span>
					</label>
				{/each}
			</div>
		</fieldset>

		<div class="timing-controls">
			<label class="field">
				<span class="field-label">Zoom</span>
				<select class="control" value={zoomPx} onchange={handleZoomChange} aria-label="Waveform zoom">
					{#each zoomOptions as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			</label>

			<div class="field cursor-field">
				<div class="field-label-row">
					<label class="field-label" for="analyzer-cursor">Cursor time</label>
					<span class="field-value">t={cursor}</span>
				</div>
				<input
					id="analyzer-cursor"
					class="cursor-range"
					type="range"
					min={0}
					max={maxTime}
					step={trace.step}
					value={cursor}
					oninput={handleCursorInput}
					aria-label="Cursor time"
					aria-valuetext={`t=${cursor}`}
				/>
				<div class="cursor-buttons">
					<button type="button" class="action-button" onclick={() => stepCursor(-1)} aria-label="Previous sample">
						Previous
					</button>
					<button type="button" class="action-button" onclick={() => stepCursor(1)} aria-label="Next sample">
						Next
					</button>
				</div>
			</div>
		</div>
	</div>

	<div class="cursor-state" aria-live="polite">
		<p><span class="state-label">Inputs at t={cursor}:</span> <span class="state-value">{formatInputs(cursorInputs)}</span></p>
		<p>
			<span class="state-label">Probe target:</span>
			<span class="state-value">{selectedForProbe ?? 'none'}</span>
		</p>
	</div>

	<div class="probe-row">
		<button
			type="button"
			class="action-button primary"
			onclick={probeAtCursor}
			disabled={probeDisabled}
			aria-label={selectedForProbe ? `Probe ${selectedForProbe} at t=${cursor}` : 'Probe at cursor'}
		>
			Probe at cursor
		</button>
		<p class="probe-hint">
			{#if store.attempt.done}
				Attempt complete. Reset to probe again.
			{:else}
				Records a probe at the selected channel and cursor time.
			{/if}
		</p>
	</div>

	{#if visibleNodes.length === 0}
		<p class="empty">No channels selected. Choose at least one channel to show a waveform.</p>
	{:else}
		<div class="waveform-scroll" role="region" aria-label="Waveform traces" aria-describedby="waveform-help">
			<div class="waveform" style:--cell-width="{zoomPx}px">
				<div class="wave-row header-row">
					<div class="channel-name header-corner">Channel</div>
					<div class="samples" style:grid-template-columns={`repeat(${times.length}, var(--cell-width))`}>
						{#each times as time (time)}
							<div class={['time-cell', { cursor: time === cursor }]} aria-hidden="true">{time}</div>
						{/each}
					</div>
				</div>

				{#each trace.channels as channel (channel.node)}
					{@const selected = store.selectedNode === channel.node}
					<div class={['wave-row', { selected }]}>
						<button
							type="button"
							class={['channel-name', 'channel-select', { selected }]}
							onclick={() => selectChannel(channel.node)}
							aria-pressed={selected}
							aria-label={`Select channel ${channel.label}`}
							title={channel.node}
						>
							<span class="channel-name-label">{channel.label}</span>
							<span class="channel-name-node">{channel.node}</span>
						</button>
						<div class="samples" style:grid-template-columns={`repeat(${times.length}, var(--cell-width))`}>
							{#each channel.values as value, index (`${channel.node}-${times[index]}`)}
								{@const time = times[index] ?? 0}
								{@const atCursor = time === cursor}
								<button
									type="button"
									class={['sample', `v-${value}`, { cursor: atCursor, selected }]}
									onclick={() => handleCellActivate(channel.node, time)}
									aria-label={`${channel.label} at t=${time} is ${valueLabel(value)}`}
									aria-pressed={selected && atCursor}
									title={`t=${time} ${value}`}
								>
									<span aria-hidden="true">{value}</span>
								</button>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		</div>
		<p id="waveform-help" class="sr-only">
			Each row is a channel. Use channel buttons to select a node. Use sample buttons to move the cursor and select that channel.
			Use the cursor time slider and Previous or Next buttons for keyboard control.
		</p>
	{/if}
</section>

<style>
	.analyzer {
		margin-top: 1rem;
		padding: 1rem;
		background: #fbfdfc;
		border: 1px solid #c9d8d2;
		border-radius: 0.9rem;
		box-shadow: 0 8px 24px rgba(22, 52, 47, 0.05);
	}
	.section-head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		align-items: flex-start;
		justify-content: space-between;
	}
	.eyebrow {
		margin: 0 0 0.25rem;
		font-size: 0.74rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #4b6a64;
	}
	h2 {
		margin: 0;
		font-size: 1.15rem;
		color: #16342f;
	}
	.hint {
		margin: 0.4rem 0 0;
		max-width: 46rem;
		color: #3f5a56;
		font-size: 0.92rem;
		line-height: 1.5;
	}
	.cursor-readout {
		min-width: 5.5rem;
		padding: 0.65rem 0.8rem;
		border: 1px solid #cfe0d9;
		border-radius: 0.7rem;
		background: #f3f8f6;
		color: #16342f;
		text-align: right;
	}
	.readout-label {
		display: block;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #56706a;
	}
	.controls-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
		margin-top: 1rem;
	}
	.channels {
		margin: 0;
		padding: 0.85rem;
		border: 1px solid #d5e2dc;
		border-radius: 0.75rem;
		background: #f7faf9;
		min-width: 0;
	}
	.channels legend {
		padding: 0 0.3rem;
		font-weight: 700;
		color: #1f3f3a;
		font-size: 0.92rem;
	}
	.legend-meta {
		font-weight: 500;
		color: #56706a;
	}
	.channel-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: 0.45rem 0.75rem;
		margin-top: 0.25rem;
	}
	.channel-option {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		color: #23413d;
		font-size: 0.9rem;
		line-height: 1.35;
		min-width: 0;
	}
	.channel-option.disabled {
		opacity: 0.6;
	}
	.channel-option input {
		margin: 0.15rem 0 0;
		width: 1rem;
		height: 1rem;
		flex: 0 0 auto;
		accent-color: #196f66;
	}
	.channel-label {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.timing-controls {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
		align-content: start;
	}
	.field {
		display: block;
	}
	.field-label-row {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		align-items: baseline;
		margin-bottom: 0.35rem;
	}
	.field-label {
		display: block;
		font-weight: 700;
		color: #1f3f3a;
		font-size: 0.92rem;
		margin-bottom: 0.35rem;
	}
	.field-label-row .field-label {
		margin-bottom: 0;
	}
	.field-value {
		color: #45645e;
		font-size: 0.86rem;
	}
	.control {
		width: 100%;
		min-height: 2.75rem;
		padding: 0.55rem 0.7rem;
		border-radius: 0.6rem;
		border: 1px solid #8aa39a;
		background: #ffffff;
		color: #173330;
		font: inherit;
	}
	.cursor-range {
		width: 100%;
		min-height: 2.75rem;
		margin: 0;
		accent-color: #196f66;
	}
	.cursor-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 0.65rem;
	}
	.cursor-state {
		margin-top: 1rem;
		padding: 0.8rem 0.9rem;
		background: #f3f8f6;
		border: 1px solid #d8e6e0;
		border-radius: 0.75rem;
		display: grid;
		gap: 0.35rem;
	}
	.cursor-state p {
		margin: 0;
		color: #23413d;
		line-height: 1.45;
		font-size: 0.9rem;
	}
	.state-label {
		font-weight: 700;
		color: #1f3f3a;
	}
	.state-value {
		overflow-wrap: anywhere;
	}
	.probe-row {
		margin-top: 1rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		align-items: center;
	}
	.probe-hint {
		margin: 0;
		color: #4b6560;
		font-size: 0.88rem;
		line-height: 1.45;
	}
	.action-button {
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
	.action-button:hover:enabled {
		background: #edf4f1;
	}
	.action-button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}
	.action-button.primary {
		border-color: #145f57;
		background: #196f66;
		color: #fff;
	}
	.action-button.primary:hover:enabled {
		background: #145f57;
	}
	.control:focus-visible,
	.action-button:focus-visible,
	.cursor-range:focus-visible,
	.channel-option input:focus-visible,
	.channel-select:focus-visible,
	.sample:focus-visible,
	.waveform-scroll:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}
	.empty {
		margin: 1rem 0 0;
		padding: 0.9rem;
		border: 1px dashed #9bb1a8;
		border-radius: 0.75rem;
		color: #45645e;
		background: #f7faf9;
	}
	.waveform-scroll {
		margin-top: 1rem;
		overflow-x: auto;
		overflow-y: hidden;
		border: 1px solid #d5e2dc;
		border-radius: 0.75rem;
		background: #ffffff;
		-webkit-overflow-scrolling: touch;
	}
	.waveform {
		min-width: max-content;
		padding: 0.5rem;
	}
	.wave-row {
		display: grid;
		grid-template-columns: minmax(8.5rem, 11rem) max-content;
		gap: 0.5rem;
		align-items: stretch;
		padding: 0.2rem 0;
	}
	.wave-row + .wave-row {
		border-top: 1px solid #e6eeea;
	}
	.header-row {
		position: sticky;
		top: 0;
		z-index: 1;
		background: #ffffff;
	}
	.channel-name {
		min-width: 0;
	}
	.header-corner {
		display: flex;
		align-items: flex-end;
		padding: 0.45rem 0.5rem;
		font-size: 0.76rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #56706a;
	}
	.channel-select {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: center;
		gap: 0.1rem;
		padding: 0.55rem 0.65rem;
		border: 1px solid #c9d8d2;
		border-radius: 0.6rem;
		background: #f7faf9;
		color: #183330;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.channel-select:hover {
		background: #eef6f2;
	}
	.channel-select.selected {
		border-color: #0f766e;
		background: #e6f5f1;
		box-shadow: inset 0 0 0 1px #0f766e;
	}
	.channel-name-label {
		font-weight: 700;
		font-size: 0.88rem;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.channel-name-node {
		font-size: 0.74rem;
		color: #56706a;
		overflow-wrap: anywhere;
	}
	.samples {
		display: grid;
		gap: 2px;
		align-items: stretch;
		min-width: max-content;
	}
	.time-cell {
		min-width: var(--cell-width);
		padding: 0.45rem 0.15rem;
		text-align: center;
		font-size: 0.72rem;
		color: #56706a;
		border-radius: 0.35rem;
	}
	.time-cell.cursor {
		background: #dcefeb;
		color: #124b46;
		font-weight: 700;
	}
	.sample {
		min-width: var(--cell-width);
		min-height: 2.6rem;
		padding: 0.2rem;
		border: 1px solid #cfddd7;
		border-radius: 0.35rem;
		background: #f8fbfa;
		color: #35514c;
		font: inherit;
		font-size: 0.82rem;
		font-weight: 700;
		line-height: 1;
		cursor: pointer;
	}
	.sample:hover {
		filter: brightness(0.985);
	}
	.sample.v-1 {
		background: #dff3e7;
		color: #16543f;
		border-color: #9fcab3;
		box-shadow: inset 0 -0.45rem 0 rgba(22, 84, 63, 0.08);
	}
	.sample.v-0 {
		background: #f7f8f8;
		color: #5b6f6b;
		border-color: #d2ddda;
	}
	.sample.v-X {
		background: #fbf1d7;
		color: #7a5a00;
		border-color: #e2c878;
		background-image: repeating-linear-gradient(
			-45deg,
			rgba(122, 90, 0, 0.04),
			rgba(122, 90, 0, 0.04) 6px,
			rgba(255, 255, 255, 0.2) 6px,
			rgba(255, 255, 255, 0.2) 12px
		);
	}
	.sample.cursor {
		border-color: #0f766e;
		box-shadow: inset 0 0 0 2px #0f766e;
		position: relative;
		z-index: 1;
	}
	.sample.selected.cursor {
		background-clip: padding-box;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(1px, 1px, 1px, 1px);
		white-space: nowrap;
		border: 0;
	}

	@media (min-width: 56rem) {
		.controls-grid {
			grid-template-columns: minmax(0, 1.5fr) minmax(18rem, 1fr);
		}
	}

	@media (max-width: 40rem) {
		.analyzer {
			padding: 0.85rem;
		}
		.wave-row {
			grid-template-columns: minmax(7.25rem, 8.75rem) max-content;
		}
		.cursor-readout {
			text-align: left;
		}
		.channel-list {
			grid-template-columns: 1fr;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sample,
		.action-button,
		.channel-select {
			transition: none;
		}
	}
</style>
