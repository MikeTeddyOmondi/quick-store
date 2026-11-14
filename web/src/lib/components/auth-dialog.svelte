<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { LogIn, UserPlus, Mail, Lock, Phone, User, MessageSquare, LoaderCircle } from '@lucide/svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Tabs from '$lib/components/ui/tabs';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import { auth } from '$lib/stores/auth.svelte';
	import { ui } from '$lib/stores/ui.svelte';
	import { registerSchema, validate, type FieldErrors } from '$lib/validation';
	import IconInput from './icon-input.svelte';

	let busy = $state(false);
	let loginError = $state('');
	const login = $state({ email: '', password: '' });
	const reg = $state({ name: '', email: '', phone: '', password: '', smsOptIn: true });
	let errors = $state<FieldErrors>({});

	async function submitLogin(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		loginError = '';
		try {
			await auth.login(login.email, login.password);
			toast.success(`Welcome back, ${auth.customer?.name}`);
			login.password = '';
			ui.authDone();
		} catch (err) {
			loginError = err instanceof Error ? err.message : 'Sign in failed';
		} finally {
			busy = false;
		}
	}

	async function submitRegister(e: SubmitEvent) {
		e.preventDefault();
		const v = validate(registerSchema, reg);
		if (!v.ok) {
			errors = v.errors;
			return;
		}
		errors = {};
		busy = true;
		try {
			await auth.register(v.value);
			toast.success('Account created', {
				description: reg.smsOptIn ? "You'll get our weekly promos by SMS." : undefined
			});
			reg.password = '';
			ui.authDone();
		} catch (err) {
			errors = { email: err instanceof Error ? err.message : 'Could not create account' };
		} finally {
			busy = false;
		}
	}
</script>

<Dialog.Root bind:open={ui.authOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title class="font-display text-xl">
				{ui.authTab === 'login' ? 'Welcome back' : 'Create your account'}
			</Dialog.Title>
			<Dialog.Description>
				{ui.authTab === 'login'
					? 'Sign in to check out and track your orders.'
					: 'Pay on delivery anywhere in Kenya, and get weekly promos by SMS.'}
			</Dialog.Description>
		</Dialog.Header>

		<Tabs.Root bind:value={ui.authTab} class="w-full">
			<Tabs.List class="grid w-full grid-cols-2">
				<Tabs.Trigger value="login"><LogIn class="size-4" /> Sign in</Tabs.Trigger>
				<Tabs.Trigger value="register"><UserPlus class="size-4" /> Create account</Tabs.Trigger>
			</Tabs.List>

			<Tabs.Content value="login" class="pt-4">
				<form class="grid gap-4" onsubmit={submitLogin}>
					<div class="grid gap-1.5">
						<Label for="login-email">Email</Label>
						<IconInput id="login-email" icon={Mail} type="email" autocomplete="email" bind:value={login.email} required />
					</div>
					<div class="grid gap-1.5">
						<Label for="login-password">Password</Label>
						<IconInput
							id="login-password"
							icon={Lock}
							type="password"
							autocomplete="current-password"
							bind:value={login.password}
							required
							aria-invalid={loginError ? true : undefined}
						/>
						{#if loginError}<p class="text-xs font-medium text-destructive">{loginError}</p>{/if}
					</div>
					<Button type="submit" class="w-full" disabled={busy}>
						{#if busy}<LoaderCircle class="size-4 animate-spin" />{:else}<LogIn class="size-4" />{/if}
						Sign in
					</Button>
				</form>
			</Tabs.Content>

			<Tabs.Content value="register" class="pt-4">
				<form class="grid gap-4" onsubmit={submitRegister}>
					<div class="grid gap-1.5">
						<Label for="reg-name">Full name</Label>
						<IconInput id="reg-name" icon={User} autocomplete="name" bind:value={reg.name} aria-invalid={errors.name ? true : undefined} />
						{#if errors.name}<p class="text-xs font-medium text-destructive">{errors.name}</p>{/if}
					</div>
					<div class="grid gap-4 sm:grid-cols-2">
						<div class="grid gap-1.5">
							<Label for="reg-email">Email</Label>
							<IconInput id="reg-email" icon={Mail} type="email" autocomplete="email" bind:value={reg.email} aria-invalid={errors.email ? true : undefined} />
							{#if errors.email}<p class="text-xs font-medium text-destructive">{errors.email}</p>{/if}
						</div>
						<div class="grid gap-1.5">
							<Label for="reg-phone">Mobile number</Label>
							<IconInput
								id="reg-phone"
								icon={Phone}
								placeholder="0712 345 678"
								inputmode="tel"
								autocomplete="tel"
								bind:value={reg.phone}
								aria-invalid={errors.phone ? true : undefined}
							/>
							{#if errors.phone}<p class="text-xs font-medium text-destructive">{errors.phone}</p>{/if}
						</div>
					</div>
					<div class="grid gap-1.5">
						<Label for="reg-password">Password</Label>
						<IconInput
							id="reg-password"
							icon={Lock}
							type="password"
							autocomplete="new-password"
							bind:value={reg.password}
							aria-invalid={errors.password ? true : undefined}
						/>
						{#if errors.password}<p class="text-xs font-medium text-destructive">{errors.password}</p>{/if}
					</div>
					<div class="flex items-start justify-between gap-4 rounded-lg border p-3">
						<div class="flex gap-2.5">
							<MessageSquare class="mt-0.5 size-4 text-brand" />
							<div>
								<Label for="reg-sms">Weekly promo SMS</Label>
								<p class="text-xs text-muted-foreground">This week's deals, every Monday at 9am.</p>
							</div>
						</div>
						<Switch id="reg-sms" bind:checked={reg.smsOptIn} />
					</div>
					<Button type="submit" class="w-full" disabled={busy}>
						{#if busy}<LoaderCircle class="size-4 animate-spin" />{:else}<UserPlus class="size-4" />{/if}
						Create account
					</Button>
				</form>
			</Tabs.Content>
		</Tabs.Root>
	</Dialog.Content>
</Dialog.Root>
