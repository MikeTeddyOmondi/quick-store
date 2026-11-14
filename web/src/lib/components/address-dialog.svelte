<script lang="ts">
	import { MapPin, User, Phone, Building2, Save } from '@lucide/svelte';
	import type { Address } from '$lib/types';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Select from '$lib/components/ui/select';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { KENYA_COUNTIES } from '$lib/kenya';
	import { addressSchema, validate, type FieldErrors } from '$lib/validation';
	import IconInput from './icon-input.svelte';

	let {
		open = $bindable(false),
		value,
		onsave
	}: { open?: boolean; value: Address; onsave: (a: Address) => void } = $props();

	// Edit a copy; only commit on save.
	let form = $state<Address>({ fullName: '', line1: '', line2: '', city: '', region: '', postalCode: '', country: 'KE', phone: '' });
	let errors = $state<FieldErrors>({});

	$effect(() => {
		if (open) {
			form = { ...value };
			errors = {};
		}
	});

	function submit(e: SubmitEvent) {
		e.preventDefault();
		const v = validate(addressSchema, form);
		if (!v.ok) {
			errors = v.errors;
			return;
		}
		onsave(v.value);
		open = false;
	}

	const err = (k: string) => (errors[k] ? true : undefined);
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title class="font-display flex items-center gap-2"><MapPin class="size-5 text-brand" /> Delivery details</Dialog.Title>
			<Dialog.Description>Where should our rider bring your order?</Dialog.Description>
		</Dialog.Header>

		<form id="address-form" class="grid gap-4 sm:grid-cols-2" onsubmit={submit}>
			<div class="grid gap-1.5">
				<Label for="a-name">Full name</Label>
				<IconInput id="a-name" icon={User} autocomplete="name" bind:value={form.fullName} aria-invalid={err('fullName')} />
				{#if errors.fullName}<p class="text-xs text-destructive">{errors.fullName}</p>{/if}
			</div>
			<div class="grid gap-1.5">
				<Label for="a-phone">Phone (for the rider)</Label>
				<IconInput id="a-phone" icon={Phone} inputmode="tel" placeholder="0712 345 678" autocomplete="tel" bind:value={form.phone} aria-invalid={err('phone')} />
				{#if errors.phone}<p class="text-xs text-destructive">{errors.phone}</p>{/if}
			</div>
			<div class="grid gap-1.5 sm:col-span-2">
				<Label for="a-line1">Street / building</Label>
				<IconInput id="a-line1" icon={Building2} placeholder="Kimathi Street, Sonalux House" autocomplete="address-line1" bind:value={form.line1} aria-invalid={err('line1')} />
				{#if errors.line1}<p class="text-xs text-destructive">{errors.line1}</p>{/if}
			</div>
			<div class="grid gap-1.5 sm:col-span-2">
				<Label for="a-line2">Apartment, floor, landmark <span class="font-normal text-muted-foreground">(optional)</span></Label>
				<Input id="a-line2" autocomplete="address-line2" bind:value={form.line2} />
			</div>
			<div class="grid gap-1.5">
				<Label for="a-city">Town</Label>
				<Input id="a-city" autocomplete="address-level2" bind:value={form.city} aria-invalid={err('city')} />
				{#if errors.city}<p class="text-xs text-destructive">{errors.city}</p>{/if}
			</div>
			<div class="grid gap-1.5">
				<Label for="a-county">County</Label>
				<Select.Root type="single" bind:value={form.region}>
					<Select.Trigger id="a-county" class="w-full" aria-invalid={err('region')}>
						{form.region || 'Choose a county'}
					</Select.Trigger>
					<Select.Content class="max-h-72">
						{#each KENYA_COUNTIES as county (county)}
							<Select.Item value={county} label={county}>{county}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				{#if errors.region}<p class="text-xs text-destructive">{errors.region}</p>{/if}
			</div>
		</form>

		<Dialog.Footer>
			<Dialog.Close>
				{#snippet child({ props })}<Button {...props} variant="outline">Cancel</Button>{/snippet}
			</Dialog.Close>
			<Button type="submit" form="address-form"><Save class="size-4" /> Save address</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
