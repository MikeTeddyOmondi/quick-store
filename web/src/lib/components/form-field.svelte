<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Label } from '$lib/components/ui/label';
	import { cn } from '$lib/utils';

	let {
		label,
		error,
		children,
		class: className = ''
	}: {
		label: string;
		error?: string;
		children: Snippet;
		class?: string;
	} = $props();
</script>

<div class={cn('space-y-1.5', className)}>
	<Label>{label}</Label>
	{@render children()}
	{#if error}
		<p class="text-xs font-medium text-destructive">{error}</p>
	{/if}
</div>