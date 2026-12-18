<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { CircuitBoard, GraduationCap, Hammer, LayoutDashboard, FlaskConical, User } from '@lucide/svelte';

	let { children }: { children: Snippet } = $props();

	const nav = [
		{ href: '/', label: 'Lab', icon: CircuitBoard, match: (p: string) => p === '/' || p.startsWith('/builder') },
		{ href: '/student', label: 'Student', icon: GraduationCap, match: (p: string) => p.startsWith('/student') || p.startsWith('/join') },
		{ href: '/teacher', label: 'Teacher', icon: LayoutDashboard, match: (p: string) => p.startsWith('/teacher') }
	] as const;

	const path = $derived(page.url.pathname);
	const title = $derived.by(() => {
		if (path.startsWith('/builder')) return 'Builder';
		if (path.startsWith('/student')) return 'Student';
		if (path.startsWith('/teacher')) return 'Teacher';
		if (path.startsWith('/join')) return 'Join class';
		return 'Lab';
	});
</script>

<div class="app-shell">
	<aside class="sidebar" aria-label="Main navigation">
		<a class="brand" href="/">
			<div class="brand-mark" aria-hidden="true"><FlaskConical size={20} /></div>
			<div class="brand-text">
				<span class="brand-name">FaultLab</span>
				<span class="brand-tag">Fault-finding lab</span>
			</div>
		</a>

		<nav class="side-nav">
			{#each nav as item}
				{@const active = item.match(path)}
				<a class="side-link" href={item.href} aria-current={active ? 'page' : undefined}>
					<item.icon size={18} aria-hidden="true" />
					<span>{item.label}</span>
				</a>
			{/each}
			<a class="side-link" href="/builder" aria-current={path.startsWith('/builder') ? 'page' : undefined}>
				<Hammer size={18} aria-hidden="true" />
				<span>Builder</span>
			</a>
		</nav>

		<div class="sidebar-foot">
			<p class="sidebar-note">Probe. Narrow suspects. Diagnose.</p>
		</div>
	</aside>

	<div class="shell-main">
		<header class="topbar">
			<div class="topbar-left">
				<a class="mobile-brand" href="/" aria-label="FaultLab home">
					<span class="brand-mark small" aria-hidden="true"><FlaskConical size={18} /></span>
					<span class="brand-name">FaultLab</span>
				</a>
				<p class="page-title">{title}</p>
			</div>
			<div class="topbar-right">
				<span class="status-pill"><span class="dot" aria-hidden="true"></span>18+ lab</span>
			</div>
		</header>

		<main class="content">
			{@render children()}
		</main>
	</div>

	<nav class="bottom-nav" aria-label="Main navigation">
		{#each nav as item}
			{@const active = item.match(path)}
			<a class="bottom-link" href={item.href} aria-current={active ? 'page' : undefined}>
				<item.icon size={20} aria-hidden="true" />
				<span>{item.label}</span>
			</a>
		{/each}
	</nav>
</div>

<style>
	.app-shell {
		min-height: 100dvh;
		display: grid;
		grid-template-columns: 260px minmax(0, 1fr);
		background: var(--background);
	}
	.sidebar {
		position: sticky;
		top: 0;
		align-self: start;
		height: 100dvh;
		padding: 1.25rem 1rem;
		border-right: 1px solid var(--border);
		background: linear-gradient(180deg, #fbfefd 0%, #f3f8f7 100%);
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.25rem 0.25rem 0.5rem;
		text-decoration: none;
		color: inherit;
	}
	.brand-mark {
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.9rem;
		display: grid;
		place-items: center;
		background: var(--primary);
		color: var(--primary-foreground);
		box-shadow: 0 8px 20px rgba(23, 90, 84, 0.18);
	}
	.brand-mark.small { width: 2rem; height: 2rem; border-radius: 0.7rem; }
	.brand-name { display: block; font-weight: 800; font-size: 1.1rem; letter-spacing: -0.01em; color: #16312d; }
	.brand-tag { display: block; font-size: 0.76rem; color: var(--muted-foreground); margin-top: 0.1rem; }
	.side-nav { display: flex; flex-direction: column; gap: 0.35rem; }
	.side-link {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 0.85rem;
		border-radius: 0.9rem;
		color: #39514d;
		text-decoration: none;
		font-weight: 600;
		font-size: 0.94rem;
	}
	.side-link:hover { background: #eaf3f1; color: #16312d; }
	.side-link[aria-current='page'] {
		background: #dcefeb;
		color: #12423d;
		box-shadow: inset 0 0 0 1px #bfd9d3;
	}
	.sidebar-foot { margin-top: auto; padding: 0.75rem; }
	.sidebar-note { margin: 0; font-size: 0.8rem; color: var(--muted-foreground); line-height: 1.5; }

	.shell-main { min-width: 0; display: flex; flex-direction: column; }
	.topbar {
		position: sticky;
		top: 0;
		z-index: 20;
		height: 4rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0 1.25rem;
		border-bottom: 1px solid rgba(215, 228, 225, 0.9);
		background: rgba(247, 251, 250, 0.86);
		backdrop-filter: blur(10px);
	}
	.topbar-left { display: flex; align-items: center; gap: 0.9rem; min-width: 0; }
	.mobile-brand { display: none; align-items: center; gap: 0.55rem; text-decoration: none; color: inherit; }
	.page-title { margin: 0; font-size: 1rem; font-weight: 700; color: #24413d; }
	.status-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.45rem 0.75rem;
		border-radius: 999px;
		background: #eef6f4;
		border: 1px solid #d8e8e4;
		color: #3f615c;
		font-size: 0.78rem;
		font-weight: 700;
	}
	.dot { width: 0.45rem; height: 0.45rem; border-radius: 999px; background: #2f9e7a; box-shadow: 0 0 0 4px rgba(47, 158, 122, 0.12); }

	.content {
		min-width: 0;
		padding: 1.25rem 1.25rem calc(2rem + env(safe-area-inset-bottom));
	}

	.bottom-nav {
		display: none;
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 30;
		padding: 0.5rem 0.75rem calc(0.5rem + env(safe-area-inset-bottom));
		background: rgba(251, 253, 253, 0.96);
		border-top: 1px solid var(--border);
		backdrop-filter: blur(10px);
		grid-template-columns: repeat(3, 1fr);
		gap: 0.5rem;
	}
	.bottom-link {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		min-height: 3.25rem;
		border-radius: 0.9rem;
		color: #56706c;
		text-decoration: none;
		font-size: 0.72rem;
		font-weight: 700;
	}
	.bottom-link[aria-current='page'] {
		color: #12423d;
		background: #e6f2ef;
	}

	@media (max-width: 860px) {
		.app-shell { grid-template-columns: 1fr; }
		.sidebar { display: none; }
		.mobile-brand { display: inline-flex; }
		.page-title { display: none; }
		.topbar { padding: 0 1rem; }
		.content { padding: 1rem 1rem calc(5.5rem + env(safe-area-inset-bottom)); }
		.bottom-nav { display: grid; }
	}
</style>
