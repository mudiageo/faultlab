<script lang="ts">
	import type { LabStore } from '#lib/circuit/labStore.svelte';
	import { c4Presets } from '#lib/circuit/presets.ts';
	import type { ScopeNode } from '#lib/sim/analog/oscilloscope';

	let { store }: { store: LabStore } = $props();

	const nodeOptions = $derived(store.scopeNodeOptions());

	function defaultChannelIds(nodes: ScopeNode[]): { ch1: string; ch2: string } {
		const inNode = nodes.find((n) => n.label.startsWith('IN '))?.node ?? nodes[0]?.node ?? '';
		const outNode =
			nodes.find((n) => n.label.startsWith('OUT '))?.node ??
			nodes.find((n) => n.node !== inNode)?.node ??
			inNode;
		return { ch1: inNode, ch2: outNode };
	}

	const defaults = $derived(defaultChannelIds(nodeOptions));

	let ch1Choice = $state<string | null>(null);
	let ch2Choice = $state<string | null>(null);

	const ch1Id = $derived.by(() => {
		const available = new Set(nodeOptions.map((n) => n.node));
		if (ch1Choice && available.has(ch1Choice)) return ch1Choice;
		return defaults.ch1;
	});

	const ch2Id = $derived.by(() => {
		const available = new Set(nodeOptions.map((n) => n.node));
		if (ch2Choice && available.has(ch2Choice)) return ch2Choice;
		return defaults.ch2;
	});

	const ch1Node = $derived(nodeOptions.find((n) => n.node === ch1Id) ?? null);
	const ch2Node = $derived(nodeOptions.find((n) => n.node === ch2Id) ?? null);

	const selectedNodes = $derived.by(() => {
		const nodes: ScopeNode[] = [];
		if (ch1Node) nodes.push(ch1Node);
		if (ch2Node) nodes.push(ch2Node);
		return nodes;
	});

	const trace = $derived(store.scopeTrace(selectedNodes));

	const channelA = $derived(trace.channels[0] ?? null);
	const channelB = $derived(trace.channels[1] ?? null);

	const freqOptions = [100, 250, 500, 1000, 2000, 5000] as const;
	const voltsOptions = [0.2, 0.5, 1, 2, 5] as const;
	const timeOptions = [
		{ label: '0.2 ms/div', value: 0.0002 },
		{ label: '0.5 ms/div', value: 0.0005 },
		{ label: '1 ms/div', value: 0.001 },
		{ label: '2 ms/div', value: 0.002 },
		{ label: '5 ms/div', value: 0.005 }
	] as const;

	function clampFinite(value: number, min: number, max: number, fallback: number): number {
		if (!Number.isFinite(value)) return fallback;
		return Math.min(max, Math.max(min, value));
	}

	function handlePresetChange(event: Event): void {
		const id = (event.currentTarget as HTMLSelectElement).value;
		store.selectScopePreset(id);
		ch1Choice = null;
		ch2Choice = null;
	}

	function handleFrequencyChange(event: Event): void {
		const value = Number((event.currentTarget as HTMLInputElement).value);
		store.setScopeFrequency(clampFinite(value, 0, 20000, store.scopeFrequency));
	}

	function handleAmplitudeChange(event: Event): void {
		const value = Number((event.currentTarget as HTMLInputElement).value);
		store.setScopeAmplitude(clampFinite(value, 0, 10, store.scopeAmplitude));
	}

	function handleVoltsDivChange(event: Event): void {
		const value = Number((event.currentTarget as HTMLSelectElement).value);
		store.setScopeVoltsPerDiv(clampFinite(value, 0.05, 20, store.scopeVoltsPerDiv));
	}

	function handleTimeDivChange(event: Event): void {
		const value = Number((event.currentTarget as HTMLSelectElement).value);
		store.setScopeTimePerDiv(clampFinite(value, 0.00005, 0.05, store.scopeTimePerDiv));
	}

	function handleCh1Change(event: Event): void {
		ch1Choice = (event.currentTarget as HTMLSelectElement).value;
	}

	function handleCh2Change(event: Event): void {
		ch2Choice = (event.currentTarget as HTMLSelectElement).value;
	}

	function formatVolts(value: number): string {
		if (!Number.isFinite(value)) return '—';
		const abs = Math.abs(value);
		const digits = abs >= 10 ? 2 : abs >= 1 ? 3 : 4;
		return `${value.toFixed(digits)} V`;
	}

	function formatHz(value: number): string {
		if (!Number.isFinite(value) || value <= 0) return '0 Hz (DC)';
		if (value >= 1000) return `${(value / 1000).toFixed(2)} kHz`;
		return `${value.toFixed(1)} Hz`;
	}

	function formatTime(seconds: number): string {
		if (!Number.isFinite(seconds)) return '—';
		if (seconds >= 1) return `${seconds.toFixed(2)} s`;
		if (seconds >= 0.001) return `${(seconds * 1000).toFixed(2)} ms`;
		return `${(seconds * 1_000_000).toFixed(1)} µs`;
	}

	const divisionsX = 10;
	const divisionsY = 8;
	const plotWidth = 600;
	const plotHeight = 240;
	const padLeft = 8;
	const padRight = 8;
	const padTop = 8;
	const padBottom = 8;
	const innerWidth = plotWidth - padLeft - padRight;
	const innerHeight = plotHeight - padTop - padBottom;
	const midY = padTop + innerHeight / 2;

	function xForTime(time: number): number {
		const total = trace.timePerDiv * divisionsX;
		if (total <= 0) return padLeft;
		return padLeft + (time / total) * innerWidth;
	}

	function yForVoltage(value: number): number {
		const vSpan = (trace.voltsPerDiv * divisionsY) / 2;
		if (vSpan <= 0) return midY;
		const clamped = Math.min(vSpan, Math.max(-vSpan, value));
		return midY - (clamped / vSpan) * (innerHeight / 2);
	}

	function polylinePoints(times: number[], values: number[]): string {
		const count = Math.min(times.length, values.length);
		const points: string[] = [];
		for (let i = 0; i < count; i += 1) {
			points.push(`${xForTime(times[i]).toFixed(2)},${yForVoltage(values[i]).toFixed(2)}`);
		}
		return points.join(' ');
	}

	const ch1Points = $derived(channelA ? polylinePoints(channelA.times, channelA.values) : '');
	const ch2Points = $derived(channelB ? polylinePoints(channelB.times, channelB.values) : '');

	const gridXs = $derived(Array.from({ length: divisionsX + 1 }, (_, i) => padLeft + (i / divisionsX) * innerWidth));
	const gridYs = $derived(Array.from({ length: divisionsY + 1 }, (_, i) => padTop + (i / divisionsY) * innerHeight));

	function channelSummary(label: string, node: ScopeNode | null): string {
		if (!node) return `${label}: no signal selected`;
		return `${label}: ${node.label} (${node.node})`;
	}
