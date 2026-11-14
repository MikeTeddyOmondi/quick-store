<script lang="ts">
	import { ImageOff } from '@lucide/svelte';
	import { cn } from '$lib/utils';
	import { Skeleton } from '$lib/components/ui/skeleton';

	let {
		src,
		alt,
		ratio = 'square',
		fit = 'contain',
		class: className = ''
	}: {
		src: string;
		alt: string;
		ratio?: 'square' | '4:5' | '3:2';
		// Manufacturer studio shots look best whole on white; 'cover' crops to fill.
		fit?: 'contain' | 'cover';
		class?: string;
	} = $props();

	let status = $state<'loading' | 'loaded' | 'error'>('loading');

	const wrapperClass = $derived(
		cn(
			'relative overflow-hidden', fit === 'contain' ? 'bg-white' : 'bg-muted',
			ratio === 'square' && 'aspect-square',
			ratio === '4:5' && 'aspect-[4/5]',
			ratio === '3:2' && 'aspect-[3/2]',
			className
		)
	);

	function onLoad() {
		status = 'loaded';
	}

	function onError() {
		status = 'error';
	}
</script>

<div class={wrapperClass} role="img" aria-label={alt}>
	{#if status === 'loading'}
		<Skeleton class="absolute inset-0 h-full w-full rounded-none" />
	{:else if status === 'error'}
		<div class="img-fallback p-4 text-center text-xs">
			<div class="flex flex-col items-center gap-2 opacity-70">
				<ImageOff class="size-6" />
				<span>Image unavailable</span>
			</div>
		</div>
	{/if}
	<img
		{src}
		{alt}
		loading="lazy"
		decoding="async"
		class={cn(
			'absolute inset-0 h-full w-full object-center transition-opacity duration-300',
			fit === 'contain' ? 'object-contain p-[8%]' : 'object-cover',
			status === 'loaded' ? 'opacity-100' : 'opacity-0'
		)}
		onload={onLoad}
		onerror={onError}
	/>
</div>