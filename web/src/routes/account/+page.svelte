<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { LogOut, MessageSquare, Pencil, Package, LogIn, User, Phone, Mail, ChevronRight, Save, LoaderCircle } from '@lucide/svelte';
	import type { Order } from '$lib/types';
	import { repository } from '$lib/repository';
	import { auth } from '$lib/stores/auth.svelte';
	import { ui } from '$lib/stores/ui.svelte';
	import { formatDate, formatMoney } from '$lib/format';
	import { initials } from '$lib/kenya';
	import { kePhone } from '$lib/validation';
	import { EmptyState } from '$lib/components';
	import IconInput from '$lib/components/icon-input.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import * as Card from '$lib/components/ui/card';
	import * as Avatar from '$lib/components/ui/avatar';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Switch } from '$lib/components/ui/switch';
	import { Label } from '$lib/components/ui/label';
	import { Skeleton } from '$lib/components/ui/skeleton';

	let orders = $state<Order[] | null>(null);
	let saving = $state(false);
	let editOpen = $state(false);
	const edit = $state({ name: '', phone: '' });
	let editError = $state('');

	$effect(() => {
		if (!auth.signedIn) return;
		untrack(() => auth.loadProfile());
		repository
			.myOrders()
			.then((o) => (orders = o))
			.catch(() => (orders = []));
	});

	async function toggleSms(value: boolean) {
		saving = true;
		try {
			auth.profile = await repository.updateMe({ smsOptIn: value });
			toast.success(value ? 'Weekly promo SMS on' : 'Weekly promo SMS off');
		} catch (e) {
			toast.error('Could not update', { description: e instanceof Error ? e.message : '' });
		} finally {
			saving = false;
		}
	}

	function openEdit() {
		edit.name = auth.profile?.fullName ?? auth.customer?.name ?? '';
		edit.phone = auth.profile ? `0${auth.profile.phone.slice(3)}` : '';
		editError = '';
		editOpen = true;
	}

	async function saveProfile(e: SubmitEvent) {
		e.preventDefault();
		if (!kePhone.safeParse(edit.phone).success) {
			editError = 'Enter a Kenyan mobile number, e.g. 0712 345 678';
			return;
		}
		saving = true;
		try {
			auth.profile = await repository.updateMe({ name: edit.name.trim(), phone: edit.phone });
			if (auth.customer) auth.customer = { ...auth.customer, name: auth.profile.fullName };
			editOpen = false;
			toast.success('Profile updated');
		} catch (err) {
			editError = err instanceof Error ? err.message : 'Could not save';
		} finally {
			saving = false;
		}
	}

	function logout() {
		auth.logout();
		goto('/');
	}

	const variant = { pending: 'outline', paid: 'default', fulfilled: 'secondary', cancelled: 'destructive' } as const;
</script>

<svelte:head><title>My account - Quick Store</title></svelte:head>

