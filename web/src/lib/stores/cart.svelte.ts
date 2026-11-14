import type { CartItem, Product, ProductVariant } from '../types';
import { uid } from '../utils';

const KEY = 'qs.cart';

function load(): CartItem[] {
	if (typeof localStorage === 'undefined') return [];
	try {
		const raw = localStorage.getItem(KEY);
		const items = raw ? (JSON.parse(raw) as CartItem[]) : [];
		return Array.isArray(items) ? items : [];
	} catch {
		return [];
	}
}

/**
 * Single-store cart in localStorage. Prices here are display snapshots only;
 * the API recomputes every price from the database when the order is placed.
 */
class CartStore {
	items = $state<CartItem[]>(load());
	// Client-generated key so a double-submit can't create two orders.
	// The API dedupes orders on it.
	orderKey = $state<string | null>(null);

	readonly count = $derived(this.items.reduce((n, i) => n + i.quantity, 0));
	readonly subtotal = $derived(this.items.reduce((n, i) => n + i.priceSnapshot * i.quantity, 0));

	private persist() {
		try {
			localStorage.setItem(KEY, JSON.stringify($state.snapshot(this.items)));
		} catch {
			/* storage unavailable: cart lasts for this tab only */
		}
	}

	async add(product: Product, variant: ProductVariant | null, quantity = 1): Promise<void> {
		if (product.variants.length > 0 && !variant) {
			throw new Error('Please choose a variant before adding to cart.');
		}
		const capacity = variant ? variant.stock : product.stock;
		if (capacity <= 0) throw new Error('This product is out of stock.');
		const qty = Math.max(1, Math.min(quantity, capacity));
		const idx = this.items.findIndex(
			(i) => i.productId === product.id && i.variantId === (variant?.id ?? null)
		);
		const unitPrice = product.basePrice + (variant ? Math.max(0, variant.priceDelta) : 0);

		if (idx >= 0) {
			this.items[idx].quantity = Math.min(this.items[idx].quantity + qty, capacity);
			this.items[idx].priceSnapshot = unitPrice;
		} else {
			this.items = [
				...this.items,
				{
					productId: product.id,
					variantId: variant?.id ?? null,
					quantity: qty,
					priceSnapshot: unitPrice,
					nameSnapshot: product.name,
					imageSnapshot: product.images[0]?.url ?? ''
				}
			];
		}
		this.persist();
	}

	async setQuantity(productId: string, variantId: string | null, quantity: number): Promise<void> {
		const q = Math.max(1, quantity > 0 ? quantity : 1);
		this.items = this.items.map((i) =>
			i.productId === productId && i.variantId === variantId ? { ...i, quantity: q } : i
		);
		this.persist();
	}

	/** Refresh a line's snapshot (price/name/image) from the live product. */
	refresh(product: Product) {
		this.items = this.items.map((i) =>
			i.productId === product.id
				? {
						...i,
						priceSnapshot: product.basePrice,
						nameSnapshot: product.name,
						imageSnapshot: product.images[0]?.url ?? i.imageSnapshot
					}
				: i
		);
		this.persist();
	}

	async remove(productId: string, variantId: string | null): Promise<void> {
		this.items = this.items.filter((i) => !(i.productId === productId && i.variantId === variantId));
		this.persist();
	}

	async clear(): Promise<void> {
		this.items = [];
		this.orderKey = null;
		this.persist();
	}

	newOrderKey(): string {
		if (!this.orderKey) this.orderKey = uid();
		return this.orderKey;
	}
}

export const cart = new CartStore();
