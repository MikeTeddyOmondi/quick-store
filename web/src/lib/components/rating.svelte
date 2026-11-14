<script lang="ts">
	import { Star } from '@lucide/svelte';
	import { formatRating } from '$lib/format';
	import { cn } from '$lib/utils';

	let { rating, class: className = '', size = 'sm' }: { rating: number; class?: string; size?: 'sm' | 'md' } = $props();

	const starSize = $derived(size === 'md' ? 'size-4' : 'size-3.5');
	const full = $derived(Math.round(rating));
</script>

<span class={cn('inline-flex items-center gap-0.5', className)} aria-label={`Rated ${formatRating(rating)} out of 5`}>
	{#each [1, 2, 3, 4, 5] as n}
		<Star class={cn(starSize, 'fill-current', n <= full ? 'text-amber-500' : 'text-muted-foreground/40')} />
	{/each}
	<span class="ml-1 text-xs font-medium text-muted-foreground">{formatRating(rating)}</span>
</span>