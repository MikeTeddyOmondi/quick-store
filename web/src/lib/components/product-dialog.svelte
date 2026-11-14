<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { PackagePlus, Save, LoaderCircle, Tag, ImageOff } from '@lucide/svelte';
	import type { Category, Product } from '$lib/types';
	import { repository } from '$lib/repository';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Select from '$lib/components/ui/select';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import ImageUpload from './image-upload.svelte';

	// Create (product = null) or edit a product. All fields in one modal.
	let {
		open = $bindable(false),
		product,
		categories,
		onsaved
	}: { open?: boolean; product: Product | null; categories: Category[]; onsaved: (p: Product, created: boolean) => void } = $props();

	type Form = {
		name: string;
		brand: string;
		categoryId: string;
		shortDescription: string;
		description: string;
		price: string;
		promoPrice: string;
		isPromo: boolean;
		stock: string;
		imageUrl: string;
	};
	const empty = (): Form => ({
		name: '',
		brand: '',
		categoryId: categories[0]?.id ?? '',
		shortDescription: '',
		description: '',
		price: '',
		promoPrice: '',
		isPromo: false,
		stock: '10',
		imageUrl: ''
	});
	let form = $state<Form>(empty());
	let saving = $state(false);
	let error = $state('');

	$effect(() => {
		if (!open) return;
		error = '';
		form = product
			? {
					name: product.name,
					brand: product.brand,
					categoryId: product.categoryId,
					shortDescription: product.shortDescription,
					description: product.description,
					price: String(product.listPrice),
					promoPrice: product.promoPrice === null ? '' : String(product.promoPrice),
					isPromo: product.isPromo,
					stock: String(product.stock),
					imageUrl: product.images[0]?.url ?? ''
				}
			: empty();
	});

	const categoryName = $derived(categories.find((c) => c.id === form.categoryId)?.name ?? 'Choose a category');
	const num = (s: string) => Number(String(s).replace(/[^\d]/g, ''));

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		if (!form.name.trim() || !form.categoryId || !num(form.price)) {
			error = 'Name, category and price are required.';
			return;
		}
		if (form.isPromo && !(num(form.promoPrice) > 0 && num(form.promoPrice) < num(form.price))) {
			error = 'A promo needs a promo price below the regular price.';
			return;
		}
		saving = true;
		const body: Record<string, unknown> = {
			name: form.name.trim(),
			brand: form.brand.trim(),
			categoryId: form.categoryId,
			shortDescription: form.shortDescription.trim(),
			description: form.description.trim(),
			price: num(form.price),
			promoPrice: form.promoPrice.trim() ? num(form.promoPrice) : null,
			isPromo: form.isPromo,
			stock: num(form.stock)
		};
		const original = product?.images[0]?.url ?? '';
		if (form.imageUrl && form.imageUrl !== original) body.imageUrl = form.imageUrl;
		try {
			const saved = product
				? await repository.adminUpdateProduct(product.id, body)
				: await repository.adminCreateProduct(body);
			onsaved(saved, !product);
			toast.success(product ? 'Product saved' : 'Product created', { description: saved.name });
			open = false;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Could not save';
		} finally {
			saving = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title class="font-display flex items-center gap-2">
				<PackagePlus class="size-5 text-brand" />
				{product ? 'Edit product' : 'New product'}
			</Dialog.Title>
			<Dialog.Description>
				{product ? `${product.sku} · changes go live immediately` : 'Add a product to the catalogue.'}
			</Dialog.Description>
		</Dialog.Header>

		<form id="product-form" class="grid gap-5 sm:grid-cols-[180px_1fr]" onsubmit={submit}>
			<div class="flex flex-col gap-2">
				<div class="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-muted">
					{#if form.imageUrl}
						<img src={form.imageUrl} alt="" class="size-full bg-white object-contain p-3" />
					{:else}
						<ImageOff class="size-8 text-muted-foreground" />
					{/if}
				</div>
				<ImageUpload label={form.imageUrl ? 'Replace image' : 'Upload image'} onuploaded={(url) => (form.imageUrl = url)} />
				<p class="text-[11px] text-muted-foreground">Uploaded to the public Locci Storage bucket.</p>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div class="grid gap-1.5 sm:col-span-2">
					<Label for="pf-name">Name</Label>
					<Input id="pf-name" bind:value={form.name} required />
				</div>
				<div class="grid gap-1.5">
					<Label for="pf-brand">Brand</Label>
					<Input id="pf-brand" bind:value={form.brand} />
				</div>
				<div class="grid gap-1.5">
					<Label for="pf-cat">Category</Label>
					<Select.Root type="single" bind:value={form.categoryId}>
						<Select.Trigger id="pf-cat" class="w-full">{categoryName}</Select.Trigger>
						<Select.Content>
							{#each categories as c (c.id)}<Select.Item value={c.id} label={c.name}>{c.name}</Select.Item>{/each}
						</Select.Content>
					</Select.Root>
				</div>
				<div class="grid gap-1.5">
					<Label for="pf-price">Price (KES)</Label>
					<Input id="pf-price" inputmode="numeric" bind:value={form.price} required />
				</div>
				<div class="grid gap-1.5">
					<Label for="pf-stock">Stock</Label>
					<Input id="pf-stock" inputmode="numeric" bind:value={form.stock} />
				</div>
				<div class="flex items-center justify-between gap-3 rounded-lg border p-3 sm:col-span-2">
					<div class="flex items-center gap-2.5">
						<Tag class="size-4 text-brand" />
						<div>
							<Label for="pf-promo">On promo this week</Label>
							<p class="text-xs text-muted-foreground">Included in the Monday SMS.</p>
						</div>
					</div>
					<div class="flex items-center gap-3">
						{#if form.isPromo}
							<Input class="h-8 w-28" inputmode="numeric" placeholder="Promo KES" bind:value={form.promoPrice} aria-label="Promo price" />
						{/if}
						<Switch id="pf-promo" bind:checked={form.isPromo} />
					</div>
				</div>
				<div class="grid gap-1.5 sm:col-span-2">
					<Label for="pf-short">Short description</Label>
					<Input id="pf-short" bind:value={form.shortDescription} placeholder="One line for the product card" />
				</div>
				<div class="grid gap-1.5 sm:col-span-2">
					<Label for="pf-desc">Description</Label>
					<Textarea id="pf-desc" rows={3} bind:value={form.description} />
				</div>
			</div>
		</form>

		{#if error}<p class="text-sm text-destructive">{error}</p>{/if}

		<Dialog.Footer>
			<Dialog.Close>{#snippet child({ props })}<Button {...props} variant="outline">Cancel</Button>{/snippet}</Dialog.Close>
			<Button type="submit" form="product-form" disabled={saving}>
				{#if saving}<LoaderCircle class="size-4 animate-spin" />{:else}<Save class="size-4" />{/if}
				{product ? 'Save changes' : 'Create product'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
