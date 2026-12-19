<script lang="ts">
	import { onMount } from 'svelte';
	import {
		addComponent,
		deserializeBuilderState,
		emptyBuilderState,
		moveComponent,
		removeComponent,
		removeWire,
		renameBuilder,
		serializeBuilderState,
		toPreset,
		validateBuilderState,
		wirePins,
		type BuilderComponentType,
		type BuilderState
	} from '#lib/circuit/builder.ts';
	import { encodeChallenge } from '#lib/circuit/challenge.ts';
	import { deleteCircuit, loadCircuits, saveCircuit, type StoredCircuit } from '#lib/db/local.ts';

	const componentTypes: { type: BuilderComponentType; label: string }[] = [
		{ type: 'switch', label: 'Switch' },
		{ type: 'lamp', label: 'Lamp' },
		{ type: 'and', label: 'AND' },
		{ type: 'or', label: 'OR' },
		{ type: 'not', label: 'NOT' },
		{ type: 'nand', label: 'NAND' },
		{ type: 'nor', label: 'NOR' },
		{ type: 'xor', label: 'XOR' },
		{ type: 'xnor', label: 'XNOR' }
	];

	let builder = $state<BuilderState>(emptyBuilderState());
	let history = $state<BuilderState[]>([]);
	let savedCircuits = $state<StoredCircuit[]>([]);
	let status = $state('');
	let errorMessage = $state('');
	let challengeSeed = $state('challenge-1');
	let challengeUrl = $state('');
	let fromPin = $state('');
	let toPin = $state('');
	let draggingId = $state<string | null>(null);
	let dragOffset = $state({ x: 0, y: 0 });
	let canvasEl = $state<HTMLDivElement | null>(null);

	const validationErrors = $derived(validateBuilderState(builder));
	const pinOptions = $derived(
		builder.circuit.components.flatMap((component) =>
			component.pins.map((pin) => ({
				ref: `${component.id}.${pin.id}`,
				label: `${component.id}.${pin.id} (${component.label} ${pin.id}, ${pin.dir})`
			}))
		)
	);

	onMount(() => {
		void refreshSaved();
	});

	async function refreshSaved(): Promise<void> {
		try {
			savedCircuits = await loadCircuits();
		} catch {
			errorMessage = 'Saved circuits could not be loaded on this device.';
		}
	}

	function clearMessages(): void {
		status = '';
		errorMessage = '';
	}

	function pushHistory(): void {
		history = [...history, structuredClone(builder)];
	}

	function applyMutation(next: BuilderState, success: string): void {
		pushHistory();
		builder = next;
		status = success;
		errorMessage = '';
		challengeUrl = '';
	}

	function handleAction(action: () => BuilderState, success: string): void {
		clearMessages();
		try {
			applyMutation(action(), success);
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Action failed.';
		}
	}

	function handleLabelChange(value: string): void {
		clearMessages();
		try {
			builder = renameBuilder(builder, value);
			challengeUrl = '';
		} catch (error) {
			// Keep the typed value visible through a local label update attempt by rebuilding state.
			builder = { ...structuredClone(builder), label: value };
			errorMessage = error instanceof Error ? error.message : 'Name is invalid.';
		}
	}

	function handleAdd(type: BuilderComponentType): void {
		handleAction(() => addComponent(builder, type), `Added ${type}.`);
	}

	function handleRemoveComponent(id: string): void {
		handleAction(() => removeComponent(builder, id), `Removed ${id}.`);
	}

	function componentAt(id: string) {
		return builder.circuit.components.find((component) => component.id === id) ?? null;
	}

	function handleCanvasDrop(event: DragEvent): void {
		event.preventDefault();
		const type = event.dataTransfer?.getData('application/faultlab-component') as BuilderComponentType | undefined;
		if (!type || !canvasEl) return;
		const rect = canvasEl.getBoundingClientRect();
		const x = Math.max(0, event.clientX - rect.left - 50);
		const y = Math.max(0, event.clientY - rect.top - 24);
		try {
			pushHistory();
			let next = addComponent(builder, type);
			const added = next.circuit.components[next.circuit.components.length - 1];
			if (added) next = moveComponent(next, added.id, { x, y });
			builder = next;
			status = `Added ${type}.`;
			errorMessage = '';
			challengeUrl = '';
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Could not add component.';
		}
	}

	function handlePaletteDragStart(event: DragEvent, type: BuilderComponentType): void {
		event.dataTransfer?.setData('application/faultlab-component', type);
		if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
	}

	function startDrag(event: PointerEvent, id: string): void {
		const component = componentAt(id);
		if (!component || !canvasEl) return;
		const rect = canvasEl.getBoundingClientRect();
		draggingId = id;
		dragOffset = {
			x: event.clientX - rect.left - component.pos.x,
			y: event.clientY - rect.top - component.pos.y
		};
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}

	function onDragMove(event: PointerEvent): void {
		if (!draggingId || !canvasEl) return;
		const rect = canvasEl.getBoundingClientRect();
		const x = event.clientX - rect.left - dragOffset.x;
		const y = event.clientY - rect.top - dragOffset.y;
		try {
			builder = moveComponent(builder, draggingId, { x, y });
		} catch {
			// ignore invalid drag
		}
	}

	function endDrag(): void {
		draggingId = null;
	}

	function pinLabel(ref: string): string {
		return ref.replace('.', ' · ');
	}

	function handlePinClick(ref: string): void {
		clearMessages();
		if (!fromPin) {
			fromPin = ref;
			status = `Selected ${ref}. Choose a second pin to connect.`;
			return;
		}
		if (fromPin === ref) {
			fromPin = '';
			status = 'Pin selection cleared.';
			return;
		}
		toPin = ref;
		handleConnect();
		fromPin = '';
		toPin = '';
	}

	function handleConnect(): void {
		handleAction(() => wirePins(builder, fromPin, toPin), `Connected ${fromPin} to ${toPin}.`);
	}

	function handleRemoveWire(netId: string): void {
		handleAction(() => removeWire(builder, netId), `Removed wire ${netId}.`);
	}

	function handleUndo(): void {
		if (history.length === 0) return;
		const previous = history[history.length - 1];
		if (!previous) return;
		history = history.slice(0, -1);
		builder = previous;
		status = 'Undid last change.';
		errorMessage = '';
		challengeUrl = '';
	}

	function handleReset(): void {
		pushHistory();
		builder = emptyBuilderState();
		fromPin = '';
		toPin = '';
		status = 'Builder reset to a starter circuit.';
		errorMessage = '';
		challengeUrl = '';
	}

	async function handleSave(): Promise<void> {
		clearMessages();
		try {
			const preset = toPreset(builder);
			const data = serializeBuilderState(builder);
			await saveCircuit({ id: preset.id, label: builder.label, savedAt: Date.now(), data });
			status = `Saved "${builder.label}" on this device.`;
			await refreshSaved();
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Could not save circuit.';
		}
	}

	async function handleLoad(circuit: StoredCircuit): Promise<void> {
		clearMessages();
		try {
			pushHistory();
			builder = deserializeBuilderState(circuit.data);
			status = `Loaded "${circuit.label}".`;
			challengeUrl = '';
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Could not load circuit.';
		}
	}

	async function handleDeleteSaved(id: string): Promise<void> {
		clearMessages();
		try {
			await deleteCircuit(id);
			status = 'Deleted saved circuit.';
			await refreshSaved();
		} catch {
			errorMessage = 'Could not delete saved circuit.';
		}
	}

	async function handleCopyChallenge(): Promise<void> {
		clearMessages();
		try {
			const token = encodeChallenge(builder, challengeSeed);
			const url = `${location.origin}/?challenge=${token}`;
			challengeUrl = url;
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(url);
				status = 'Challenge link copied to clipboard.';
			} else {
				status = 'Challenge link ready. Copy it from the field below.';
			}
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Could not create challenge link.';
		}
	}

	function handleTestInLab(): void {
		clearMessages();
		try {
			const token = encodeChallenge(builder, challengeSeed);
			challengeUrl = `${location.origin}/?challenge=${token}`;
			status = 'Challenge link ready. Open it to test in the lab.';
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Could not create challenge link.';
		}
	}
