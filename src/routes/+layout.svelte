<script lang="ts">
	import { onMount } from 'svelte';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
			// SvelteKit builds src/service-worker.ts into /service-worker.js.
			// Registration can fail in development; offline support stays optional.
			void navigator.serviceWorker.register('/service-worker.js', { type: 'module' }).catch(() => {
				// Ignore: the app still works online and in memory.
			});
		}
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="description" content="FaultLab - digital and analog fault-finding lab" />
</svelte:head>

{@render children()}
