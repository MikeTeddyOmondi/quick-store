<script lang="ts">
	import type { Component } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { Input } from '$lib/components/ui/input';
	import { cn } from '$lib/utils';

	// shadcn Input with a leading lucide icon.
	let {
		icon: Icon,
		value = $bindable(''),
		class: className = '',
		...rest
	}: Omit<HTMLInputAttributes, 'value' | 'type' | 'files'> & {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		icon: Component<any>;
		value?: string;
		type?: 'text' | 'email' | 'password' | 'tel' | 'search' | 'url';
	} = $props();
</script>

<div class="relative">
	<Icon class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
	<Input bind:value class={cn('pl-9', className)} {...rest} />
</div>
