<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import { TriangleAlert } from '@lucide/svelte';
	import { Toaster } from '$lib/components/ui/sonner';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import SiteHeader from '$lib/components/site-header.svelte';
	import AuthDialog from '$lib/components/auth-dialog.svelte';
	import { themeFontHref, themeTokens } from '$lib/theme';
	import { STORE_THEME, STORE_THEME_DARK } from '$lib/store';
	import { ModeWatcher, mode } from 'mode-watcher';
	import { API_BASE_URL } from '$lib/repository';

	let { data, children } = $props();
	const store = $derived(data.store);

	// Set theme tokens on <html> so portalled dialogs, sheets and menus get them
	// too, and swap them when the light/dark mode changes.
	$effect(() => {
		const root = document.documentElement;
		const theme = mode.current === 'dark' ? STORE_THEME_DARK : STORE_THEME;
		for (const [k, v] of Object.entries(themeTokens(theme))) root.style.setProperty(k, v);
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<link rel="stylesheet" href={themeFontHref(STORE_THEME)} />
	<title>{store.name}</title>
</svelte:head>

<ModeWatcher defaultMode="system" />
<Toaster position="top-center" closeButton />

<Tooltip.Provider delayDuration={200}>
	<div class="flex min-h-dvh flex-col bg-muted/30">
		<SiteHeader {store} categories={data.categories} />

		{#if data.apiError}
			<div class="flex items-center justify-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
				<TriangleAlert class="size-4 shrink-0" />
				<span>Cannot reach the store API at <code class="font-mono">{API_BASE_URL}</code> ({data.apiError}).</span>
			</div>
		{/if}

		<main class="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:pb-20">
			{@render children()}
		</main>

		<footer class="border-t bg-background">
			<div class="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
				<p>
					<span class="font-medium text-foreground">{store.name}</span> · Prices in {store.currency}, VAT inclusive · Free delivery
					over {store.currency} {store.freeDeliveryOver.toLocaleString('en-KE')}
				</p>
				<p>Powered by Locci Cloud</p>
			</div>
		</footer>
	</div>

	<AuthDialog />
</Tooltip.Provider>
