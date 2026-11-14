<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { Minus, Plus, ArrowLeft, ShoppingCart, Truck, ShieldCheck, RotateCcw, Tag, LoaderCircle, PackageX } from '@lucide/svelte';
	import { formatMoney } from '$lib/format';
	import { cart } from '$lib/stores/cart.svelte';
	import { AspectImage, Rating } from '$lib/components';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import * as Card from '$lib/components/ui/card';

	let { data } = $props();
	const product = $derived(data.product);
	const store = $derived(data.store);
	const category = $derived(data.categories.find((c) => c.id === product.categoryId));

	let quantity = $state(1);
	let adding = $state(false);
	const outOfStock = $derived(product.stock <= 0);
	const savings = $derived(product.isPromo ? product.listPrice - product.basePrice : 0);

	function bump(delta: number) {
		quantity = Math.min(product.stock, Math.max(1, quantity + delta));
	}

	async function addToCart() {
		if (outOfStock) return;
		adding = true;
		try {
			await cart.add(product, null, quantity);
			toast.success('Added to cart', {
				description: `${quantity} × ${product.name}`,
				action: { label: 'View cart', onClick: () => (location.href = '/cart') }
			});
		} catch (e) {
			toast.error('Could not add to cart', { description: e instanceof Error ? e.message : 'Something went wrong.' });
		} finally {
			adding = false;
		}
	}
</script>

<svelte:head>
	<title>{product.name} - {store.name}</title>
</svelte:head>

<nav class="mb-4 flex items-center gap-1 text-sm text-muted-foreground">
	<Button variant="ghost" size="sm" href="/" class="-ml-2"><ArrowLeft class="size-4" /> Store</Button>
	{#if category}
		<span>/</span>
		<a href={`/?category=${category.slug}`} class="truncate hover:text-foreground">{category.name}</a>
	{/if}
</nav>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
	<Card.Root class="overflow-hidden p-0">
		<div class="relative bg-muted">
			<AspectImage src={product.images[0]?.url ?? ''} alt={product.images[0]?.alt ?? product.name} ratio="square" />
			{#if product.isPromo}
				<Badge class="absolute left-3 top-3 bg-brand-accent text-brand-accent-foreground shadow"><Tag class="size-3" /> This week's promo</Badge>
			{/if}
		</div>
	</Card.Root>

	<div class="flex flex-col gap-5">
		<div class="space-y-2">
			<p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{product.brand}</p>
			<h1 class="font-display text-2xl font-bold tracking-tight sm:text-4xl">{product.name}</h1>
			<div class="flex flex-wrap items-center gap-2">
				<Rating rating={product.rating} />
				<span class="text-xs text-muted-foreground">SKU {product.sku}</span>
				{#each product.tags as tag (tag)}<Badge variant="secondary" class="capitalize">{tag}</Badge>{/each}
			</div>
		</div>

		<Card.Root>
			<Card.Content class="space-y-4">
				<div class="flex flex-wrap items-end justify-between gap-3">
					<div>
						<p class="font-display text-3xl font-bold tabular-nums">{formatMoney(product.basePrice, product.currency)}</p>
						{#if product.isPromo}
							<p class="text-sm text-muted-foreground">
								<span class="line-through">{formatMoney(product.listPrice, product.currency)}</span>
								<span class="ml-1 font-medium text-brand">Save {formatMoney(savings, product.currency)}</span>
							</p>
						{/if}
					</div>
					{#if outOfStock}
						<Badge variant="destructive"><PackageX class="size-3" /> Out of stock</Badge>
					{:else}
						<Badge variant={product.stock < 10 ? 'outline' : 'secondary'}>{product.stock} in stock</Badge>
					{/if}
				</div>

				<div class="hidden flex-wrap items-center gap-3 sm:flex">
					<div class="flex items-center rounded-lg border">
						<Button variant="ghost" size="icon" onclick={() => bump(-1)} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus class="size-4" /></Button>
						<span class="w-10 text-center text-sm font-semibold tabular-nums">{quantity}</span>
						<Button variant="ghost" size="icon" onclick={() => bump(1)} disabled={quantity >= product.stock} aria-label="Increase quantity"><Plus class="size-4" /></Button>
					</div>
					<Button size="lg" class="flex-1" onclick={addToCart} disabled={outOfStock || adding}>
						{#if adding}<LoaderCircle class="size-4 animate-spin" />{:else}<ShoppingCart class="size-4" />{/if}
						{outOfStock ? 'Out of stock' : 'Add to cart'}
					</Button>
				</div>
			</Card.Content>
		</Card.Root>

		<p class="leading-relaxed text-muted-foreground">{product.description}</p>

		<Separator />

		<ul class="grid gap-3 text-sm sm:grid-cols-3">
			<li class="flex items-center gap-2"><Truck class="size-4 text-brand" /> Free delivery over {store.currency} {store.freeDeliveryOver.toLocaleString('en-KE')}</li>
			<li class="flex items-center gap-2"><ShieldCheck class="size-4 text-brand" /> Pay on delivery</li>
			<li class="flex items-center gap-2"><RotateCcw class="size-4 text-brand" /> 7-day returns</li>
		</ul>
	</div>
</div>

<!-- Mobile: sticky add-to-cart bar -->
<div class="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 p-3 backdrop-blur sm:hidden">
	<div class="flex items-center gap-2">
		<div class="flex items-center rounded-lg border">
			<Button variant="ghost" size="icon-sm" onclick={() => bump(-1)} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus class="size-4" /></Button>
			<span class="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
			<Button variant="ghost" size="icon-sm" onclick={() => bump(1)} disabled={quantity >= product.stock} aria-label="Increase quantity"><Plus class="size-4" /></Button>
		</div>
		<Button class="flex-1" onclick={addToCart} disabled={outOfStock || adding}>
			{#if adding}<LoaderCircle class="size-4 animate-spin" />{:else}<ShoppingCart class="size-4" />{/if}
			{outOfStock ? 'Out of stock' : `Add · ${formatMoney(product.basePrice * quantity, product.currency)}`}
		</Button>
	</div>
</div>