{#if !auth.signedIn}
	<EmptyState title="Sign in to see your account" description="Track orders and manage your weekly promo SMS.">
		{#snippet action()}<Button onclick={() => ui.openAuth('login')}><LogIn class="size-4" /> Sign in</Button>{/snippet}
	</EmptyState>
{:else}
	<div class="grid gap-6 lg:grid-cols-3">
		<div class="flex flex-col gap-6">
			<Card.Root>
				<Card.Header class="flex flex-row items-center gap-4">
					<Avatar.Root class="size-14">
						<Avatar.Fallback class="bg-brand text-lg font-semibold text-brand-foreground">{initials(auth.customer?.name)}</Avatar.Fallback>
					</Avatar.Root>
					<div class="min-w-0">
						<Card.Title class="font-display truncate text-xl">{auth.profile?.fullName ?? auth.customer?.name}</Card.Title>
						<Card.Description class="truncate">{auth.profile?.email ?? auth.customer?.email}</Card.Description>
					</div>
				</Card.Header>
				<Card.Content class="space-y-2 text-sm">
					<p class="flex items-center gap-2 text-muted-foreground"><Mail class="size-4" /> {auth.customer?.email}</p>
					<p class="flex items-center gap-2 text-muted-foreground"><Phone class="size-4" /> {auth.profile ? `+${auth.profile.phone}` : '...'}</p>
				</Card.Content>
				<Card.Footer class="gap-2">
					<Button variant="outline" size="sm" onclick={openEdit}><Pencil class="size-4" /> Edit profile</Button>
					<Button variant="ghost" size="sm" onclick={logout}><LogOut class="size-4" /> Sign out</Button>
				</Card.Footer>
			</Card.Root>

			<Card.Root>
				<Card.Content class="flex items-start justify-between gap-4">
					<div class="flex gap-3">
						<span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><MessageSquare class="size-4" /></span>
						<div>
							<Label for="sms-toggle" class="text-sm">Weekly promo SMS</Label>
							<p class="mt-1 text-xs text-muted-foreground">
								A Locci Scheduler cron calls our API every Monday at 9am, and it texts this week's promo prices to you.
							</p>
						</div>
					</div>
					<Switch id="sms-toggle" checked={Boolean(auth.profile?.smsOptIn)} disabled={saving || !auth.profile} onCheckedChange={toggleSms} />
				</Card.Content>
			</Card.Root>
		</div>

		<section id="orders" class="scroll-mt-20 lg:col-span-2">
			<h2 class="font-display mb-4 flex items-center gap-2 text-xl font-bold"><Package class="size-5 text-brand" /> My orders</h2>
			{#if orders === null}
				<div class="space-y-3"><Skeleton class="h-20 w-full" /><Skeleton class="h-20 w-full" /></div>
			{:else if orders.length === 0}
				<EmptyState title="No orders yet" description="When you place an order it will show up here.">
					{#snippet action()}<Button href="/">Start shopping</Button>{/snippet}
				</EmptyState>
			{:else}
				<div class="flex flex-col gap-3">
					{#each orders as o (o.id)}
						<a href={`/order/${o.id}`} class="group block">
							<Card.Root class="transition-shadow group-hover:shadow-md">
								<Card.Content class="flex items-center gap-3">
									<div class="min-w-0 flex-1 space-y-1">
										<div class="flex flex-wrap items-center gap-2">
											<span class="font-mono text-sm font-semibold">#{o.id.slice(0, 8).toUpperCase()}</span>
											<Badge variant={variant[o.status]} class="capitalize">{o.status}</Badge>
										</div>
										<p class="truncate text-sm text-muted-foreground">{o.items.map((i) => `${i.quantity} × ${i.nameSnapshot}`).join(', ')}</p>
										<p class="text-xs text-muted-foreground">{formatDate(o.createdAt)}</p>
									</div>
									<span class="font-bold tabular-nums">{formatMoney(o.total, o.currency)}</span>
									<ChevronRight class="size-4 text-muted-foreground" />
								</Card.Content>
							</Card.Root>
						</a>
					{/each}
				</div>
			{/if}
		</section>
	</div>

	<Dialog.Root bind:open={editOpen}>
		<Dialog.Content class="sm:max-w-md">
			<Dialog.Header>
				<Dialog.Title class="font-display">Edit profile</Dialog.Title>
				<Dialog.Description>Your phone number is where promo SMS and rider calls go.</Dialog.Description>
			</Dialog.Header>
			<form id="profile-form" class="grid gap-4" onsubmit={saveProfile}>
				<div class="grid gap-1.5">
					<Label for="p-name">Full name</Label>
					<IconInput id="p-name" icon={User} bind:value={edit.name} required />
				</div>
				<div class="grid gap-1.5">
					<Label for="p-phone">Mobile number</Label>
					<IconInput id="p-phone" icon={Phone} inputmode="tel" bind:value={edit.phone} aria-invalid={editError ? true : undefined} />
					{#if editError}<p class="text-xs text-destructive">{editError}</p>{/if}
				</div>
			</form>
			<Dialog.Footer>
				<Dialog.Close>{#snippet child({ props })}<Button {...props} variant="outline">Cancel</Button>{/snippet}</Dialog.Close>
				<Button type="submit" form="profile-form" disabled={saving}>
					{#if saving}<LoaderCircle class="size-4 animate-spin" />{:else}<Save class="size-4" />{/if} Save
				</Button>
			</Dialog.Footer>
		</Dialog.Content>
	</Dialog.Root>
{/if}
