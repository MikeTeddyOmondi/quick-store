<script lang="ts">
	import { CheckCircle2, ArrowRight, Package } from '@lucide/svelte';
	import type { OrderStatus } from '$lib/types';
	import { formatDate, formatMoney } from '$lib/format';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/components/ui/card';
	import { Separator } from '$lib/components/ui/separator';

	let { data } = $props();
	const order = $derived(data.order);

	const statusLabel: Record<OrderStatus, string> = {
		pending: 'Pending',
		paid: 'Paid',
		fulfilled: 'Fulfilled',
		cancelled: 'Cancelled'
	};

	const statusVariant = { pending: 'outline', paid: 'default', fulfilled: 'secondary', cancelled: 'destructive' } as const;
</script>

<svelte:head>
	<title>Order {order.id.slice(0, 8).toUpperCase()} - Quick Store</title>
</svelte:head>

<div class="mx-auto max-w-3xl">
	<div class="mb-8 flex flex-col items-center gap-3 text-center">
		<span class="rounded-full bg-brand/10 p-4 text-brand">
			<CheckCircle2 class="size-10" />
		</span>
		<h1 class="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Thank you, {order.customer.fullName.split(' ')[0]}.</h1>
		<p class="max-w-md text-muted-foreground">
			Your order has been received. Order
			<span class="font-semibold text-foreground">#{order.id.slice(0, 8).toUpperCase()}</span> was placed
			on {formatDate(order.createdAt)}.
		</p>
		<div class="flex items-center gap-2">
			<Badge variant={statusVariant[order.status]}>{statusLabel[order.status]}</Badge>
			<Badge variant="outline">{order.items.reduce((n, i) => n + i.quantity, 0)} items</Badge>
		</div>
	</div>

	<Card class="mb-6">
		<CardHeader><CardTitle class="font-display">Order summary</CardTitle></CardHeader>
		<CardContent>
			<ul class="divide-y">
				{#each order.items as item}
					<li class="flex items-center gap-4 py-3">
						<span class="block size-14 shrink-0 overflow-hidden rounded-md bg-muted">
							{#if item.imageSnapshot}
								<img src={item.imageSnapshot} alt={item.nameSnapshot} loading="lazy" class="h-full w-full object-cover object-center" />
							{/if}
						</span>
						<span class="min-w-0 flex-1">
							<span class="font-display block truncate font-semibold text-foreground">{item.nameSnapshot}</span>
							<span class="block text-sm text-muted-foreground">
								{item.variantId ? `Variant selected · ` : ''}{item.quantity} × {formatMoney(item.priceSnapshot, order.currency)}
							</span>
						</span>
						<span class="font-semibold tabular-nums">{formatMoney(item.priceSnapshot * item.quantity, order.currency)}</span>
					</li>
				{/each}
			</ul>
			<Separator class="my-3" />
			<div class="space-y-1.5 text-sm">
				<div class="flex justify-between"><span class="text-muted-foreground">Subtotal</span><span class="tabular-nums">{formatMoney(order.subtotal, order.currency)}</span></div>
				<div class="flex justify-between"><span class="text-muted-foreground">Delivery</span><span class="tabular-nums">{order.shipping === 0 ? 'Free' : formatMoney(order.shipping, order.currency)}</span></div>
				<div class="flex justify-between"><span class="text-muted-foreground">Includes VAT</span><span class="tabular-nums">{formatMoney(order.tax, order.currency)}</span></div>
				<div class="flex justify-between text-base"><span class="font-semibold">Total</span><span class="font-bold tabular-nums">{formatMoney(order.total, order.currency)}</span></div>
			</div>
			<p class="mt-4 text-xs text-muted-foreground">
				Prices were snapshotted at checkout in {order.currency}.
			</p>
		</CardContent>
	</Card>

	<div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
		<Card>
			<CardHeader class="flex items-center gap-2"><Package class="size-4 text-brand" /><CardTitle class="font-display">Dispatch to</CardTitle></CardHeader>
			<CardContent class="text-sm text-muted-foreground">
				<p class="font-semibold text-foreground">{order.shippingAddress.fullName}</p>
				<p>{order.shippingAddress.line1}</p>
				{#if order.shippingAddress.line2}<p>{order.shippingAddress.line2}</p>{/if}
				<p>{order.shippingAddress.city}, {order.shippingAddress.region} {order.shippingAddress.postalCode}</p>
				<p>{order.shippingAddress.country}</p>
				<p>{order.shippingAddress.phone}</p>
			</CardContent>
		</Card>
		<Card>
			<CardHeader class="flex items-center gap-2"><CheckCircle2 class="size-4 text-brand" /><CardTitle class="font-display">Customer</CardTitle></CardHeader>
			<CardContent class="text-sm text-muted-foreground">
				<p class="font-semibold text-foreground">{order.customer.fullName}</p>
				<p>{order.customer.email}</p>
				<p>{order.customer.phone}</p>
				<p class="pt-2">Payment: on delivery (cash or M-Pesa)</p>
			</CardContent>
		</Card>
	</div>

	<div class="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
		<Button class="w-full sm:w-auto" href="/">Continue shopping</Button>
		<Button variant="outline" class="w-full sm:w-auto" href="/account">
			My orders
			<ArrowRight class="size-4" />
		</Button>
	</div>
</div>