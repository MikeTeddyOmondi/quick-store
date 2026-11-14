import type { StoreInfo, StoreTheme } from './types';

// Quiet luxury: espresso black with champagne gold on warm ivory, serif display.
export const STORE_THEME: StoreTheme = {
	primary: '#1c1917',
	accent: '#b8955a',
	surface: '#fbf9f6',
	fontDisplay: 'Cormorant Garamond',
	fontBody: 'Inter',
	radius: 'soft'
};

// Dark variant: ivory and champagne on warm near-black.
export const STORE_THEME_DARK: StoreTheme = {
	...STORE_THEME,
	primary: '#f3ede4',
	accent: '#c9a66b',
	surface: '#141110'
};

// Fallback until GET /store answers (also used if the API is unreachable).
export const STORE_DEFAULTS: StoreInfo = {
	name: 'Quick Store',
	tagline: 'Electronics and home appliances, delivered across Kenya',
	currency: 'KES',
	deliveryFee: 300,
	freeDeliveryOver: 10000,
	vatRate: 0.16,
	authMode: 'jwt',
	theme: STORE_THEME
};

/** Same rule as the API (api/src/cfg.ts delivery()). Display only. */
export function deliveryFor(subtotal: number, store: StoreInfo = STORE_DEFAULTS) {
	const shipping = subtotal === 0 || subtotal >= store.freeDeliveryOver ? 0 : store.deliveryFee;
	const tax = Math.round((subtotal * store.vatRate) / (1 + store.vatRate));
	return { shipping, tax, total: subtotal + shipping };
}
