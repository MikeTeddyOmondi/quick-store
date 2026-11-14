<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { Minus, Plus, Trash2, ArrowRight, ArrowLeft, ShoppingBag, Truck } from '@lucide/svelte';
	import type { CartItem, Product } from '$lib/types';
	import { formatMoney } from '$lib/format';
	import { repository } from '$lib/repository';
	import { cart } from '$lib/stores/cart.svelte';
	import { deliveryFor } from '$lib/store';
	import { AspectImage, EmptyState } from '$lib/components';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { Separator } from '$lib/components/ui/separator';
	import { Progress } from '$lib/components/ui/progress';

	let { data } = $props();
	const store = $derived(data.store);
	const currency = $derived(store.currency);

	let products = $state<Product[]>([]);

	$effect(() => {
		repository
			.listProducts({ limit: 100 })
			.then((res) => {
				products = res.items;
				// Bring snapshots in line with live prices (promos change weekly).
				for (const p of res.items) if (cart.items.some((i) => i.productId === p.id)) cart.refresh(p);
			})
			.catch(() => {});
	});

	const rows = $derived(
		cart.items.map((item) => ({ item, product: products.find((p) => p.id === item.productId) ?? null }))
	);
	const totals = $derived(deliveryFor(cart.subtotal, store));
	const toFree = $derived(Math.max(0, store.freeDeliveryOver - cart.subtotal));

	function setQty(item: CartItem, product: Product | null, qty: number) {
		cart.setQuantity(item.productId, item.variantId, Math.max(1, Math.min(qty, product?.stock ?? qty)));
	}

	function remove(item: CartItem) {
		cart.remove(item.productId, item.variantId);
		toast('Removed from cart', { description: item.nameSnapshot });
	}
</script>

<svelte:head>
	<title>Your cart - {store.name}</title>
</svelte:head>

<div class="mb-4 flex items-center justify-between gap-2">
	<Button variant="ghost" size="sm" href="/" class="-ml-2"><ArrowLeft class="size-4" /> Continue shopping</Button>
	{#if cart.items.length}
		<AlertDialog.Root>
			<AlertDialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} variant="ghost" size="sm" class="text-muted-foreground"><Trash2 class="size-4" /> Clear cart</Button>
				{/snippet}
			</AlertDialog.Trigger>
			<AlertDialog.Content>
				<AlertDialog.Header>
					<AlertDialog.Title>Clear your cart?</AlertDialog.Title>
					<AlertDialog.Description>All {cart.count} item(s) will be removed.</AlertDialog.Description>
				</AlertDialog.Header>
				<AlertDialog.Footer>
					<AlertDialog.Cancel>Keep items</AlertDialog.Cancel>
					<AlertDialog.Action onclick={() => { cart.clear(); toast('Cart cleared'); }}>Clear cart</AlertDialog.Action>
				</AlertDialog.Footer>
			</AlertDialog.Content>
		</AlertDialog.Root>
	{/if}
</div>

<h1 class="font-display mb-6 flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
	<ShoppingBag class="size-7 text-brand" /> Your cart
</h1>

{#if cart.items.length === 0}
	<EmptyState title="Your cart is empty" description="Browse the store and add something you like.">
		{#snippet action()}
			<Button href="/"><ShoppingBag class="size-4" /> Start shopping</Button>
		{/snippet}
	</EmptyState>
{:else}
	<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
		<Card.Root class="gap-0 py-0 lg:col-span-2">
			{#each rows as { item, product }, i (item.productId)}
				{#if i > 0}<Separator />{/if}
				<div class="flex gap-3 p-3 sm:gap-4 sm:p-4">
					<a href={`/p/${product?.slug ?? item.productId}`} class="block size-20 shrink-0 overflow-hidden rounded-lg border bg-muted sm:size-24">
						<AspectImage src={item.imageSnapshot} alt={item.nameSnapshot} ratio="square" />
					</a>
					<div class="flex min-w-0 flex-1 flex-col gap-2">
						<div class="flex items-start justify-between gap-2">
							<div class="min-w-0">
								<a href={`/p/${product?.slug ?? item.productId}`} class="line-clamp-2 text-sm font-semibold hover:text-brand sm:text-base">{item.nameSnapshot}</a>
								<p class="text-sm text-muted-foreground tabular-nums">{formatMoney(item.priceSnapshot, currency)} each</p>
							</div>
							<Button variant="ghost" size="icon-sm" onclick={() => remove(item)} aria-label={`Remove ${item.nameSnapshot}`}>
								<Trash2 class="size-4" />
							</Button>
						</div>
						<div class="mt-auto flex items-center justify-between gap-3">
							<div class="flex items-center rounded-lg border">
								<Button variant="ghost" size="icon-sm" onclick={() => setQty(item, product, item.quantity - 1)} disabled={item.quantity <= 1} aria-label="Decrease quantity"><Minus class="size-3.5" /></Button>
								<span class="w-9 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
								<Button variant="ghost" size="icon-sm" onclick={() => setQty(item, product, item.quantity + 1)} disabled={product ? item.quantity >= product.stock : false} aria-label="Increase quantity"><Plus class="size-3.5" /></Button>
							</div>
							<span class="font-bold tabular-nums">{formatMoney(item.priceSnapshot * item.quantity, currency)}</span>
						</div>
					</div>
				</div>
			{/each}
		</Card.Root>

		<aside class="h-fit lg:sticky lg:top-20">
			<Card.Root>
				<Card.Header>
					<Card.Title class="font-display">Order summary</Card.Title>
				</Card.Header>
				<Card.Content class="space-y-3 text-sm">
					{#if toFree > 0}
						<div class="space-y-2 rounded-lg bg-muted p-3">
							<p class="flex items-center gap-2"><Truck class="size-4 text-brand" /> Add {formatMoney(toFree, currency)} for free delivery</p>
							<Progress value={(cart.subtotal / store.freeDeliveryOver) * 100} />
						</div>
					{:else}
						<p class="flex items-center gap-2 rounded-lg bg-brand/10 p-3 font-medium text-brand"><Truck class="size-4" /> You get free delivery</p>
					{/if}
					<div class="flex justify-between"><span class="text-muted-foreground">Subtotal ({cart.count} item{cart.count === 1 ? '' : 's'})</span><span class="tabular-nums">{formatMoney(cart.subtotal, currency)}</span></div>
					<div class="flex justify-between"><span class="text-muted-foreground">Delivery</span><span class="tabular-nums">{totals.shipping === 0 ? 'Free' : formatMoney(totals.shipping, currency)}</span></div>
					<div class="flex justify-between text-xs text-muted-foreground"><span>Includes VAT (16%)</span><span class="tabular-nums">{formatMoney(totals.tax, currency)}</span></div>
					<Separator />
					<div class="flex justify-between text-base"><span class="font-semibold">Total</span><span class="font-bold tabular-nums">{formatMoney(totals.total, currency)}</span></div>
				</Card.Content>
				<Card.Footer class="hidden sm:flex">
					<Button class="w-full" size="lg" href="/checkout">Checkout <ArrowRight class="size-4" /></Button>
				</Card.Footer>
			</Card.Root>
		</aside>
	</div>

	<div class="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 p-3 backdrop-blur sm:hidden">
		<Button class="w-full" size="lg" href="/checkout">
			Checkout · {formatMoney(totals.total, currency)} <ArrowRight class="size-4" />
		</Button>
	</div>
{/if}
