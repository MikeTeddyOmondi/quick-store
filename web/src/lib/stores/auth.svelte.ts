import { repository } from '$lib/repository';
import type { Customer } from '$lib/types';

// Customer and admin sessions, kept in localStorage.
// JWT mode stores the token from /auth/login or /admin/login.
// Basic mode (API AUTH_MODE=basic) has no token, so the session keeps the
// base64 credentials and sends them on every request. Demo only.

type Session = { header: string; email: string; name: string };

const KEY = { customer: 'qs.session.customer', admin: 'qs.session.admin' } as const;

function read(key: string): Session | null {
	if (typeof localStorage === 'undefined') return null;
	try {
		const raw = localStorage.getItem(key);
		return raw ? (JSON.parse(raw) as Session) : null;
	} catch {
		return null;
	}
}

function write(key: string, s: Session | null) {
	try {
		if (s) localStorage.setItem(key, JSON.stringify(s));
		else localStorage.removeItem(key);
	} catch {
		/* storage unavailable: session lasts for this tab only */
	}
}

function headerFor(token: string | null, email: string, password: string): string {
	return token ? `Bearer ${token}` : `Basic ${btoa(`${email}:${password}`)}`;
}

class AuthStore {
	customer = $state<Session | null>(read(KEY.customer));
	admin = $state<Session | null>(read(KEY.admin));
	profile = $state<Customer | null>(null);

	constructor() {
		repository.authHeader = (scope) => (scope === 'admin' ? this.admin?.header : this.customer?.header) ?? null;
	}

	get signedIn() {
		return this.customer !== null;
	}

	/** Raw admin credential for LocciUploadClient (sent as x-locci-storage-project-token). */
	get adminToken(): string {
		const h = this.admin?.header ?? '';
		return h.startsWith('Bearer ') ? h.slice(7) : h;
	}

	async login(email: string, password: string) {
		const res = await repository.login(email, password);
		this.customer = { header: headerFor(res.token, email, password), email: res.user.email, name: res.user.fullName };
		this.profile = res.user;
		write(KEY.customer, this.customer);
	}

	async register(body: { name: string; email: string; phone: string; password: string; smsOptIn: boolean }) {
		const res = await repository.register(body);
		this.customer = {
			header: headerFor(res.token, body.email, body.password),
			email: res.user.email,
			name: res.user.fullName
		};
		this.profile = res.user;
		write(KEY.customer, this.customer);
	}

	async loadProfile() {
		if (!this.customer) return null;
		try {
			this.profile = await repository.me();
		} catch {
			this.logout();
		}
		return this.profile;
	}

	logout() {
		this.customer = null;
		this.profile = null;
		write(KEY.customer, null);
	}

	async adminLogin(email: string, password: string) {
		const res = await repository.adminLogin(email, password);
		this.admin = { header: headerFor(res.token, email, password), email: res.user.email, name: res.user.fullName };
		write(KEY.admin, this.admin);
	}

	adminLogout() {
		this.admin = null;
		write(KEY.admin, null);
	}
}

export const auth = new AuthStore();
