<script lang="ts">
	import { PackageOpen } from '@lucide/svelte';
	import { cn } from '$lib/utils';

	let {
		title,
		description,
		action,
		class: className = ''
	}: {
		title: string;
		description?: string;
		action?: import('svelte').Snippet;
		class?: string;
	} = $props();
</script>

<div class={cn('flex flex-col items-center justify-center gap-2 rounded-lg border border-border border-dashed px-6 py-14 text-center', className)}>
	<div class="rounded-full bg-muted p-3 text-muted-foreground">
		<PackageOpen class="size-6" />
	</div>
	<h3 class="font-display text-lg font-semibold text-foreground">{title}</h3>
	{#if description}
		<p class="max-w-sm text-sm text-muted-foreground">{description}</p>
	{/if}
	{#if action}
		<div class="mt-2">{@render action()}</div>
	{/if}
</div>