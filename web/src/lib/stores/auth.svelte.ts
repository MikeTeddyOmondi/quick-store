import { ApiError, repository } from '$lib/repository';
import type { Customer } from '$lib/types';

// One signed-in account, kept in localStorage. Store admins are ordinary
// accounts with `isAdmin` on; the API re-checks the flag on every admin call.
// JWT mode stores the token from /auth/login. Basic mode (API AUTH_MODE=basic)
// has no token, so the session keeps the base64 credentials and sends them on
// every request. Demo only.

type Session = { header: string; email: string; name: string; isAdmin: boolean };

const KEY = 'qs.session.customer';

function read(): Session | null {
	if (typeof localStorage === 'undefined') return null;
	try {
		localStorage.removeItem('qs.session.admin'); // retired separate admin session
		const raw = localStorage.getItem(KEY);
		return raw ? ({ isAdmin: false, ...JSON.parse(raw) } as Session) : null;
	} catch {
		return null;
	}
}

function write(s: Session | null) {
	try {
		if (s) localStorage.setItem(KEY, JSON.stringify(s));
		else localStorage.removeItem(KEY);
	} catch {
		/* storage unavailable: session lasts for this tab only */
	}
}

function headerFor(token: string | null, email: string, password: string): string {
	return token ? `Bearer ${token}` : `Basic ${btoa(`${email}:${password}`)}`;
}

class AuthStore {
	customer = $state<Session | null>(read());
	profile = $state<Customer | null>(null);

	constructor() {
		repository.authHeader = () => this.customer?.header ?? null;
	}

	get signedIn() {
		return this.customer !== null;
	}

	/** Shows admin UI. The API enforces the real check on every admin request. */
	get isAdmin() {
		return Boolean(this.profile?.isAdmin ?? this.customer?.isAdmin);
	}

	/** Raw credential for LocciUploadClient (sent as x-locci-storage-project-token). */
	get token(): string {
		const h = this.customer?.header ?? '';
		return h.startsWith('Bearer ') ? h.slice(7) : h;
	}

	private start(header: string, user: Customer) {
		this.customer = { header, email: user.email, name: user.fullName, isAdmin: Boolean(user.isAdmin) };
		this.profile = user;
		write(this.customer);
	}

	async login(email: string, password: string) {
		const res = await repository.login(email, password);
		this.start(headerFor(res.token, email, password), res.user);
	}

	async register(body: { name: string; email: string; phone: string; password: string; smsOptIn: boolean }) {
		const res = await repository.register(body);
		this.start(headerFor(res.token, body.email, body.password), res.user);
	}

	/** Refresh the account (name, phone, admin flag) from the API. */
	async loadProfile() {
		if (!this.customer) return null;
		try {
			const p = await repository.me();
			this.profile = p;
			// Only touch the session when something changed: rewriting it on every
			// refresh would re-trigger any effect that depends on it.
			const c = this.customer;
			if (c && (c.name !== p.fullName || c.isAdmin !== Boolean(p.isAdmin))) {
				this.customer = { ...c, name: p.fullName, isAdmin: Boolean(p.isAdmin) };
				write(this.customer);
			}
		} catch (e) {
			// Only a rejected session ends it. A network blip or a 5xx keeps the
			// cached account, so one failed request never signs anyone out.
			if (e instanceof ApiError && e.status === 401) this.logout();
		}
		return this.profile;
	}

	logout() {
		this.customer = null;
		this.profile = null;
		write(null);
	}
}

export const auth = new AuthStore();
