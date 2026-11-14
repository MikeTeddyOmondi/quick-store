<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { goto } from '$app/navigation';
	import { untrack } from 'svelte';
	import {
		LogOut,
		Plus,
		RefreshCw,
		Send,
		Trash2,
		Pencil,
		Ellipsis,
		Package,
		ShoppingBag,
		Users,
		MessageSquare,
		Tag,
		Search,
		ShieldOff,
		Shield,
		Repeat,
		LogIn,
		Wallet
	} from '@lucide/svelte';
	import type { Customer, Order, OrderStatus, Product, PromoResult, PromoRun } from '$lib/types';
	import { repository } from '$lib/repository';
	import { auth } from '$lib/stores/auth.svelte';
	import { ui } from '$lib/stores/ui.svelte';
	import { EmptyState } from '$lib/components';
	import { formatDateTime, formatMoney } from '$lib/format';
	import { ORDER_STATUSES, initials } from '$lib/kenya';
	import IconInput from '$lib/components/icon-input.svelte';
	import ProductDialog from '$lib/components/product-dialog.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Card from '$lib/components/ui/card';
	import * as Tabs from '$lib/components/ui/tabs';
	import * as Table from '$lib/components/ui/table';
	import * as Select from '$lib/components/ui/select';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as Avatar from '$lib/components/ui/avatar';
	import * as Tooltip from '$lib/components/ui/tooltip';

	let { data } = $props();
	const categories = $derived(data.categories);

	type Tab = 'products' | 'orders' | 'customers' | 'promo';
	let tab = $state<Tab>('products');
	let products = $state<Product[] | null>(null);
	let orders = $state<Order[] | null>(null);
	let customers = $state<Customer[] | null>(null);
	let runs = $state<PromoRun[]>([]);
	let preview = $state<{ message: string; products: number; recipients: number; invalidNumbers: number } | null>(null);
	let lastResult = $state<PromoResult | null>(null);
	let filter = $state('');
	let busy = $state(false);

	// Modals
	let productOpen = $state(false);
	let editing = $state<Product | null>(null);
	let deleting = $state<Product | null>(null);
	let sendConfirm = $state<null | 'send' | 'force'>(null);

	const shown = $derived(
		(products ?? []).filter((p) => !filter.trim() || `${p.name} ${p.brand} ${p.sku}`.toLowerCase().includes(filter.toLowerCase()))
	);
	const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? id;
	const revenue = $derived((orders ?? []).filter((o) => o.status !== 'cancelled').reduce((n, o) => n + o.total, 0));
	const statusVariant = { pending: 'outline', paid: 'default', fulfilled: 'secondary', cancelled: 'destructive' } as const;
	const runVariant = { sent: 'default', skipped: 'outline', failed: 'destructive' } as const;

	async function guard<T>(fn: () => Promise<T>): Promise<T | undefined> {
		try {
			return await fn();
		} catch (e) {
			const msg = e instanceof Error ? e.message : 'Request failed';
			// 401/403: session ended or admin access was revoked; re-check the account.
			if (/sign in required|admins only/i.test(msg)) auth.loadProfile();
			else toast.error(msg);
		}
	}

	async function loadAll() {
		busy = true;
		const [p, o, c, pv, r] = await Promise.all([
			guard(repository.adminProducts),
			guard(repository.adminOrders),
			guard(repository.adminCustomers),
			guard(repository.adminPromoPreview),
			guard(repository.adminPromoRuns)
		]);
		products = p ?? products ?? [];
		orders = o ?? orders ?? [];
		customers = c ?? customers ?? [];
		preview = pv ?? preview;
		runs = r ?? runs;
		busy = false;
	}

	// Confirm the admin flag with the API before showing anything.
	// Only `signedIn` is a dependency: loadProfile writes the session and loadAll
	// writes page state, so both run untracked or the effect would re-trigger
	// itself and re-fetch the dashboard in a loop.
	let checked = $state(false);
	$effect(() => {
		const signedIn = auth.signedIn;
		untrack(() => {
			if (!signedIn) {
				checked = false;
				return;
			}
			auth.loadProfile().then(() => {
				checked = true;
				if (auth.isAdmin) loadAll();
			});
		});
	});

	// ── Products ─────────────────────────────────────────────────────────
	function openProduct(p: Product | null) {
		editing = p;
		productOpen = true;
	}

	function onSaved(p: Product, created: boolean) {
		products = created ? [p, ...(products ?? [])] : (products ?? []).map((x) => (x.id === p.id ? p : x));
		refreshPromo();
	}

	async function togglePromo(p: Product, on: boolean) {
		const promoPrice = p.promoPrice ?? Math.round((p.listPrice * 0.9) / 10) * 10 - 1;
		const u = await guard(() => repository.adminUpdateProduct(p.id, { isPromo: on, promoPrice }));
		if (u) {
			products = (products ?? []).map((x) => (x.id === p.id ? u : x));
			toast.success(on ? `${p.name} is on promo at ${formatMoney(u.basePrice)}` : `${p.name} removed from promo`);
			refreshPromo();
		}
	}

	async function confirmDelete() {
		const p = deleting;
		deleting = null;
		if (p && (await guard(() => repository.adminDeleteProduct(p.id)))) {
			products = (products ?? []).filter((x) => x.id !== p.id);
			toast.success(`${p.name} deleted`);
		}
	}

	// ── Customers: store admin access ────────────────────────────────────
	async function setAdmin(c: Customer, on: boolean) {
		// Flip the switch at once; roll back if the API refuses.
		const patch = (v: boolean) => (customers = (customers ?? []).map((x) => (x.id === c.id ? { ...x, isAdmin: v } : x)));
		patch(on);
		const u = await guard(() => repository.adminSetCustomerAdmin(c.id, on));
		if (u) toast.success(on ? `${c.fullName} is now a store admin` : `${c.fullName} no longer has admin access`);
		else patch(!on);
	}

	// ── Orders ───────────────────────────────────────────────────────────
	async function setStatus(o: Order, status: string) {
		if (status === o.status) return;
		const u = await guard(() => repository.adminSetOrderStatus(o.id, status));
		if (u) {
			orders = (orders ?? []).map((x) => (x.id === o.id ? { ...x, status: u.status } : x));
			toast.success(`Order #${o.id.slice(0, 8).toUpperCase()} marked ${status}`);
		}
	}

	// ── Promo SMS ────────────────────────────────────────────────────────
	async function refreshPromo() {
		preview = (await guard(repository.adminPromoPreview)) ?? preview;
		runs = (await guard(repository.adminPromoRuns)) ?? runs;
	}

	async function sendPromo(force: boolean) {
		sendConfirm = null;
		busy = true;
		lastResult = (await guard(() => repository.adminSendPromo({ force }))) ?? null;
		busy = false;
		if (lastResult) {
			const s = lastResult.status;
			(s === 'failed' ? toast.error : s === 'sent' ? toast.success : toast.info)(`Promo ${s}`, {
				description: lastResult.note || `${lastResult.recipients} recipient(s)`
			});
		}
		await refreshPromo();
	}
