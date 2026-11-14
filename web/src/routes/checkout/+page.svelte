<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import {
		ArrowLeft,
		ShieldCheck,
		LogIn,
		UserPlus,
		TriangleAlert,
		MapPin,
		Pencil,
		Plus,
		LoaderCircle,
		Banknote,
		Smartphone
	} from '@lucide/svelte';
	import type { Address, Product } from '$lib/types';
	import { formatMoney } from '$lib/format';
	import { repository } from '$lib/repository';
	import { cart } from '$lib/stores/cart.svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { ui } from '$lib/stores/ui.svelte';
	import { deliveryFor } from '$lib/store';
	import { addressSchema } from '$lib/validation';
	import { EmptyState, AspectImage } from '$lib/components';
	import AddressDialog from '$lib/components/address-dialog.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Separator } from '$lib/components/ui/separator';
	import { Badge } from '$lib/components/ui/badge';

	let { data } = $props();
	const store = $derived(data.store);
	const currency = $derived(store.currency);

	const ADDRESS_KEY = 'qs.address';
	function savedAddress(): Address {
		try {
			const raw = localStorage.getItem(ADDRESS_KEY);
			if (raw) return JSON.parse(raw) as Address;
		} catch {
			/* ignore */
		}
		return { fullName: '', line1: '', line2: '', city: 'Nairobi', region: 'Nairobi', postalCode: '', country: 'KE', phone: '' };
	}

	let address = $state<Address>(savedAddress());
	let addressOpen = $state(false);
	let products = $state<Product[]>([]);
	let submitting = $state(false);
	const addressReady = $derived(addressSchema.safeParse(address).success);

	function saveAddress(a: Address) {
		address = a;
		try {
			localStorage.setItem(ADDRESS_KEY, JSON.stringify(a));
		} catch {
			/* ignore */
		}
	}

	$effect(() => {
		if (!auth.signedIn) return;
		untrack(() => auth.loadProfile()).then((p) => {
			if (!p) return;
			if (!address.fullName) address.fullName = p.fullName;
			if (!address.phone) address.phone = `0${p.phone.slice(3)}`;
		});
	});

	$effect(() => {
		repository
			.listProducts({ limit: 100 })
			.then((r) => {
				products = r.items;
				for (const p of r.items) if (cart.items.some((i) => i.productId === p.id)) cart.refresh(p);
			})
			.catch(() => {});
	});

	const stockIssues = $derived(
		cart.items
			.map((i) => ({ i, p: products.find((p) => p.id === i.productId) }))
			.filter(({ i, p }) => p && i.quantity > p.stock)
			.map(({ i, p }) => `${i.nameSnapshot}: only ${p!.stock} left`)
	);
	const totals = $derived(deliveryFor(cart.subtotal, store));

	async function placeOrder() {
		if (!addressReady) {
			addressOpen = true;
			return;
		}
		if (stockIssues.length) {
			toast.error('Some items are low on stock', { description: stockIssues.join(' · ') });
			return;
		}
		submitting = true;
		try {
			const order = await repository.createOrder({
				items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
				shippingAddress: address,
				// Same key on a retry, so a double click or a network replay
				// returns the first order instead of creating a second one.
				idempotencyKey: cart.newOrderKey()
			});
			await cart.clear();
			toast.success('Order placed!', { description: `Order #${order.id.slice(0, 8).toUpperCase()} is confirmed.` });
			goto(`/order/${order.id}`);
		} catch (e) {
			toast.error('Could not place your order', { description: e instanceof Error ? e.message : 'Something went wrong.' });
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head>
	<title>Checkout - {store.name}</title>
</svelte:head>

<Button variant="ghost" size="sm" href="/cart" class="-ml-2 mb-4"><ArrowLeft class="size-4" /> Back to cart</Button>
<h1 class="font-display mb-6 text-2xl font-bold tracking-tight sm:text-3xl">Checkout</h1>

{#if cart.items.length === 0}
	<EmptyState title="Nothing to check out" description="Your cart is empty. Add a product before checking out.">
		{#snippet action()}<Button href="/">Browse {store.name}</Button>{/snippet}
	</EmptyState>
{:else if !auth.signedIn}
	<EmptyState title="Sign in to place your order" description="Create an account or sign in so we can track your order and text you weekly promos.">
		{#snippet action()}
			<div class="flex flex-wrap justify-center gap-2">
				<Button onclick={() => ui.openAuth('login')}><LogIn class="size-4" /> Sign in</Button>
				<Button variant="outline" onclick={() => ui.openAuth('register')}><UserPlus class="size-4" /> Create account</Button>
			</div>
		{/snippet}
	</EmptyState>
{:else}
	{#if stockIssues.length > 0}
		<div class="mb-6 flex gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
			<TriangleAlert class="size-5 shrink-0" />
			<div>
				<p class="font-semibold">Stock changed</p>
				<ul class="mt-1 list-inside list-disc">{#each stockIssues as issue (issue)}<li>{issue}</li>{/each}</ul>
			</div>
		</div>
	{/if}

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
		<div class="flex flex-col gap-6 lg:col-span-2">
			<Card.Root>
				<Card.Header>
					<Card.Title class="font-display flex items-center gap-2"><MapPin class="size-5 text-brand" /> Deliver to</Card.Title>
					<Card.Description>Signed in as {auth.customer?.email}</Card.Description>
					{#if addressReady}
						<Card.Action>
							<Button variant="outline" size="sm" onclick={() => (addressOpen = true)}><Pencil class="size-4" /> Edit</Button>
						</Card.Action>
					{/if}
				</Card.Header>
				<Card.Content>
					{#if addressReady}
						<div class="text-sm leading-relaxed">
							<p class="font-medium">{address.fullName} · {address.phone}</p>
							<p class="text-muted-foreground">
								{address.line1}{address.line2 ? `, ${address.line2}` : ''}<br />{address.city}, {address.region} County
							</p>
						</div>
					{:else}
						<Button
							variant="outline"
							class="h-20 w-full border-dashed text-muted-foreground hover:border-brand hover:text-brand"
							onclick={() => (addressOpen = true)}
						>
							<Plus class="size-4" /> Add your delivery address
						</Button>
					{/if}
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Header>
					<Card.Title class="font-display">Payment</Card.Title>
					<Card.Description>Pay the rider when your order arrives.</Card.Description>
				</Card.Header>
				<Card.Content class="flex flex-wrap gap-2">
					<Badge variant="secondary" class="gap-1.5 py-1"><Smartphone class="size-3.5" /> M-Pesa on delivery</Badge>
					<Badge variant="secondary" class="gap-1.5 py-1"><Banknote class="size-3.5" /> Cash on delivery</Badge>
				</Card.Content>
			</Card.Root>
		</div>

		<aside class="h-fit lg:sticky lg:top-20">
			<Card.Root>
				<Card.Header><Card.Title class="font-display">Order summary</Card.Title></Card.Header>
				<Card.Content class="space-y-3 text-sm">
					{#each cart.items as i (i.productId)}
						<div class="flex items-center gap-3">
							<div class="relative size-12 shrink-0 overflow-hidden rounded-md border bg-muted">
								<AspectImage src={i.imageSnapshot} alt={i.nameSnapshot} ratio="square" />
								<span class="absolute -right-0 -top-0 flex size-5 items-center justify-center rounded-bl-md bg-foreground text-[10px] font-bold text-background">{i.quantity}</span>
							</div>
							<span class="line-clamp-2 min-w-0 flex-1">{i.nameSnapshot}</span>
							<span class="shrink-0 tabular-nums">{formatMoney(i.priceSnapshot * i.quantity, currency)}</span>
						</div>
					{/each}
					<Separator />
					<div class="flex justify-between"><span class="text-muted-foreground">Subtotal</span><span class="tabular-nums">{formatMoney(cart.subtotal, currency)}</span></div>
					<div class="flex justify-between"><span class="text-muted-foreground">Delivery</span><span class="tabular-nums">{totals.shipping === 0 ? 'Free' : formatMoney(totals.shipping, currency)}</span></div>
					<div class="flex justify-between text-xs text-muted-foreground"><span>Includes VAT (16%)</span><span class="tabular-nums">{formatMoney(totals.tax, currency)}</span></div>
					<Separator />
					<div class="flex justify-between text-base"><span class="font-semibold">Total</span><span class="font-bold tabular-nums">{formatMoney(totals.total, currency)}</span></div>
				</Card.Content>
				<Card.Footer class="flex-col gap-2">
					<Button class="w-full" size="lg" onclick={placeOrder} disabled={submitting}>
						{#if submitting}<LoaderCircle class="size-4 animate-spin" />{:else}<ShieldCheck class="size-4" />{/if}
						{addressReady ? 'Place order' : 'Add address to continue'}
					</Button>
					<p class="text-center text-xs text-muted-foreground">The server re-prices every item before confirming.</p>
				</Card.Footer>
			</Card.Root>
		</aside>
	</div>

	<AddressDialog bind:open={addressOpen} value={address} onsave={saveAddress} />
{/if}
