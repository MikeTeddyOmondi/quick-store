<script lang="ts">
	import { page } from '$app/state';
	import { RefreshCw, Store, Tag } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import LostBag from '$lib/components/illustrations/lost-bag.svelte';
	import Unplugged from '$lib/components/illustrations/unplugged.svelte';

	const status = $derived(page.status);
	const notFound = $derived(status === 404);
	const title = $derived(notFound ? "We couldn't find that page" : 'Something came unplugged');
	const message = $derived(
		notFound
			? 'The page or product you were looking for may have sold out, moved, or never existed.'
			: "Our side hit a snag. It's not you. Give it a moment and try again."
	);
</script>

<svelte:head><title>{status} · Quick Store</title></svelte:head>

<section class="mx-auto flex max-w-xl flex-col items-center gap-6 py-10 text-center sm:py-16">
	<div class="w-full text-foreground">
		{#if notFound}<LostBag />{:else}<Unplugged />{/if}
	</div>

	<p class="font-display text-7xl leading-none tracking-tight text-brand-accent sm:text-8xl">{status}</p>

	<div class="space-y-2">
		<h1 class="font-display text-3xl sm:text-4xl">{title}</h1>
		<p class="text-muted-foreground">{message}</p>
		{#if !notFound && page.error?.message}
			<p class="font-mono text-xs text-muted-foreground/80">{page.error.message}</p>
		{/if}
	</div>

	<div class="flex flex-wrap justify-center gap-2">
		{#if notFound}
			<Button href="/"><Store class="size-4" /> Back to the store</Button>
			<Button variant="outline" href="/?promo=1"><Tag class="size-4" /> See this week's promos</Button>
		{:else}
			<Button onclick={() => location.reload()}><RefreshCw class="size-4" /> Try again</Button>
			<Button variant="outline" href="/"><Store class="size-4" /> Back to the store</Button>
		{/if}
	</div>
</section>