</script>

<svelte:head><title>Admin - Quick Store</title></svelte:head>

{#if !auth.signedIn}
	<EmptyState title="Sign in to manage the store" description="The dashboard is for accounts with store admin access.">
		{#snippet action()}<Button onclick={() => ui.openAuth('login')}><LogIn class="size-4" /> Sign in</Button>{/snippet}
	</EmptyState>
{:else if !checked}
	<div class="space-y-4"><Skeleton class="h-12 w-64" /><Skeleton class="h-24 w-full" /><Skeleton class="h-64 w-full" /></div>
{:else if !auth.isAdmin}
	<section class="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
		<span class="flex size-14 items-center justify-center rounded-2xl bg-muted"><ShieldOff class="size-6 text-muted-foreground" /></span>
		<h1 class="font-display text-3xl">Admins only</h1>
		<p class="text-muted-foreground">
			Signed in as {auth.customer?.email}. This account doesn't have store admin access. Ask an existing admin to turn it on
			in the Customers tab.
		</p>
		<Button href="/">Back to the store</Button>
	</section>
{/if}

{#if auth.signedIn && checked && auth.isAdmin}
	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<Avatar.Root class="size-11">
				<Avatar.Fallback class="bg-brand font-semibold text-brand-foreground">{initials(auth.customer?.name)}</Avatar.Fallback>
			</Avatar.Root>
			<div>
				<h1 class="font-display text-2xl font-bold tracking-tight sm:text-3xl">Store admin</h1>
				<p class="text-sm text-muted-foreground">{auth.customer?.email}</p>
			</div>
		</div>
		<div class="flex gap-2">
			<Button variant="outline" size="sm" onclick={loadAll} disabled={busy}>
				<RefreshCw class={busy ? 'size-4 animate-spin' : 'size-4'} /> Refresh
			</Button>
			<Button variant="ghost" size="sm" onclick={() => { auth.logout(); goto('/'); }}><LogOut class="size-4" /> Sign out</Button>
		</div>
	</div>

	<div class="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
		{#each [
			{ icon: Package, label: 'Products', value: products?.length, sub: `${(products ?? []).filter((p) => p.isPromo).length} on promo` },
			{ icon: ShoppingBag, label: 'Orders', value: orders?.length, sub: `${(orders ?? []).filter((o) => o.status === 'pending').length} pending` },
			{ icon: Wallet, label: 'Revenue', value: orders ? formatMoney(revenue) : undefined, sub: 'excl. cancelled' },
			{ icon: Users, label: 'Customers', value: customers?.length, sub: `${(customers ?? []).filter((c) => c.smsOptIn).length} SMS opt-in` }
		] as stat (stat.label)}
			<Card.Root class="gap-2 py-4">
				<Card.Header class="px-4">
					<Card.Description class="flex items-center gap-2"><stat.icon class="size-4" /> {stat.label}</Card.Description>
				</Card.Header>
				<Card.Content class="px-4">
					{#if stat.value === undefined}<Skeleton class="h-7 w-16" />{:else}<p class="font-display text-xl font-bold tabular-nums sm:text-2xl">{stat.value}</p>{/if}
					<p class="text-xs text-muted-foreground">{stat.sub}</p>
				</Card.Content>
			</Card.Root>
		{/each}
	</div>

	<Tabs.Root bind:value={tab}>
		<div class="-mx-4 overflow-x-auto px-4 pb-1">
			<Tabs.List class="w-max">
				<Tabs.Trigger value="products"><Package class="size-4" /> Products</Tabs.Trigger>
				<Tabs.Trigger value="orders"><ShoppingBag class="size-4" /> Orders</Tabs.Trigger>
				<Tabs.Trigger value="customers"><Users class="size-4" /> Customers</Tabs.Trigger>
				<Tabs.Trigger value="promo"><MessageSquare class="size-4" /> Promo SMS</Tabs.Trigger>
			</Tabs.List>
		</div>

		<!-- ── Products ─────────────────────────────────────────────── -->
		<Tabs.Content value="products" class="mt-4">
			<div class="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
				<div class="flex-1"><IconInput icon={Search} type="search" placeholder="Filter by name, brand or SKU" bind:value={filter} /></div>
				<Button onclick={() => openProduct(null)}><Plus class="size-4" /> New product</Button>
			</div>

			{#if products === null}
				<Skeleton class="h-64 w-full" />
			{:else}
				<!-- Desktop table -->
				<Card.Root class="hidden py-0 md:block">
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head class="pl-4">Product</Table.Head>
								<Table.Head>Category</Table.Head>
								<Table.Head class="text-right">Price</Table.Head>
								<Table.Head class="text-right">Stock</Table.Head>
								<Table.Head>Promo</Table.Head>
								<Table.Head class="w-12 pr-4"></Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each shown as p (p.id)}
								<Table.Row>
									<Table.Cell class="pl-4">
										<div class="flex items-center gap-3">
											<img src={p.images[0]?.url} alt="" class="size-10 rounded-md border bg-white object-contain p-0.5" loading="lazy" />
											<div class="min-w-0">
												<p class="max-w-64 truncate font-medium">{p.name}</p>
												<p class="text-xs text-muted-foreground">{p.brand} · {p.sku}</p>
											</div>
										</div>
									</Table.Cell>
									<Table.Cell class="text-muted-foreground">{catName(p.categoryId)}</Table.Cell>
									<Table.Cell class="text-right tabular-nums">
										<span class="font-medium">{formatMoney(p.basePrice)}</span>
										{#if p.isPromo}<span class="block text-xs text-muted-foreground line-through">{formatMoney(p.listPrice)}</span>{/if}
									</Table.Cell>
									<Table.Cell class="text-right tabular-nums">
										<Badge variant={p.stock < 10 ? 'outline' : 'secondary'}>{p.stock}</Badge>
									</Table.Cell>
									<Table.Cell>
										<Tooltip.Root>
											<Tooltip.Trigger>
												{#snippet child({ props })}
													<span {...props}><Switch checked={p.isPromo} onCheckedChange={(v) => togglePromo(p, v)} aria-label={`Promo ${p.name}`} /></span>
												{/snippet}
											</Tooltip.Trigger>
											<Tooltip.Content>{p.isPromo ? "Remove from this week's SMS" : "Add to this week's SMS"}</Tooltip.Content>
										</Tooltip.Root>
									</Table.Cell>
									<Table.Cell class="pr-4">{@render rowMenu(p)}</Table.Cell>
								</Table.Row>
							{:else}
								<Table.Row><Table.Cell colspan={6} class="py-10 text-center text-muted-foreground">No products match.</Table.Cell></Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</Card.Root>

				<!-- Mobile cards -->
				<div class="flex flex-col gap-2 md:hidden">
					{#each shown as p (p.id)}
						<Card.Root class="py-3">
							<Card.Content class="flex items-center gap-3 px-3">
								<img src={p.images[0]?.url} alt="" class="size-14 rounded-md border bg-white object-contain p-1" loading="lazy" />
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-medium">{p.name}</p>
									<p class="text-xs text-muted-foreground">{formatMoney(p.basePrice)} · {p.stock} in stock</p>
									<div class="mt-1.5 flex items-center gap-2">
										<Switch checked={p.isPromo} onCheckedChange={(v) => togglePromo(p, v)} aria-label={`Promo ${p.name}`} />
										<span class="text-xs text-muted-foreground">{p.isPromo ? 'On promo' : 'Promo off'}</span>
									</div>
								</div>
								{@render rowMenu(p)}
							</Card.Content>
						</Card.Root>
					{/each}
				</div>
			{/if}
		</Tabs.Content>

		<!-- ── Orders ───────────────────────────────────────────────── -->
		<Tabs.Content value="orders" class="mt-4">
			{#if orders === null}
				<Skeleton class="h-48 w-full" />
			{:else if orders.length === 0}
				<Card.Root><Card.Content class="py-10 text-center text-muted-foreground">No orders yet.</Card.Content></Card.Root>
			{:else}
				<Card.Root class="hidden py-0 md:block">
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head class="pl-4">Order</Table.Head>
								<Table.Head>Customer</Table.Head>
								<Table.Head>Items</Table.Head>
								<Table.Head class="text-right">Total</Table.Head>
								<Table.Head class="pr-4">Status</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each orders as o (o.id)}
								<Table.Row>
									<Table.Cell class="pl-4">
										<p class="font-mono text-sm font-semibold">#{o.id.slice(0, 8).toUpperCase()}</p>
										<p class="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</p>
									</Table.Cell>
									<Table.Cell>
										<p class="font-medium">{o.customer.fullName || 'Deleted customer'}</p>
										<p class="text-xs text-muted-foreground">{o.customer.phone ? `+${o.customer.phone} · ` : ''}{o.shippingAddress.city}</p>
									</Table.Cell>
									<Table.Cell class="max-w-64 truncate text-muted-foreground">{o.items.map((i) => `${i.quantity}× ${i.nameSnapshot}`).join(', ')}</Table.Cell>
									<Table.Cell class="text-right font-medium tabular-nums">{formatMoney(o.total, o.currency)}</Table.Cell>
									<Table.Cell class="pr-4">{@render statusSelect(o)}</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</Card.Root>
				<div class="flex flex-col gap-2 md:hidden">
					{#each orders as o (o.id)}
						<Card.Root class="gap-3 py-3">
							<Card.Content class="space-y-2 px-3">
								<div class="flex items-center justify-between gap-2">
									<span class="font-mono text-sm font-semibold">#{o.id.slice(0, 8).toUpperCase()}</span>
									<span class="font-bold tabular-nums">{formatMoney(o.total, o.currency)}</span>
								</div>
								<p class="text-sm">{o.customer.fullName || 'Deleted customer'}{#if o.customer.phone}<span class="text-muted-foreground"> · +{o.customer.phone}</span>{/if}</p>
								<p class="line-clamp-2 text-xs text-muted-foreground">{o.items.map((i) => `${i.quantity}× ${i.nameSnapshot}`).join(', ')}</p>
								<div class="flex items-center justify-between gap-2">
									<span class="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</span>
									{@render statusSelect(o)}
								</div>
							</Card.Content>
						</Card.Root>
					{/each}
				</div>
			{/if}
		</Tabs.Content>

		<!-- ── Customers ────────────────────────────────────────────── -->
		<Tabs.Content value="customers" class="mt-4">
			{#if customers === null}
				<Skeleton class="h-48 w-full" />
			{:else}
				<Card.Root class="py-0">
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head class="pl-4">Customer</Table.Head>
								<Table.Head class="hidden sm:table-cell">Phone</Table.Head>
								<Table.Head>SMS</Table.Head>
								<Table.Head>Admin</Table.Head>
								<Table.Head class="hidden pr-4 md:table-cell">Joined</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each customers as c (c.id)}
								<Table.Row>
									<Table.Cell class="pl-4">
										<div class="flex items-center gap-3">
											<Avatar.Root class="size-8"><Avatar.Fallback class="text-xs">{initials(c.fullName)}</Avatar.Fallback></Avatar.Root>
											<div class="min-w-0">
												<p class="truncate font-medium">{c.fullName}</p>
												<p class="truncate text-xs text-muted-foreground">{c.email}</p>
											</div>
										</div>
									</Table.Cell>
									<Table.Cell class="hidden font-mono text-sm sm:table-cell">+{c.phone}</Table.Cell>
									<Table.Cell>{#if c.smsOptIn}<Badge>Opted in</Badge>{:else}<Badge variant="outline">Off</Badge>{/if}</Table.Cell>
									<Table.Cell>
										<div class="flex items-center gap-2">
											<Switch
												checked={Boolean(c.isAdmin)}
												disabled={c.id === auth.profile?.id}
												onCheckedChange={(v) => setAdmin(c, v)}
												aria-label={`Store admin access for ${c.fullName}`}
											/>
											{#if c.isAdmin}<Shield class="size-3.5 text-brand-accent" />{/if}
										</div>
									</Table.Cell>
									<Table.Cell class="hidden pr-4 text-muted-foreground md:table-cell">{c.createdAt ? formatDateTime(c.createdAt) : ''}</Table.Cell>
								</Table.Row>
							{:else}
								<Table.Row><Table.Cell colspan={5} class="py-10 text-center text-muted-foreground">No customers yet.</Table.Cell></Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</Card.Root>
			{/if}
		</Tabs.Content>

		<!-- ── Promo SMS ────────────────────────────────────────────── -->
		<Tabs.Content value="promo" class="mt-4">
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<Card.Root>
					<Card.Header>
						<Card.Title class="font-display flex items-center gap-2"><MessageSquare class="size-5 text-brand" /> This week's SMS</Card.Title>
						<Card.Description>
							Built from products on promo. Locci Scheduler calls <code class="font-mono text-xs">POST /webhooks/promo-sms</code> every
							Monday 09:00 (Africa/Nairobi).
						</Card.Description>
					</Card.Header>
					<Card.Content class="space-y-4">
						<div class="mx-auto max-w-sm rounded-2xl border bg-muted p-3">
							<div class="rounded-2xl rounded-bl-sm bg-background p-3 shadow-sm">
								<pre class="whitespace-pre-wrap font-sans text-sm leading-relaxed">{preview?.message ?? '...'}</pre>
							</div>
						</div>
						{#if preview}
							<div class="flex flex-wrap gap-2 text-xs">
								<Badge variant="secondary"><Tag class="size-3" /> {preview.products} promo product(s)</Badge>
								<Badge variant="secondary"><Users class="size-3" /> {preview.recipients} recipient(s)</Badge>
								<Badge variant="outline">{preview.message.length} chars · {Math.ceil(preview.message.length / 153)} SMS</Badge>
								{#if preview.invalidNumbers}<Badge variant="destructive">{preview.invalidNumbers} invalid number(s)</Badge>{/if}
							</div>
						{/if}
					</Card.Content>
					<Card.Footer class="flex-wrap gap-2">
						<Button onclick={() => (sendConfirm = 'send')} disabled={busy}><Send class="size-4" /> Send now</Button>
						<Button variant="outline" onclick={() => (sendConfirm = 'force')} disabled={busy}><Repeat class="size-4" /> Force resend</Button>
					</Card.Footer>
				</Card.Root>

				<Card.Root>
					<Card.Header>
						<Card.Title class="font-display">Run history</Card.Title>
						<Card.Description>Every webhook call and admin send, stored in Postgres.</Card.Description>
					</Card.Header>
					<Card.Content>
						{#if lastResult}
							<div class="mb-4 rounded-lg border p-3 text-sm">
								<div class="flex items-center gap-2">
									<Badge variant={runVariant[lastResult.status]} class="capitalize">{lastResult.status}</Badge>
									<span class="text-muted-foreground">{lastResult.week} · {lastResult.recipients} recipient(s)</span>
								</div>
								{#if lastResult.note}<p class="mt-1 text-muted-foreground">{lastResult.note}</p>{/if}
								{#if lastResult.provider}
									<pre class="mt-2 max-h-40 overflow-auto rounded-md bg-muted p-2 text-xs">{JSON.stringify(lastResult.provider, null, 2)}</pre>
								{/if}
							</div>
						{/if}
						<Table.Root>
							<Table.Body>
								{#each runs as r (r.id)}
									<Table.Row>
										<Table.Cell class="pl-0"><Badge variant={runVariant[r.status]} class="capitalize">{r.status}</Badge></Table.Cell>
										<Table.Cell class="capitalize">{r.trigger}<span class="block text-xs text-muted-foreground">{r.week}</span></Table.Cell>
										<Table.Cell class="text-right tabular-nums">{r.recipients} sent</Table.Cell>
										<Table.Cell class="hidden pr-0 text-right text-xs text-muted-foreground sm:table-cell">{formatDateTime(r.createdAt)}</Table.Cell>
									</Table.Row>
								{:else}
									<Table.Row><Table.Cell class="py-8 text-center text-muted-foreground">No runs yet.</Table.Cell></Table.Row>
								{/each}
							</Table.Body>
						</Table.Root>
					</Card.Content>
				</Card.Root>
			</div>
		</Tabs.Content>
	</Tabs.Root>

	<ProductDialog bind:open={productOpen} product={editing} {categories} onsaved={onSaved} />

	<AlertDialog.Root open={deleting !== null} onOpenChange={(o) => !o && (deleting = null)}>
		<AlertDialog.Content>
			<AlertDialog.Header>
				<AlertDialog.Title>Delete {deleting?.name}?</AlertDialog.Title>
				<AlertDialog.Description>The product disappears from the store right away. Past orders keep their line items.</AlertDialog.Description>
			</AlertDialog.Header>
			<AlertDialog.Footer>
				<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
				<AlertDialog.Action class="bg-destructive text-white hover:bg-destructive/90" onclick={confirmDelete}><Trash2 class="size-4" /> Delete</AlertDialog.Action>
			</AlertDialog.Footer>
		</AlertDialog.Content>
	</AlertDialog.Root>

	<AlertDialog.Root open={sendConfirm !== null} onOpenChange={(o) => !o && (sendConfirm = null)}>
		<AlertDialog.Content>
			<AlertDialog.Header>
				<AlertDialog.Title>{sendConfirm === 'force' ? "Resend this week's promo?" : 'Send the promo SMS now?'}</AlertDialog.Title>
				<AlertDialog.Description>
					This texts {preview?.recipients ?? 0} customer(s) through Ujumbe right away.
					{sendConfirm === 'force' ? 'It goes out even if this week was already sent.' : ''}
				</AlertDialog.Description>
			</AlertDialog.Header>
			<AlertDialog.Footer>
				<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
				<AlertDialog.Action onclick={() => sendPromo(sendConfirm === 'force')}><Send class="size-4" /> Send</AlertDialog.Action>
			</AlertDialog.Footer>
		</AlertDialog.Content>
	</AlertDialog.Root>
{/if}

{#snippet rowMenu(p: Product)}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`}><Ellipsis class="size-4" /></Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-48 outline-none">
			<DropdownMenu.Label class="truncate">{p.name}</DropdownMenu.Label>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={() => openProduct(p)}><Pencil class="size-4" /> Edit details</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={() => togglePromo(p, !p.isPromo)}><Tag class="size-4" /> {p.isPromo ? 'Remove promo' : 'Put on promo'}</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={() => window.open(`/p/${p.slug}`, '_blank')}><Package class="size-4" /> View in store</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item variant="destructive" onSelect={() => (deleting = p)}><Trash2 class="size-4" /> Delete</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}

{#snippet statusSelect(o: Order)}
	<Select.Root type="single" value={o.status} onValueChange={(v) => setStatus(o, v)}>
		<Select.Trigger size="sm" class="w-32 capitalize">
			<Badge variant={statusVariant[o.status as OrderStatus]} class="capitalize">{o.status}</Badge>
		</Select.Trigger>
		<Select.Content align="end">
			{#each ORDER_STATUSES as s (s)}<Select.Item value={s} label={s} class="capitalize">{s}</Select.Item>{/each}
		</Select.Content>
	</Select.Root>
{/snippet}
