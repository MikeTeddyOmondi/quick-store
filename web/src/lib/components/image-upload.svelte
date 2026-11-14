<script lang="ts">
	import { env } from '$env/dynamic/public';
	import { LocciUploadClient } from '@locci/storage/client';
	import { ImageUp, LoaderCircle, CircleAlert } from '@lucide/svelte';
	import { API_BASE_URL } from '$lib/repository';
	import { auth } from '$lib/stores/auth.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Progress } from '$lib/components/ui/progress';
	import { cn } from '$lib/utils';

	// Uploads one image with the @locci/storage browser client.
	//
	// "proxy" (default): presign/complete go to OUR function
	//   (`${API}/admin/storage/upload/*`), which calls @locci/storage inside WASM
	//   with the server-only project token. The admin JWT is the client token.
	// "direct": presign/complete go straight to Locci Storage with a scoped
	//   token (PUBLIC_LOCCI_STORAGE_UPLOAD_TOKEN). Fallback if the proxy fails.
	// Either way the file bytes PUT straight to object storage.
	let {
		onuploaded,
		label = 'Upload image',
		size = 'sm',
		class: className = ''
	}: { onuploaded: (url: string) => void; label?: string; size?: 'sm' | 'default'; class?: string } = $props();

	const mode = env.PUBLIC_STORAGE_UPLOAD_MODE === 'direct' ? 'direct' : 'proxy';
	let progress = $state(0);
	let busy = $state(false);
	let error = $state('');
	let input = $state<HTMLInputElement>();

	async function pick(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		busy = true;
		error = '';
		progress = 0;
		const client =
			mode === 'direct'
				? new LocciUploadClient({
						token: env.PUBLIC_LOCCI_STORAGE_UPLOAD_TOKEN ?? '',
						apiUrl: env.PUBLIC_LOCCI_STORAGE_URL || undefined
					})
				: new LocciUploadClient({ token: auth.adminToken, apiUrl: `${API_BASE_URL}/admin/storage` });
		const res = await client.upload({
			file,
			route: env.PUBLIC_LOCCI_STORAGE_BUCKET || 'quick-store-products',
			onProgress: (p) => (progress = p)
		});
		busy = false;
		if (input) input.value = '';
		if (res._tag === 'Ok') {
			progress = 100;
			onuploaded(res.value.url);
		} else {
			error = res.error;
		}
	}
</script>

<div class={cn('flex flex-col gap-1.5', className)}>
	<!-- Hidden picker; the shadcn Button below is the visible control. -->
	<input bind:this={input} type="file" accept="image/*" class="hidden" onchange={pick} disabled={busy} />
	<Button
		type="button"
		variant="outline"
		{size}
		disabled={busy}
		onclick={() => input?.click()}
		title={`Upload via @locci/storage (${mode})`}
	>
		{#if busy}<LoaderCircle class="size-4 animate-spin" /> {Math.round(progress)}%{:else}<ImageUp class="size-4" /> {label}{/if}
	</Button>
	{#if busy}<Progress value={progress} class="h-1" />{/if}
	{#if error}
		<p class="flex items-start gap-1 text-xs text-destructive"><CircleAlert class="mt-px size-3.5 shrink-0" /> {error}</p>
	{/if}
</div>
