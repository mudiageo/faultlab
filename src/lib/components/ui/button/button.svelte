<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { cn } from '../cn.js';

	let {
		class: className,
		variant = 'default',
		size = 'default',
		type = 'button',
		children,
		...rest
	}: HTMLButtonAttributes & {
		variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'danger';
		size?: 'default' | 'sm' | 'icon';
	} = $props();

	const variants: Record<string, string> = {
		default: 'bg-primary text-primary-foreground hover:opacity-92',
		secondary: 'bg-secondary text-secondary-foreground hover:bg-accent',
		outline: 'border border-border bg-card hover:bg-accent',
		ghost: 'hover:bg-accent text-foreground',
		danger: 'bg-destructive text-white hover:opacity-92'
	};
	const sizes: Record<string, string> = {
		default: 'h-10 px-4 py-2',
		sm: 'h-9 px-3 text-sm',
		icon: 'h-10 w-10'
	};
</script>

<button
	{type}
	class={cn(
		'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
		variants[variant],
		sizes[size],
		className
	)}
	{...rest}
>
	{@render children?.()}
</button>
