<script lang="ts">
	import { onMount } from 'svelte';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import AppShell from '#lib/components/app/AppShell.svelte';
	import GlobalAgeGate from '#lib/components/app/GlobalAgeGate.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
			void navigator.serviceWorker.register('/service-worker.js', { type: 'module' }).catch(() => {});
		}
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="description" content="FaultLab - digital and analog fault-finding lab" />
	<meta name="theme-color" content="#175a54" />
	<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
</svelte:head>

<AppShell>
	{@render children()}
</AppShell>
<GlobalAgeGate />
