// App-wide UI state: the customer sign-in / register dialog.
class UiStore {
	authOpen = $state(false);
	authTab = $state<'login' | 'register'>('login');
	private after: (() => void) | null = null;

	/** Open the auth dialog; `then` runs once the customer is signed in. */
	openAuth(tab: 'login' | 'register' = 'login', then?: () => void) {
		this.authTab = tab;
		this.after = then ?? null;
		this.authOpen = true;
	}

	authDone() {
		this.authOpen = false;
		const fn = this.after;
		this.after = null;
		fn?.();
	}
}

export const ui = new UiStore();
