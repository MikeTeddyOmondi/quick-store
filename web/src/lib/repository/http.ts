import type {
	Address,
	Category,
	Customer,
	Order,
	Product,
	PromoResult,
	PromoRun,
	StoreInfo
} from '../types';
import type { ProductPage, ProductQuery } from './repository';

export class ApiError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
	}
}

export type AuthResponse = { token: string | null; user: Customer };

/**
 * Client for the Quick Store API (a Hono app compiled to WASM on Locci
 * Functions). The function is deployed separately from this SPA, so every call
 * is cross-origin; auth goes in the Authorization header (no cookies).
 */
export class HttpRepository {
	/** Returns the Authorization header value for the current customer/admin. */
	authHeader: (scope: 'customer' | 'admin') => string | null = () => null;

	constructor(public baseUrl: string) {
		this.baseUrl = baseUrl.replace(/\/+$/, '');
	}

	private async request<T>(
		path: string,
		init: RequestInit & { auth?: 'customer' | 'admin' } = {}
	): Promise<T> {
		const headers: Record<string, string> = { 'Content-Type': 'application/json' };
		if (init.auth) {
			const h = this.authHeader(init.auth);
			if (h) headers.Authorization = h;
		}
		const res = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
		const text = await res.text();
		let body: unknown = null;
		try {
			body = text ? JSON.parse(text) : null;
		} catch {
			body = text;
		}
		if (!res.ok) {
			const apiMsg =
				body && typeof body === 'object' && 'error' in body ? String((body as { error: unknown }).error) : '';
			const msg = apiMsg || res.statusText || `HTTP ${res.status}`;
			throw new ApiError(res.status, msg);
		}
		return body as T;
	}

	// ── Store ────────────────────────────────────────────────────────────
	getStore = () => this.request<StoreInfo>('/store');
	listCategories = () => this.request<Category[]>('/categories');

	listProducts(opts: ProductQuery = {}): Promise<ProductPage> {
		const params = new URLSearchParams();
		if (opts.category) params.set('category', opts.category);
		if (opts.search) params.set('search', opts.search);
		if (opts.promo) params.set('promo', '1');
		if (opts.sort && opts.sort !== 'featured') params.set('sort', opts.sort);
		if (opts.page) params.set('page', String(opts.page));
		if (opts.limit) params.set('limit', String(opts.limit));
		const qs = params.toString();
		return this.request<ProductPage>(`/products${qs ? `?${qs}` : ''}`);
	}

	async getProduct(id: string): Promise<Product | null> {
		try {
			return await this.request<Product>(`/products/${encodeURIComponent(id)}`);
		} catch (e) {
			if (e instanceof ApiError && e.status === 404) return null;
			throw e;
		}
	}

	// ── Customer ─────────────────────────────────────────────────────────
	register = (body: { name: string; email: string; phone: string; password: string; smsOptIn: boolean }) =>
		this.request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) });
	login = (email: string, password: string) =>
		this.request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
	me = () => this.request<Customer>('/auth/me', { auth: 'customer' });
	updateMe = (body: Partial<{ name: string; phone: string; smsOptIn: boolean }>) =>
		this.request<Customer>('/me', { method: 'PATCH', body: JSON.stringify(body), auth: 'customer' });

	createOrder(body: {
		items: { productId: string; quantity: number }[];
		shippingAddress: Address;
		idempotencyKey: string;
	}): Promise<Order> {
		return this.request<Order>('/orders', { method: 'POST', body: JSON.stringify(body), auth: 'customer' });
	}

	async getOrder(id: string): Promise<Order | null> {
		try {
			return await this.request<Order>(`/orders/${encodeURIComponent(id)}`, { auth: 'customer' });
		} catch (e) {
			if (e instanceof ApiError && e.status === 404) return null;
			throw e;
		}
	}
	myOrders = () => this.request<Order[]>('/me/orders', { auth: 'customer' });

	// ── Admin ────────────────────────────────────────────────────────────
	adminLogin = (email: string, password: string) =>
		this.request<{ token: string | null; user: { email: string; fullName: string } }>('/admin/login', {
			method: 'POST',
			body: JSON.stringify({ email, password })
		});
	adminProducts = () => this.request<Product[]>('/admin/products', { auth: 'admin' });
	adminCreateProduct = (body: Record<string, unknown>) =>
		this.request<Product>('/admin/products', { method: 'POST', body: JSON.stringify(body), auth: 'admin' });
	adminUpdateProduct = (id: string, body: Record<string, unknown>) =>
		this.request<Product>(`/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(body), auth: 'admin' });
	adminDeleteProduct = (id: string) =>
		this.request<{ deleted: boolean }>(`/admin/products/${id}`, { method: 'DELETE', auth: 'admin' });
	adminOrders = () => this.request<Order[]>('/admin/orders', { auth: 'admin' });
	adminSetOrderStatus = (id: string, status: string) =>
		this.request<Order>(`/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status }), auth: 'admin' });
	adminCustomers = () => this.request<Customer[]>('/admin/customers', { auth: 'admin' });
	adminPromoPreview = () =>
		this.request<{ message: string; products: number; recipients: number; invalidNumbers: number }>(
			'/admin/promo/preview',
			{ auth: 'admin' }
		);
	adminSendPromo = (opts: { force: boolean }) =>
		this.request<PromoResult>(
			`/admin/promo/send${opts.force ? '?force=1' : ''}`,
			{ method: 'POST', auth: 'admin' }
		);
	adminPromoRuns = () => this.request<PromoRun[]>('/admin/promo-runs', { auth: 'admin' });
}
