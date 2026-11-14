<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		ShoppingCart,
		Zap,
		Menu,
		User,
		Package,
		LogIn,
		LogOut,
		UserPlus,
		LayoutDashboard,
		Tag,
		Store,
		Sun,
		Moon,
		Monitor
	} from '@lucide/svelte';
	import { mode, setMode, userPrefersMode } from 'mode-watcher';
	import type { Category, StoreInfo } from '$lib/types';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import * as Avatar from '$lib/components/ui/avatar';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as Sheet from '$lib/components/ui/sheet';
	import { Separator } from '$lib/components/ui/separator';
	import { cart } from '$lib/stores/cart.svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { ui } from '$lib/stores/ui.svelte';
	import { initials } from '$lib/kenya';

	let { store, categories }: { store: StoreInfo; categories: Category[] } = $props();
	let menuOpen = $state(false);
	const onAdminPage = $derived(page.url.pathname.startsWith('/admin'));

	// Keep the account (and its admin flag) current once per page load.
	let refreshed = false;
	$effect(() => {
		if (auth.signedIn && !refreshed) {
			refreshed = true;
			auth.loadProfile();
		}
	});

	function go(href: string) {
		menuOpen = false;
		goto(href);
	}

	function signOut() {
		auth.logout();
		menuOpen = false;
		goto('/');
	}
</script>

