<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { OrbitControls, useOrbitControls } from '@threlte/extras';
	import { onMount } from 'svelte';
	import type { BenchScene } from './sceneData.ts';
	import { shouldFallbackTo2d } from './capability.ts';

	let {
		scene,
		selectedNode,
		onselect,
		onfallback,
		onresetready
	}: {
		scene: BenchScene;
		selectedNode: string | null;
		onselect: (node: string) => void;
		onfallback: () => void;
		onresetready: (reset: () => void) => void;
	} = $props();

	const controls = useOrbitControls();

	let frames = 0;
	let startMs = performance.now();
	let sampleDone = false;

	onMount(() => {
		// Expose camera reset once OrbitControls is mounted.
		onresetready(() => {
			const c = controls.current as { reset?: () => void } | undefined;
			c?.reset?.();
		});
	});

	useTask(() => {
		if (sampleDone) return;
		if (typeof document !== 'undefined' && document.hidden) return;
		frames += 1;
		const elapsedMs = performance.now() - startMs;
		if (elapsedMs < 1500) return;
		sampleDone = true;
		if (shouldFallbackTo2d({ frames, elapsedMs })) {
			onfallback();
		}
	});

	function chipColor(type: string): string {
		switch (type) {
			case 'and':
				return '#2f6f68';
			case 'or':
				return '#7a5a2a';
			case 'xor':
				return '#6b4a7a';
			case 'not':
				return '#8a3f3f';
			case 'nand':
				return '#3f5f8a';
			case 'switch':
				return '#5f7a4a';
			case 'lamp':
				return '#8a7a3a';
			default:
				return '#465a63';
		}
	}

	function chipSize(type: string): { w: number; h: number; d: number } {
		if (type === 'switch' || type === 'lamp') return { w: 1.1, h: 0.45, d: 0.9 };
		return { w: 1.9, h: 0.5, d: 1.15 };
	}

	function wireMid(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) {
		return [(from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2] as [number, number, number];
	}

	function wireLength(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): number {
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		const dz = to.z - from.z;
		return Math.sqrt(dx * dx + dy * dy + dz * dz);
	}

	function wireRotation(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) {
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		const dz = to.z - from.z;
		const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
		// Align a Y-axis box along the wire direction.
		// Default box axis is Y (0,1,0). Rotation from Y to dir:
		const yaw = Math.atan2(dx, dz);
		const pitch = Math.acos(Math.max(-1, Math.min(1, dy / len))) - Math.PI / 2;
		return [pitch, yaw, 0] as [number, number, number];
	}

	function pinPosition(chipX: number, chipZ: number, pinIndex: number, pinCount: number) {
		// Place pins along the front/back edges of the package.
		const half = (pinCount - 1) / 2;
		const spacing = 0.45;
		const offset = (pinIndex - half) * spacing;
		const side = pinIndex < Math.ceil(pinCount / 2) ? -1 : 1;
		const rowIndex = side === -1 ? pinIndex : pinIndex - Math.ceil(pinCount / 2);
		const rowHalf = (Math.ceil(pinCount / 2) - 1) / 2;
		const x = chipX + (rowIndex - rowHalf) * spacing;
		const z = chipZ + side * 0.78;
		return [x, 0.08, z] as [number, number, number];
	}

	function isSelected(node: string): boolean {
		return selectedNode === node;
	}
</script>

<T.PerspectiveCamera makeDefault position={[10, 7, 10]} fov={45}>
	<OrbitControls enableDamping enableZoom />
</T.PerspectiveCamera>

<T.AmbientLight intensity={0.45} />
<T.DirectionalLight position={[10, 12, 6]} intensity={1.1} castShadow />
<T.DirectionalLight position={[-6, 8, -4]} intensity={0.35} />

<T.GridHelper args={[24, 24, '#7e9a91', '#b8ccc5']} position.y={-0.01} />

<!-- Bench surface -->
<T.Mesh position={[0, -0.12, 0]} receiveShadow>
	<T.BoxGeometry args={[20, 0.2, 12]} />
	<T.MeshStandardMaterial color="#dbe7e1" />
</T.Mesh>

{#each scene.wires as wire (wire.id)}
	{@const len = wireLength(wire.from, wire.to)}
	<T.Mesh position={wireMid(wire.from, wire.to)} rotation={wireRotation(wire.from, wire.to)}>
		<T.BoxGeometry args={[0.06, len, 0.06]} />
		<T.MeshStandardMaterial color="#6f8780" />
	</T.Mesh>
{/each}

{#each scene.chips as chip (chip.id)}
	{@const selected = chip.pins.some((p) => isSelected(p.id))}
	<T.Group position={[chip.position.x, 0, chip.position.z]}>
		{@const size = chipSize(chip.type)}
		<!-- IC/component package body -->
		<T.Mesh position={[0, 0.32, 0]} castShadow receiveShadow>
			<T.BoxGeometry args={[selected ? size.w + 0.15 : size.w, selected ? size.h + 0.06 : size.h, selected ? size.d + 0.1 : size.d]} />
			<T.MeshStandardMaterial color={chipColor(chip.type)} />
		</T.Mesh>
		<!-- Selection marker (non-colour indicator via size/positioned notch) -->
		{#if selected}
			<T.Mesh position={[0, 0.66, 0]}>
				<T.BoxGeometry args={[0.35, 0.08, 0.35]} />
				<T.MeshStandardMaterial color="#fff6b8" />
			</T.Mesh>
		{/if}
		<!-- Pin 1 notch -->
		<T.Mesh position={[-0.78, 0.33, -0.48]}>
			<T.CylinderGeometry args={[0.08, 0.08, 0.52, 12]} />
			<T.MeshStandardMaterial color="#d7e2dc" />
		</T.Mesh>

		{#each chip.pins as pin, pinIndex (pin.id)}
			{@const pos = pinPosition(0, 0, pinIndex, chip.pins.length)}
			{@const pinSelected = isSelected(pin.id)}
			<T.Mesh
				position={pos}
				onclick={(e: { stopPropagation: () => void }) => {
					e.stopPropagation();
					onselect(pin.id);
				}}
			>
				<T.BoxGeometry args={[pinSelected ? 0.2 : 0.16, 0.12, pinSelected ? 0.2 : 0.16]} />
				<T.MeshStandardMaterial color={pinSelected ? '#ffd36a' : '#c2cfca'} />
			</T.Mesh>
		{/each}
	</T.Group>
{/each}
