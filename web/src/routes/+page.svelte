<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { Search, Tag, Truck, ArrowUpDown, X, ShieldCheck, MessageSquare, ChevronDown, Sparkles, LoaderCircle, CircleCheck } from '@lucide/svelte';
	import type { Product } from '$lib/types';
	import type { ProductQuery } from '$lib/repository';
	import { repository } from '$lib/repository';
	import { SORT_OPTIONS } from '$lib/kenya';
	import { ProductCard, EmptyState } from '$lib/components';
	import IconInput from '$lib/components/icon-input.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Select from '$lib/components/ui/select';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import { ScrollArea } from '$lib/components/ui/scroll-area';

	let { data } = $props();
	const store = $derived(data.store);
	const categories = $derived(data.categories);

	type Sort = NonNullable<ProductQuery['sort']>;
	const LIMIT = 12;
	let products = $state<Product[]>([]);
	let promos = $state<Product[]>([]);
	let total = $state(0);
	let pageNumber = $state(1);
	let loading = $state(true);
	let loadingMore = $state(false);
	let loadError = $state<string | null>(null);
	let searchInput = $state('');

	const activeCategory = $derived(page.url.searchParams.get('category') ?? 'all');
	const activeSearch = $derived(page.url.searchParams.get('search') ?? '');
	const promoOnly = $derived(page.url.searchParams.get('promo') === '1');
	const activeSort = $derived((page.url.searchParams.get('sort') ?? 'featured') as Sort);
	const sortLabel = $derived(SORT_OPTIONS.find((o) => o.value === activeSort)?.label ?? 'Featured');
	const hasMore = $derived(products.length < total);
	const filtered = $derived(activeCategory !== 'all' || activeSearch.trim() !== '' || promoOnly);
	const categoryName = $derived(categories.find((c) => c.slug === activeCategory)?.name);

	const query = $derived<ProductQuery>({
		category: activeCategory === 'all' ? null : activeCategory,
		search: activeSearch.trim() || null,
		promo: promoOnly,
		sort: activeSort
	});

	$effect(() => {
		searchInput = activeSearch;
	});

	$effect(() => {
		repository
			.listProducts({ promo: true, limit: 12 })
			.then((r) => (promos = r.items))
			.catch(() => (promos = []));
	});

	$effect(() => {
		const q = query;
		let cancelled = false;
		loading = true;
		loadError = null;
		repository
			.listProducts({ ...q, page: 1, limit: LIMIT })
			.then((res) => {
				if (cancelled) return;
				products = res.items;
				total = res.total;
				pageNumber = 1;
			})
			.catch((e) => {
				if (!cancelled) loadError = e instanceof Error ? e.message : 'Could not load products';
			})
			.finally(() => {
				if (!cancelled) loading = false;
			});
		return () => {
			cancelled = true;
		};
	});

	// Auto-load the next page when the sentinel is within ~800px of view.
	let sentinel = $state<HTMLDivElement>();
	$effect(() => {
		const el = sentinel;
		// Re-arm after every page: a fresh observer reports the current state, so a
		// sentinel that is still in range after loading triggers the next page.
		void products.length;
		if (!el || loadingMore) return;
		const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), {
			rootMargin: '800px 0px'
		});
		io.observe(el);
		return () => io.disconnect();
	});

	async function loadMore() {
		if (!hasMore || loadingMore) return;
		loadingMore = true;
		try {
			const next = pageNumber + 1;
			const res = await repository.listProducts({ ...query, page: next, limit: LIMIT });
			products = [...products, ...res.items];
			total = res.total;
			pageNumber = next;
		} finally {
			loadingMore = false;
		}
	}

	function setParam(key: string, value: string | null) {
		const url = new URL(page.url);
		if (value) url.searchParams.set(key, value);
		else url.searchParams.delete(key);
		goto(url.pathname + url.search, { replaceState: true, keepFocus: true, noScroll: true });
	}

	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	function onSearchInput() {
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => setParam('search', searchInput.trim() || null), 350);
	}

	function clearFilters() {
		searchInput = '';
		goto('/', { replaceState: true, noScroll: true });
	}