<header class="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg supports-[backdrop-filter]:bg-background/70">
	<div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
		<div class="flex min-w-0 items-center gap-1">
			{#if !onAdminPage}
				<Sheet.Root bind:open={menuOpen}>
					<Sheet.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="icon" class="md:hidden" aria-label="Open menu">
								<Menu class="size-5" />
							</Button>
						{/snippet}
					</Sheet.Trigger>
					<Sheet.Content side="left" class="w-80 p-0">
						<Sheet.Header class="border-b p-4">
							<Sheet.Title class="font-display flex items-center gap-2">
								<span class="flex size-8 items-center justify-center rounded-md bg-brand text-brand-foreground"><Zap class="size-4" /></span>
								{store.name}
							</Sheet.Title>
							<Sheet.Description>{store.tagline}</Sheet.Description>
						</Sheet.Header>
						<nav class="flex flex-col gap-1 p-3">
							<Button variant="ghost" class="justify-start" onclick={() => go('/')}><Store class="size-4" /> All products</Button>
							<Button variant="ghost" class="justify-start" onclick={() => go('/?promo=1')}><Tag class="size-4" /> This week's promos</Button>
							<Separator class="my-2" />
							<p class="px-3 pb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Categories</p>
							{#each categories as c (c.id)}
								<Button variant="ghost" class="justify-start font-normal" onclick={() => go(`/?category=${c.slug}`)}>{c.name}</Button>
							{/each}
							<Separator class="my-2" />
							{#if auth.signedIn}
								<Button variant="ghost" class="justify-start" onclick={() => go('/account')}><User class="size-4" /> My account</Button>
								<Button variant="ghost" class="justify-start" onclick={signOut}><LogOut class="size-4" /> Sign out</Button>
							{:else}
								<Button variant="ghost" class="justify-start" onclick={() => { menuOpen = false; ui.openAuth('login'); }}>
									<LogIn class="size-4" /> Sign in
								</Button>
							{/if}
							{#if auth.isAdmin}
								<Button variant="ghost" class="justify-start text-muted-foreground" onclick={() => go('/admin')}>
									<LayoutDashboard class="size-4" /> Store admin
								</Button>
							{/if}
						</nav>
					</Sheet.Content>
				</Sheet.Root>
			{/if}

			<a href={onAdminPage ? '/admin' : '/'} class="flex min-w-0 items-center gap-2.5">
				<span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground shadow-sm">
					<Zap class="size-5" />
				</span>
				<span class="min-w-0">
					<span class="font-display block truncate text-lg font-bold leading-none">
						{store.name}{#if onAdminPage}<span class="ml-1.5 font-normal text-muted-foreground">admin</span>{/if}
					</span>
					<span class="mt-0.5 hidden truncate text-xs text-muted-foreground lg:block">{store.tagline}</span>
				</span>
			</a>
		</div>

		<nav class="flex items-center gap-1.5">
			{#if onAdminPage}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="icon" class="rounded-full" aria-label="Theme">
								{#if mode.current === 'dark'}<Moon class="size-4" />{:else}<Sun class="size-4" />{/if}
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end" class="w-44 outline-none">{@render themeItems()}</DropdownMenu.Content>
				</DropdownMenu.Root>
				<Button variant="ghost" size="sm" href="/"><Store class="size-4" /> <span class="hidden sm:inline">View store</span></Button>
			{:else}
				<Button href="/cart" variant="ghost" size="icon" class="relative rounded-full" aria-label={`Cart, ${cart.count} items`}>
					<ShoppingCart class="size-5" />
					{#if cart.count > 0}
						<Badge
							class="absolute -right-0.5 -top-0.5 h-4.5 min-w-4.5 rounded-full bg-brand-accent px-1 text-[10px] leading-none text-brand-accent-foreground tabular-nums"
						>
							{cart.count > 99 ? '99+' : cart.count}
						</Badge>
					{/if}
				</Button>

				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="icon" class="rounded-full" aria-label="Account and theme menu">
								<Avatar.Root class="size-8">
									<Avatar.Fallback class="bg-brand/10 text-xs font-semibold text-brand">
										{#if auth.customer}{initials(auth.customer.name)}{:else}<User class="size-4" />{/if}
									</Avatar.Fallback>
								</Avatar.Root>
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end" class="w-56 outline-none">
						{#if auth.customer}
							<DropdownMenu.Label class="font-normal">
								<p class="text-sm font-medium">{auth.customer.name}</p>
								<p class="truncate text-xs text-muted-foreground">{auth.customer.email}</p>
							</DropdownMenu.Label>
							<DropdownMenu.Separator />
							<DropdownMenu.Item onSelect={() => goto('/account')}><User class="size-4" /> My account</DropdownMenu.Item>
							<DropdownMenu.Item onSelect={() => goto('/account#orders')}><Package class="size-4" /> My orders</DropdownMenu.Item>
							<DropdownMenu.Item onSelect={() => goto('/cart')}>
								<ShoppingCart class="size-4" /> Cart
								{#if cart.count}<DropdownMenu.Shortcut>{cart.count}</DropdownMenu.Shortcut>{/if}
							</DropdownMenu.Item>
							<DropdownMenu.Separator />
							<DropdownMenu.Item onSelect={signOut}><LogOut class="size-4" /> Sign out</DropdownMenu.Item>
						{:else}
							<DropdownMenu.Label>Your account</DropdownMenu.Label>
							<DropdownMenu.Separator />
							<DropdownMenu.Item onSelect={() => ui.openAuth('login')}><LogIn class="size-4" /> Sign in</DropdownMenu.Item>
							<DropdownMenu.Item onSelect={() => ui.openAuth('register')}><UserPlus class="size-4" /> Create account</DropdownMenu.Item>
						{/if}
						<DropdownMenu.Separator />
						{@render themeItems()}
						{#if auth.isAdmin}
							<DropdownMenu.Separator />
							<DropdownMenu.Item onSelect={() => goto('/admin')}><LayoutDashboard class="size-4" /> Store admin</DropdownMenu.Item>
						{/if}
					</DropdownMenu.Content>
				</DropdownMenu.Root>

			{/if}
		</nav>
	</div>
</header>

{#snippet themeItems()}
	<DropdownMenu.Label class="text-xs font-medium text-muted-foreground">Theme</DropdownMenu.Label>
	<DropdownMenu.RadioGroup
		value={userPrefersMode.current}
		onValueChange={(v) => setMode(v as 'light' | 'dark' | 'system')}
	>
		<DropdownMenu.RadioItem value="light"><Sun class="size-4" /> Light</DropdownMenu.RadioItem>
		<DropdownMenu.RadioItem value="dark"><Moon class="size-4" /> Dark</DropdownMenu.RadioItem>
		<DropdownMenu.RadioItem value="system"><Monitor class="size-4" /> System</DropdownMenu.RadioItem>
	</DropdownMenu.RadioGroup>
{/snippet}