</script>

<section class="scope" aria-labelledby="scope-heading">
	<div class="section-head">
		<div>
			<p class="eyebrow">Analog view</p>
			<h2 id="scope-heading">Oscilloscope</h2>
			<p class="hint">
				Two channels, volts/div, time/div and measurements. Pick a circuit, set the source and
				scales, then compare CH1 and CH2.
			</p>
		</div>
		<div class="scope-readout" aria-live="polite">
			<span class="readout-label">Timebase</span>
			<strong>{trace.timePerDiv * 1000} ms/div</strong>
		</div>
	</div>

	<div class="controls-grid">
		<div class="control-block">
			<label class="field">
				<span class="field-label">Analog preset</span>
				<select class="control" value={store.scopePresetId} onchange={handlePresetChange} aria-label="Analog circuit preset">
					{#each c4Presets as preset (preset.id)}
						<option value={preset.id}>{preset.label}</option>
					{/each}
				</select>
			</label>
			<p class="preset-desc">{store.scopePreset.description}</p>
		</div>

		<div class="control-block settings">
			<label class="field">
				<span class="field-label">Source frequency (Hz)</span>
				<input
					class="control"
					type="number"
					min="0"
					max="20000"
					step="50"
					value={store.scopeFrequency}
					oninput={handleFrequencyChange}
					list="scope-freq-options"
					aria-label="Source frequency in hertz"
				/>
				<datalist id="scope-freq-options">
					{#each freqOptions as freq (freq)}
						<option value={freq}></option>
					{/each}
				</datalist>
			</label>

			<label class="field">
				<span class="field-label">Amplitude (V)</span>
				<input
					class="control"
					type="number"
					min="0"
					max="10"
					step="0.1"
					value={store.scopeAmplitude}
					oninput={handleAmplitudeChange}
					aria-label="Source amplitude in volts"
				/>
			</label>

			<label class="field">
				<span class="field-label">Volts / div</span>
				<select class="control" value={store.scopeVoltsPerDiv} onchange={handleVoltsDivChange} aria-label="Volts per division">
					{#each voltsOptions as volts (volts)}
						<option value={volts}>{volts} V/div</option>
					{/each}
				</select>
			</label>

			<label class="field">
				<span class="field-label">Time / div</span>
				<select class="control" value={store.scopeTimePerDiv} onchange={handleTimeDivChange} aria-label="Time per division">
					{#each timeOptions as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			</label>
		</div>
	</div>

	<div class="channel-controls" aria-label="Channel selection">
		<label class="field">
			<span class="field-label"><span class="swatch ch1" aria-hidden="true"></span> CH1 source</span>
			<select class="control" value={ch1Id} onchange={handleCh1Change} aria-label="Channel 1 source node">
				{#each nodeOptions as node (node.node)}
					<option value={node.node}>{node.label}</option>
				{/each}
			</select>
		</label>

		<label class="field">
			<span class="field-label"><span class="swatch ch2" aria-hidden="true"></span> CH2 source</span>
			<select class="control" value={ch2Id} onchange={handleCh2Change} aria-label="Channel 2 source node">
				{#each nodeOptions as node (node.node)}
					<option value={node.node}>{node.label}</option>
				{/each}
			</select>
		</label>
	</div>

	<div class="display" role="region" aria-label="Oscilloscope waveform display" aria-describedby="scope-display-help">
		<div class="display-meta">
			<div class="meta-item">
				<span class="meta-label">Vertical</span>
				<span class="meta-value">{store.scopeVoltsPerDiv} V/div</span>
			</div>
			<div class="meta-item">
				<span class="meta-label">Horizontal</span>
				<span class="meta-value">{formatTime(trace.timePerDiv)}/div</span>
			</div>
			<div class="meta-item">
				<span class="meta-label">Window</span>
				<span class="meta-value">{formatTime(trace.duration)} total</span>
			</div>
		</div>

		<div class="plot-wrap">
			<div class="y-axis" aria-hidden="true">
				<span>{((trace.voltsPerDiv * divisionsY) / 2).toFixed(1)}V</span>
				<span>0V</span>
				<span>-{((trace.voltsPerDiv * divisionsY) / 2).toFixed(1)}V</span>
			</div>
			<div class="plot-scroll">
				<svg
					class="plot"
					viewBox={`0 0 ${plotWidth} ${plotHeight}`}
					role="img"
					aria-label={`Waveform plot. CH1 ${channelA?.label ?? 'none'}. CH2 ${channelB?.label ?? 'none'}. Vertical scale ${store.scopeVoltsPerDiv} volts per division. Horizontal scale ${formatTime(trace.timePerDiv)} per division.`}
				>
					<rect x="0" y="0" width={plotWidth} height={plotHeight} rx="8" class="plot-bg" />
					{#each gridXs as x (x)}
						<line x1={x} y1={padTop} x2={x} y2={plotHeight - padBottom} class="grid-line" />
					{/each}
					{#each gridYs as y (y)}
						<line x1={padLeft} y1={y} x2={plotWidth - padRight} y2={y} class="grid-line" />
					{/each}
					<line x1={padLeft} y1={midY} x2={plotWidth - padRight} y2={midY} class="axis-line" />
					<line
						x1={padLeft + innerWidth / 2}
						y1={padTop}
						x2={padLeft + innerWidth / 2}
						y2={plotHeight - padBottom}
						class="axis-line"
					/>
					{#if ch1Points}
						<polyline points={ch1Points} class="trace ch1" />
					{/if}
					{#if ch2Points}
						<polyline points={ch2Points} class="trace ch2" />
					{/if}
				</svg>
			</div>
		</div>

		<div class="x-axis" aria-hidden="true">
			<span>0</span>
			<span>{formatTime(trace.timePerDiv * (divisionsX / 2))}</span>
			<span>{formatTime(trace.timePerDiv * divisionsX)}</span>
		</div>
		<p id="scope-display-help" class="display-help">
			Horizontal axis shows time ({formatTime(trace.timePerDiv)} per division). Vertical axis shows voltage
			({store.scopeVoltsPerDiv} V per division). CH1 and CH2 are labelled in the legend and measurements.
		</p>
	</div>

	<div class="legend" aria-label="Trace legend">
		<p class="legend-item"><span class="swatch ch1" aria-hidden="true"></span><span>{channelSummary('CH1', ch1Node)}</span></p>
		<p class="legend-item"><span class="swatch ch2" aria-hidden="true"></span><span>{channelSummary('CH2', ch2Node)}</span></p>
	</div>

	<div class="measurements" aria-labelledby="scope-measurements-heading">
		<h3 id="scope-measurements-heading">Measurements</h3>
		<div class="measurement-grid" role="list" aria-label="Channel measurements">
			<div class="measurement-card" role="listitem">
				<p class="measurement-channel"><span class="swatch ch1" aria-hidden="true"></span>CH1</p>
				<p class="measurement-node">{channelA?.label ?? 'No channel selected'}</p>
				<dl class="measurement-values">
					<div>
						<dt>Vpp</dt>
						<dd>{channelA ? formatVolts(channelA.measurement.vpp) : '—'}</dd>
					</div>
					<div>
						<dt>Frequency</dt>
						<dd>{channelA ? formatHz(channelA.measurement.frequency) : '—'}</dd>
					</div>
				</dl>
			</div>
			<div class="measurement-card" role="listitem">
				<p class="measurement-channel"><span class="swatch ch2" aria-hidden="true"></span>CH2</p>
				<p class="measurement-node">{channelB?.label ?? 'No channel selected'}</p>
				<dl class="measurement-values">
					<div>
						<dt>Vpp</dt>
						<dd>{channelB ? formatVolts(channelB.measurement.vpp) : '—'}</dd>
					</div>
					<div>
						<dt>Frequency</dt>
						<dd>{channelB ? formatHz(channelB.measurement.frequency) : '—'}</dd>
					</div>
				</dl>
			</div>
		</div>
	</div>
</section>

<style>
	.scope {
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

	h3 {
		margin: 0;
		font-size: 1rem;
		color: #16342f;
	}

	.hint {
		margin: 0.4rem 0 0;
		max-width: 46rem;
		color: #3f5a56;
		font-size: 0.92rem;
		line-height: 1.5;
	}

	.scope-readout {
		min-width: 7.5rem;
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

	.control-block {
		padding: 0.85rem;
		border: 1px solid #d5e2dc;
		border-radius: 0.75rem;
		background: #f7faf9;
		min-width: 0;
	}

	.settings {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
	}

	.field {
		display: block;
		min-width: 0;
	}

	.field-label {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		margin-bottom: 0.35rem;
		font-weight: 700;
		color: #1f3f3a;
		font-size: 0.92rem;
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

	.control:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}

	.preset-desc {
		margin: 0.65rem 0 0;
		color: #3f5a56;
		font-size: 0.9rem;
		line-height: 1.5;
	}

	.channel-controls {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
		margin-top: 1rem;
	}

	.swatch {
		display: inline-block;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 0.2rem;
		border: 1px solid rgba(22, 52, 47, 0.25);
		flex: 0 0 auto;
	}

	.swatch.ch1 {
		background: #0f766e;
	}

	.swatch.ch2 {
		background: #c96a1b;
	}

	.display {
		margin-top: 1rem;
		padding: 0.85rem;
		border: 1px solid #d5e2dc;
		border-radius: 0.75rem;
		background: #f7faf9;
	}

	.display-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem 1rem;
		margin-bottom: 0.75rem;
	}

	.meta-item {
		min-width: 7rem;
	}

	.meta-label {
		display: block;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #56706a;
	}

	.meta-value {
		color: #16342f;
		font-weight: 600;
		font-size: 0.92rem;
	}

	.plot-wrap {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.5rem;
		align-items: stretch;
	}

	.y-axis {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 0.2rem 0;
		color: #56706a;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		min-width: 2.8rem;
		text-align: right;
	}

	.plot-scroll {
		overflow-x: auto;
		overflow-y: hidden;
		border-radius: 0.65rem;
		-webkit-overflow-scrolling: touch;
	}

	.plot {
		display: block;
		width: 100%;
		min-width: 320px;
		height: auto;
	}

	.plot-bg {
		fill: #fdfefd;
		stroke: #cfe0d9;
		stroke-width: 1;
	}

	.grid-line {
		stroke: #dbe8e3;
		stroke-width: 1;
	}

	.axis-line {
		stroke: #8ea7a0;
		stroke-width: 1.2;
	}

	.trace {
		fill: none;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.trace.ch1 {
		stroke: #0f766e;
	}

	.trace.ch2 {
		stroke: #c96a1b;
		stroke-dasharray: 6 4;
	}

	.x-axis {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		margin: 0.45rem 0 0 3.3rem;
		color: #56706a;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
	}

	.display-help {
		margin: 0.65rem 0 0;
		color: #4a655f;
		font-size: 0.84rem;
		line-height: 1.5;
	}

	.legend {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.45rem;
		margin-top: 0.85rem;
	}

	.legend-item {
		margin: 0;
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		color: #23413d;
		font-size: 0.9rem;
		line-height: 1.4;
		min-width: 0;
	}

	.legend-item span:last-child {
		overflow-wrap: anywhere;
	}

	.measurements {
		margin-top: 1rem;
	}

	.measurement-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
		margin-top: 0.65rem;
	}

	.measurement-card {
		padding: 0.85rem;
		border: 1px solid #d5e2dc;
		border-radius: 0.75rem;
		background: #f7faf9;
		min-width: 0;
	}

	.measurement-channel {
		margin: 0;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		font-weight: 700;
		color: #16342f;
	}

	.measurement-node {
		margin: 0.35rem 0 0;
		color: #3f5a56;
		font-size: 0.88rem;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}

	.measurement-values {
		margin: 0.75rem 0 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}

	.measurement-values div {
		min-width: 0;
	}

	.measurement-values dt {
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #56706a;
	}

	.measurement-values dd {
		margin: 0.2rem 0 0;
		color: #16342f;
		font-size: 1rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}

	@media (min-width: 700px) {
		.controls-grid {
			grid-template-columns: minmax(0, 18rem) minmax(0, 1fr);
			align-items: start;
		}

		.settings {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.channel-controls {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.legend {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.measurement-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 420px) {
		.measurement-values {
			grid-template-columns: 1fr;
		}

		.x-axis {
			margin-left: 0;
		}

		.y-axis {
			display: none;
		}

		.plot-wrap {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		* {
			scroll-behavior: auto;
		}
	}
</style>