</script>

<svelte:head>
	<title>{store.name} - {store.tagline}</title>
</svelte:head>

{#if !filtered}
	<section class="relative mb-8 overflow-hidden rounded-2xl border bg-background shadow-sm">
		<div
			class="absolute inset-0"
			style="background: radial-gradient(60rem 30rem at 0% 0%, color-mix(in oklab, var(--brand-primary) 18%, transparent), transparent 60%), radial-gradient(50rem 30rem at 100% 100%, color-mix(in oklab, var(--brand-accent) 22%, transparent), transparent 60%);"
		></div>
		<div class="relative grid gap-6 px-5 py-8 sm:px-10 sm:py-12 lg:grid-cols-[1.4fr_1fr] lg:items-center">
			<div class="flex flex-col gap-4">
				<Badge variant="outline" class="w-fit gap-1.5 bg-background/70 backdrop-blur">
					<Sparkles class="size-3.5 text-brand" /> New deals every Monday
				</Badge>
				<h1 class="font-display text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
					Phones, TVs and home appliances at <span class="text-brand-accent italic">Quick Store</span> prices
				</h1>
				<p class="max-w-xl text-muted-foreground sm:text-lg">{store.tagline}. Order online and pay on delivery.</p>
				<div class="flex flex-wrap gap-2">
					<Button size="lg" onclick={() => setParam('promo', '1')}><Tag class="size-4" /> Shop this week's promos</Button>
					<Button size="lg" variant="outline" href="#catalogue">Browse catalogue <ChevronDown class="size-4" /></Button>
				</div>
			</div>
			<ul class="grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-1">
				{#each [
					{ icon: Truck, title: 'Free delivery', text: `On orders over ${store.currency} ${store.freeDeliveryOver.toLocaleString('en-KE')}` },
					{ icon: ShieldCheck, title: 'Pay on delivery', text: 'Cash or M-Pesa when it arrives' },
					{ icon: MessageSquare, title: 'Promos by SMS', text: "Weekly deals straight to your phone" }
				] as perk (perk.title)}
					<li class="flex items-start gap-3 rounded-xl border bg-background/80 p-3 backdrop-blur">
						<span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><perk.icon class="size-4" /></span>
						<span><span class="block font-medium">{perk.title}</span><span class="text-muted-foreground">{perk.text}</span></span>
					</li>
				{/each}
			</ul>
		</div>
	</section>

	{#if promos.length > 0}
		<section class="mb-10" aria-labelledby="promos-heading">
			<div class="mb-4 flex items-center justify-between gap-2">
				<div class="flex items-center gap-2">
					<Tag class="size-5 text-brand" />
					<h2 id="promos-heading" class="font-display text-xl font-bold">This week's promos</h2>
					<Badge variant="secondary">{promos.length}</Badge>
				</div>
				<Button variant="ghost" size="sm" onclick={() => setParam('promo', '1')}>See all</Button>
			</div>
			<ScrollArea orientation="horizontal" class="-mx-4 px-4">
				<div class="flex snap-x gap-4 pb-4">
					{#each promos as product (product.id)}
						<div class="w-56 shrink-0 snap-start sm:w-60">
							<ProductCard {product} />
						</div>
					{/each}
				</div>
			</ScrollArea>
		</section>
	{/if}
{/if}

<section id="catalogue" class="scroll-mt-20">
	<div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
		<div class="flex-1">
			<IconInput icon={Search} type="search" placeholder="Search products or brands" bind:value={searchInput} oninput={onSearchInput} aria-label="Search products" />
		</div>
		<div class="flex gap-2">
			<Select.Root type="single" value={activeSort} onValueChange={(v) => setParam('sort', v === 'featured' ? null : v)}>
				<Select.Trigger class="w-full sm:w-52" aria-label="Sort products">
					<ArrowUpDown class="size-4 text-muted-foreground" />
					{sortLabel}
				</Select.Trigger>
				<Select.Content align="end">
					{#each SORT_OPTIONS as o (o.value)}
						<Select.Item value={o.value} label={o.label}>{o.label}</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>
			<Button
				variant={promoOnly ? 'default' : 'outline'}
				onclick={() => setParam('promo', promoOnly ? null : '1')}
				aria-pressed={promoOnly}
				aria-label="Show promos only"
				class="shrink-0"
			>
				<Tag class="size-4" /> <span class="hidden sm:inline">Promos</span>
			</Button>
		</div>
	</div>

	<ScrollArea orientation="horizontal" class="-mx-4 mb-6 px-4">
		<ToggleGroup.Root
			type="single"
			variant="outline"
			size="sm"
			value={activeCategory}
			onValueChange={(v) => setParam('category', !v || v === 'all' ? null : v)}
			class="w-max pb-3"
			aria-label="Categories"
		>
			<ToggleGroup.Item value="all" class="px-3.5 data-[state=on]:bg-brand data-[state=on]:text-brand-foreground">All</ToggleGroup.Item>
			{#each categories as c (c.id)}
				<ToggleGroup.Item value={c.slug} class="px-3.5 data-[state=on]:bg-brand data-[state=on]:text-brand-foreground">{c.name}</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
	</ScrollArea>

	{#if filtered}
		<div class="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
			<span><span class="font-semibold text-foreground">{total}</span> product{total === 1 ? '' : 's'}</span>
			{#if categoryName}<Badge variant="secondary">{categoryName}</Badge>{/if}
			{#if promoOnly}<Badge variant="secondary">On promo</Badge>{/if}
			{#if activeSearch}<Badge variant="secondary">"{activeSearch}"</Badge>{/if}
			<Button variant="ghost" size="sm" onclick={clearFilters}><X class="size-3.5" /> Clear</Button>
		</div>
	{/if}

	{#if loading}
		<div class="mx-auto grid max-w-md grid-cols-1 gap-5 lg:max-w-none lg:grid-cols-3 lg:gap-4 xl:grid-cols-4">
			{#each [0, 1, 2, 3] as i (i)}
				<div class="flex flex-col gap-2 rounded-xl border bg-background p-2">
					<Skeleton class="aspect-square w-full rounded-lg" />
					<Skeleton class="h-4 w-3/4" />
					<Skeleton class="h-3 w-full" />
					<Skeleton class="h-9 w-full" />
				</div>
			{/each}
		</div>
	{:else if loadError}
		<EmptyState title="Could not load products" description={loadError} />
	{:else if products.length === 0}
		<EmptyState title="Nothing matches" description="Try another category or clear the search.">
			{#snippet action()}
				<Button variant="outline" onclick={clearFilters}><X class="size-4" /> Clear filters</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<div class="mx-auto grid max-w-md grid-cols-1 gap-5 lg:max-w-none lg:grid-cols-3 lg:gap-4 xl:grid-cols-4">
			{#each products as product (product.id)}
				<ProductCard {product} />
			{/each}
		</div>
	{/if}

	<!-- Infinite scroll: the next page loads as this sentinel nears the viewport. -->
	{#if hasMore && !loading}
		<div bind:this={sentinel} class="mt-8 flex justify-center py-4 text-sm text-muted-foreground" aria-live="polite">
			{#if loadingMore}
				<LoaderCircle class="mr-2 size-4 animate-spin" /> Loading more products...
			{:else}
				<Button variant="ghost" size="sm" onclick={loadMore}>Load more ({products.length} of {total})</Button>
			{/if}
		</div>
	{:else if !loading && products.length > 0 && total > LIMIT}
		<p class="mt-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
			<CircleCheck class="size-4" /> You're all caught up · {total} products
		</p>
	{/if}
</section>
