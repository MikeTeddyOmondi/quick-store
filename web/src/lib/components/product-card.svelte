<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { ShoppingCart, Check, LoaderCircle } from '@lucide/svelte';
	import type { Product } from '$lib/types';
	import { formatMoney } from '$lib/format';
	import { cart } from '$lib/stores/cart.svelte';
	import AspectImage from './aspect-image.svelte';
	import Rating from './rating.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';

	let { product }: { product: Product } = $props();

	const outOfStock = $derived(product.stock <= 0);
	const href = $derived(`/p/${product.slug || product.id}`);
	const inCart = $derived(cart.items.some((i) => i.productId === product.id));
	const savePct = $derived(
		product.isPromo && product.listPrice > 0
			? Math.round(((product.listPrice - product.basePrice) / product.listPrice) * 100)
			: 0
	);

	let adding = $state(false);

	async function onQuickAdd() {
		if (outOfStock) return;
		adding = true;
		try {
			await cart.add(product, null, 1);
			toast.success('Added to cart', {
				description: product.name,
				action: { label: 'View cart', onClick: () => (location.href = '/cart') }
			});
		} catch (e) {
			toast.error('Could not add to cart', { description: e instanceof Error ? e.message : 'Something went wrong.' });
		} finally {
			adding = false;
		}
	}
</script>

<article
	class="group flex h-full flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-lg"
>
	<a {href} class="relative block aspect-square w-full overflow-hidden bg-muted">
		<div class="size-full transition-transform duration-300 group-hover:scale-105">
			<AspectImage src={product.images[0]?.url ?? ''} alt={product.images[0]?.alt ?? product.name} ratio="square" />
		</div>
		<span class="absolute left-2 top-2 flex flex-col items-start gap-1">
			{#if outOfStock}
				<Badge variant="destructive">Out of stock</Badge>
			{:else}
				{#if product.isPromo}
					<Badge class="bg-brand-accent text-brand-accent-foreground shadow-sm">-{savePct}%</Badge>
				{/if}
				{#if product.stock < 10}
					<Badge variant="outline" class="bg-background/90 backdrop-blur">Only {product.stock} left</Badge>
				{/if}
			{/if}
		</span>
	</a>

	<div class="flex flex-1 flex-col gap-1 p-3 sm:p-4">
		<p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{product.brand}</p>
		<a {href} class="block">
			<h3 class="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug group-hover:text-brand">{product.name}</h3>
		</a>
		<Rating rating={product.rating} />

		<div class="mt-auto flex flex-col gap-3 pt-2">
			<div class="flex flex-wrap items-baseline gap-x-2">
				<span class="text-base font-bold tabular-nums sm:text-lg">{formatMoney(product.basePrice, product.currency)}</span>
				{#if product.isPromo}
					<span class="text-xs text-muted-foreground line-through tabular-nums">{formatMoney(product.listPrice, product.currency)}</span>
				{/if}
			</div>
			<!-- Mouse/trackpad: revealed on card hover or keyboard focus (space stays
			     reserved so the grid never shifts). Touch: always visible. -->
			<Button
				size="sm"
				variant={inCart ? 'secondary' : 'default'}
				class="w-full transition-[opacity,translate] duration-200 ease-out pointer-fine:translate-y-1 pointer-fine:opacity-0 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:translate-y-0 pointer-fine:group-focus-within:opacity-100"
				onclick={onQuickAdd}
				disabled={adding || outOfStock}
			>
				{#if adding}
					<LoaderCircle class="size-4 animate-spin" />
				{:else if inCart}
					<Check class="size-4" />
				{:else}
					<ShoppingCart class="size-4" />
				{/if}
				{outOfStock ? 'Out of stock' : inCart ? 'Add another' : 'Add to cart'}
			</Button>
		</div>
	</div>
</article>