</script>

<svelte:head>
	<title>FaultLab — Custom circuit builder</title>
</svelte:head>

<div class="builder-shell page-wrap">
	<header class="hero">
		<p class="eyebrow">Custom circuit</p>
		<h1>Custom circuit builder</h1>
		<p class="lede">
			Build a small digital circuit, save it on this device, and share a challenge link. The hidden
			fault is picked when the challenge is opened and is never shown in this builder.
		</p>
		<a class="back-link" href="/">← Back to lab</a>
	</header>

	<section class="panel" aria-labelledby="name-heading">
		<h2 id="name-heading">Circuit name</h2>
		<label class="field" for="circuit-name">
			<span class="field-label">Name</span>
			<input
				id="circuit-name"
				class="text-input"
				type="text"
				maxlength="60"
				value={builder.label}
				oninput={(event) => handleLabelChange((event.currentTarget as HTMLInputElement).value)}
				autocomplete="off"
			/>
		</label>
	</section>

	<section class="panel" aria-labelledby="add-heading">
		<h2 id="add-heading">Add components</h2>
		<div class="button-row">
			{#each componentTypes as item (item.type)}
				<button
					type="button"
					class="action-button palette-item"
					draggable="true"
					data-palette-type={item.type}
					ondragstart={(event) => handlePaletteDragStart(event, item.type)}
					onclick={() => handleAdd(item.type)}
				>
					Add {item.label}
				</button>
			{/each}
		</div>
	</section>

	<section class="panel" aria-labelledby="canvas-heading">
		<div class="section-head">
			<div>
				<h2 id="canvas-heading">Canvas</h2>
				<p class="muted canvas-hint">Drag components from the palette onto the canvas. Drag placed components to arrange them. Click a pin, then another pin, to wire them.</p>
			</div>
			<div class="button-row">
				<button type="button" class="action-button" onclick={handleUndo} disabled={history.length === 0}>Undo</button>
				<button type="button" class="action-button" onclick={handleReset}>Reset</button>
			</div>
		</div>
		<div
			class="builder-canvas"
			data-builder-canvas
			bind:this={canvasEl}
			role="application"
			aria-label="Circuit builder canvas"
			ondragover={(e) => e.preventDefault()}
			ondrop={handleCanvasDrop}
			onpointermove={onDragMove}
			onpointerup={endDrag}
			onpointerleave={endDrag}
		>
			<svg class="wire-layer" aria-hidden="true">
				{#each builder.circuit.nets as net (net.id)}
					{#each net.pins.slice(1) as pinRef, i (`${net.id}-${i}-${pinRef}`)}
						{@const aRef = net.pins[0]}
						{@const aComp = builder.circuit.components.find((c) => aRef.startsWith(c.id + '.'))}
						{@const bComp = builder.circuit.components.find((c) => pinRef.startsWith(c.id + '.'))}
						{@const aPin = aComp?.pins.find((p) => `${aComp.id}.${p.id}` === aRef)}
						{@const bPin = bComp?.pins.find((p) => `${bComp.id}.${p.id}` === pinRef)}
						{#if aComp && bComp && aPin && bPin}
							{@const aIndex = aComp.pins.indexOf(aPin)}
							{@const bIndex = bComp.pins.indexOf(bPin)}
							{@const ax = aComp.pos.x + (aPin.dir === 'out' ? 120 : 0)}
							{@const ay = aComp.pos.y + 28 + aIndex * 20}
							{@const bx = bComp.pos.x + (bPin.dir === 'out' ? 120 : 0)}
							{@const by = bComp.pos.y + 28 + bIndex * 20}
							<line x1={ax} y1={ay} x2={bx} y2={by} class="wire-line" />
						{/if}
					{/each}
				{/each}
			</svg>

			{#each builder.circuit.components as component (component.id)}
				<div class="canvas-node" style={`left:${component.pos.x}px;top:${component.pos.y}px;`} data-component-id={component.id}>
					<button type="button" class="canvas-node-head" onpointerdown={(e) => startDrag(e, component.id)} aria-label={`Move ${component.id}`}>
						<span class="canvas-node-title">{component.label}</span>
						<span class="canvas-node-type">{component.type}</span>
					</button>
					<div class="canvas-pins">
						{#each component.pins as pin (pin.id)}
							{@const ref = `${component.id}.${pin.id}`}
							<button
								type="button"
								class={['pin-btn', pin.dir === 'out' ? 'pin-out' : 'pin-in', fromPin === ref ? 'pin-selected' : ''].join(' ')}
								onclick={() => handlePinClick(ref)}
								aria-label={`Pin ${ref} ${pin.dir}`}
								title={ref}
							>
								<span class="pin-dot" aria-hidden="true"></span>
								<span class="pin-name">{pin.id}</span>
							</button>
						{/each}
					</div>
					<button type="button" class="node-delete" onclick={() => handleRemoveComponent(component.id)} aria-label={`Delete ${component.id}`}>×</button>
				</div>
			{/each}
		</div>
		{#if fromPin}
			<p class="status" role="status">Selected pin: <strong>{fromPin}</strong>. Click another pin to connect.</p>
		{/if}
	</section>

	<section class="panel" aria-labelledby="components-heading">
		<div class="section-head">
			<h2 id="components-heading">Components (list)</h2>
		</div>
		{#if builder.circuit.components.length === 0}
			<p class="muted">No components yet.</p>
		{:else}
			<ul class="item-list">
				{#each builder.circuit.components as component (component.id)}
					<li class="item-row">
						<div class="item-main">
							<strong>{component.id}</strong>
							<span class="meta">{component.type}</span>
							<span class="meta">{component.label}</span>
							<span class="meta">x:{component.pos.x} y:{component.pos.y}</span>
						</div>
						<button
							type="button"
							class="action-button danger"
							onclick={() => handleRemoveComponent(component.id)}
							aria-label={`Delete component ${component.id}`}
						>
							Delete
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="panel" aria-labelledby="wire-heading">
		<h2 id="wire-heading">Wire pins</h2>
		<p class="muted">Connect outputs to inputs. Two outputs on the same net are not allowed.</p>
		<div class="wire-grid">
			<label class="field" for="from-pin">
				<span class="field-label">From pin</span>
				<select id="from-pin" class="text-input" bind:value={fromPin}>
					<option value="">Select a pin</option>
					{#each pinOptions as pin (pin.ref)}
						<option value={pin.ref}>{pin.label}</option>
					{/each}
				</select>
			</label>
			<label class="field" for="to-pin">
				<span class="field-label">To pin</span>
				<select id="to-pin" class="text-input" bind:value={toPin}>
					<option value="">Select a pin</option>
					{#each pinOptions as pin (pin.ref)}
						<option value={pin.ref}>{pin.label}</option>
					{/each}
				</select>
			</label>
			<div class="wire-action">
				<button type="button" class="action-button primary" onclick={handleConnect} disabled={!fromPin || !toPin}>
					Connect pins
				</button>
			</div>
		</div>
	</section>

	<section class="panel" aria-labelledby="nets-heading">
		<h2 id="nets-heading">Nets</h2>
		{#if builder.circuit.nets.length === 0}
			<p class="muted">No wires yet.</p>
		{:else}
			<ul class="item-list">
				{#each builder.circuit.nets as net (net.id)}
					<li class="item-row">
						<div class="item-main">
							<strong>{net.id}</strong>
							<span class="meta net-pins">{net.pins.join(', ')}</span>
						</div>
						<button
							type="button"
							class="action-button danger"
							onclick={() => handleRemoveWire(net.id)}
							aria-label={`Delete wire ${net.id}`}
						>
							Delete wire
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="panel" aria-labelledby="save-heading">
		<div class="section-head">
			<h2 id="save-heading">Save and load</h2>
			<button type="button" class="action-button primary" onclick={handleSave}>Save on this device</button>
		</div>
		<p class="muted">Saved circuits stay in this browser only.</p>
		{#if savedCircuits.length === 0}
			<p class="muted">No saved circuits yet.</p>
		{:else}
			<ul class="item-list">
				{#each savedCircuits as circuit (circuit.id)}
					<li class="item-row">
						<div class="item-main">
							<strong>{circuit.label}</strong>
							<span class="meta">{new Date(circuit.savedAt).toLocaleString()}</span>
						</div>
						<div class="button-row">
							<button type="button" class="action-button" onclick={() => handleLoad(circuit)}>Load</button>
							<button type="button" class="action-button danger" onclick={() => handleDeleteSaved(circuit.id)}>
								Delete
							</button>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="panel" aria-labelledby="challenge-heading">
		<h2 id="challenge-heading">Challenge link</h2>
		<p class="muted">The link contains the circuit and a seed. It does not contain the hidden fault.</p>
		<div class="wire-grid">
			<label class="field" for="challenge-seed">
				<span class="field-label">Seed</span>
				<input id="challenge-seed" class="text-input" type="text" maxlength="40" bind:value={challengeSeed} />
			</label>
			<div class="wire-action button-row">
				<button type="button" class="action-button" onclick={handleCopyChallenge}>Copy challenge link</button>
				<button type="button" class="action-button" onclick={handleTestInLab}>Create test link</button>
				{#if challengeUrl}
					<a class="action-button link-button" href={challengeUrl}>Test in lab</a>
				{/if}
			</div>
		</div>
		{#if challengeUrl}
			<label class="field" for="challenge-url">
				<span class="field-label">Challenge URL</span>
				<input id="challenge-url" class="text-input" type="text" readonly value={challengeUrl} />
			</label>
		{/if}
	</section>

	<section class="panel status-panel" aria-labelledby="status-heading">
		<h2 id="status-heading">Status</h2>
		{#if status}
			<p class="status" role="status">{status}</p>
		{/if}
		{#if errorMessage}
			<p class="error" role="alert">{errorMessage}</p>
		{/if}
		{#if validationErrors.length > 0}
			<div class="validation">
				<p class="validation-title">Validation issues</p>
				<ul>
					{#each validationErrors as issue, index (`${index}-${issue}`)}
						<li>{issue}</li>
					{/each}
				</ul>
			</div>
		{:else}
			<p class="muted">Circuit looks valid for saving or sharing.</p>
		{/if}
	</section>
</div>

<style>
	.builder-shell {
		min-height: 100vh;
		padding: 1rem 1rem 2.5rem;
		max-width: 72rem;
		margin: 0 auto;
		font-family: 'IBM Plex Sans', 'Aptos', system-ui, sans-serif;
		color: #1c2a2f;
	}
	.hero { padding: 0.75rem 0 1rem; }
	.eyebrow {
		margin: 0 0 0.4rem;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #4b6a64;
	}
	h1 {
		margin: 0;
		font-size: clamp(2rem, 8vw, 3.2rem);
		line-height: 0.95;
		letter-spacing: -0.03em;
		color: #16342f;
	}
	.lede {
		max-width: 42rem;
		font-size: 1rem;
		line-height: 1.6;
		margin: 0.8rem 0 0;
		color: #314846;
	}
	.back-link {
		display: inline-block;
		margin-top: 0.85rem;
		color: #155f57;
		font-weight: 700;
		text-decoration-thickness: 1.5px;
		text-underline-offset: 0.18em;
	}
	.panel {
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
		justify-content: space-between;
		gap: 0.75rem;
		align-items: flex-start;
	}
	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.1rem;
		color: #173330;
	}
	.field {
		display: block;
		min-width: 0;
	}
	.field-label {
		display: block;
		margin-bottom: 0.35rem;
		font-weight: 700;
		color: #1f3f3a;
		font-size: 0.92rem;
	}
	.text-input {
		width: 100%;
		max-width: 100%;
		min-height: 2.75rem;
		padding: 0.55rem 0.7rem;
		border-radius: 0.6rem;
		border: 1px solid #8aa39a;
		background: #ffffff;
		color: #173330;
		font: inherit;
	}
	.text-input:focus-visible,
	.action-button:focus-visible,
	.back-link:focus-visible {
		outline: 3px solid #0f766e;
		outline-offset: 2px;
	}
	.button-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		align-items: center;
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
		text-decoration: none;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}
	.action-button:hover:enabled { background: #edf4f1; }
	.action-button:disabled { opacity: 0.55; cursor: not-allowed; }
	.action-button.primary {
		border-color: #145f57;
		background: #196f66;
		color: #fff;
	}
	.action-button.primary:hover:enabled { background: #145f57; }
	.action-button.danger {
		border-color: #a86b61;
		color: #6f2d24;
		background: #fff8f7;
	}
	.link-button { align-self: flex-start; }
	.item-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.65rem;
	}
	.item-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.75rem;
		align-items: center;
		padding: 0.75rem;
		border: 1px solid #d8e5e0;
		border-radius: 0.7rem;
		background: #fff;
	}
	.item-main {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 0.85rem;
		align-items: baseline;
		min-width: 0;
	}
	.meta {
		color: #4a655f;
		font-size: 0.92rem;
		overflow-wrap: anywhere;
	}
	.net-pins { word-break: break-word; }
	.wire-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
		align-items: end;
	}
	.wire-action { min-width: 0; }
	.muted {
		margin: 0;
		color: #4a655f;
		line-height: 1.5;
	}
	.status-panel p { margin: 0; }
	.status {
		padding: 0.75rem 0.9rem;
		border-radius: 0.65rem;
		background: #edf7f4;
		border: 1px solid #b9d8cf;
		color: #18463f;
		line-height: 1.45;
	}
	.error {
		margin-top: 0.65rem;
		padding: 0.75rem 0.9rem;
		border-radius: 0.65rem;
		background: #fff5f4;
		border: 1px solid #e3bdb8;
		color: #7a2e25;
		line-height: 1.45;
	}
	.validation {
		margin-top: 0.75rem;
		color: #5a4a12;
	}
	.validation-title {
		margin: 0 0 0.35rem;
		font-weight: 700;
	}
	.validation ul {
		margin: 0;
		padding-left: 1.2rem;
		line-height: 1.5;
	}
	.canvas-hint { margin-top: 0.25rem; font-size: 0.9rem; }
	.builder-canvas { position: relative; min-height: 420px; border: 1px solid #c8d8d2; border-radius: 0.8rem; background: linear-gradient(90deg, rgba(22,74,68,0.04) 1px, transparent 1px), linear-gradient(rgba(22,74,68,0.04) 1px, transparent 1px), #fbfefd; background-size: 24px 24px; overflow: auto; touch-action: none; }
	.wire-layer { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
	.wire-line { stroke: #2f7d72; stroke-width: 2.5; stroke-linecap: round; opacity: 0.85; }
	.canvas-node { position: absolute; width: 120px; background: #fff; border: 1px solid #9bb5ac; border-radius: 0.75rem; box-shadow: 0 4px 10px rgba(23,51,48,0.06); padding: 0.45rem 0.45rem 0.55rem; user-select: none; }
	.canvas-node-head { display:flex; justify-content:space-between; gap:0.35rem; align-items:baseline; padding:0.15rem 0.1rem 0.35rem; border:0; border-bottom:1px solid #e3ece8; margin-bottom:0.35rem; cursor:grab; touch-action:none; width:100%; background:transparent; font:inherit; text-align:left; }
	.canvas-node-head:active { cursor: grabbing; }
	.canvas-node-title { font-size:0.86rem; font-weight:700; color:#173330; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
	.canvas-node-type { font-size:0.72rem; color:#56706a; text-transform:uppercase; }
	.canvas-pins { display:grid; gap:0.25rem; }
	.pin-btn { min-height:1.75rem; display:inline-flex; align-items:center; gap:0.35rem; padding:0.15rem 0.25rem; border:1px solid transparent; border-radius:0.45rem; background:transparent; color:#24423d; font:inherit; font-size:0.76rem; cursor:pointer; }
	.pin-btn:hover { background:#f0f7f5; border-color:#cfe0da; }
	.pin-btn:focus-visible,.node-delete:focus-visible { outline:3px solid #0f766e; outline-offset:1px; }
	.pin-in { justify-content:flex-start; } .pin-out { justify-content:flex-end; flex-direction:row-reverse; }
	.pin-dot { width:10px; height:10px; border-radius:999px; background:#7ea59a; border:2px solid #fff; box-shadow:0 0 0 1px #5f8a7f; flex:none; }
	.pin-out .pin-dot { background:#2f8f7f; box-shadow:0 0 0 1px #1f6a5f; }
	.pin-selected { background:#e8f6f2; border-color:#4f9e90; }
	.pin-selected .pin-dot { background:#f59e0b; box-shadow:0 0 0 2px #b45309; }
	.node-delete { position:absolute; top:0.2rem; right:0.25rem; width:1.5rem; height:1.5rem; border:0; border-radius:0.4rem; background:transparent; color:#7a4a44; font-size:1rem; line-height:1; cursor:pointer; }
	.node-delete:hover { background:#fff1ef; }
	.palette-item[draggable="true"] { cursor: grab; }
	@media (min-width: 48rem) {
		.wire-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
		.builder-canvas { min-height: 520px; }
	}
	@media (max-width: 30rem) {
		.builder-shell { padding: 0.75rem 0.75rem 2rem; }
		.panel { padding: 0.85rem; }
		.action-button { width: 100%; }
		.button-row { align-items: stretch; }
		.item-row { align-items: stretch; }
	}
</style>
