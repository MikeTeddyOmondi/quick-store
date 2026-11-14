// Shapes returned by the Quick Store API (api/src/mappers.ts).
// Money is whole Kenyan shillings (KES), VAT inclusive.
export type ID = string;

export interface StoreTheme {
	primary: string; // hex
	accent: string; // hex
	surface: string; // hex (card/background tone)
	fontDisplay: string; // Google Font family name
	fontBody: string; // Google Font family name
	radius: 'sharp' | 'soft' | 'round';
}

export interface StoreInfo {
	name: string;
	tagline: string;
	currency: string;
	deliveryFee: number;
	freeDeliveryOver: number;
	vatRate: number;
	authMode: 'jwt' | 'basic';
	theme: StoreTheme;
}

export interface Category {
	id: ID;
	name: string;
	slug: string;
	sort: number;
}

export interface ProductImage {
	url: string;
	width: number;
	height: number;
	alt: string;
}

export interface ProductVariant {
	id: ID;
	label: string;
	priceDelta: number;
	stock: number;
}

export interface Product {
	id: ID;
	slug: string;
	categoryId: ID;
	name: string;
	brand: string;
	shortDescription: string;
	description: string;
	basePrice: number; // what the customer pays now (promo applied)
	listPrice: number; // regular price
	promoPrice: number | null;
	isPromo: boolean;
	currency: string;
	images: ProductImage[];
	imageKey: string;
	imageUrl: string | null;
	variants: ProductVariant[];
	stock: number;
	sku: string;
	tags: string[];
	rating: number;
	createdAt: string;
	updatedAt: string;
}

export interface CartItem {
	productId: ID;
	variantId: ID | null;
	quantity: number;
	priceSnapshot: number;
	nameSnapshot: string;
	imageSnapshot: string;
}

export interface Address {
	fullName: string;
	line1: string;
	line2?: string;
	city: string;
	region: string;
	postalCode: string;
	country: string;
	phone: string;
}

export interface Customer {
	id: ID;
	fullName: string;
	email: string;
	phone: string;
	smsOptIn?: boolean;
	isAdmin?: boolean;
	createdAt?: string;
}

export type OrderStatus = 'pending' | 'paid' | 'fulfilled' | 'cancelled';

export interface Order {
	id: ID;
	customer: Customer;
	items: CartItem[];
	shippingAddress: Address;
	billingAddress: Address;
	subtotal: number;
	shipping: number;
	tax: number;
	total: number;
	currency: string;
	status: OrderStatus;
	createdAt: string;
	idempotencyKey: string;
}

export interface PromoRun {
	id: ID;
	trigger: string;
	week: string;
	status: 'sent' | 'skipped' | 'failed';
	recipients: number;
	invalidNumbers: number;
	message: string;
	providerResponse: string;
	createdAt: string;
}

export interface PromoResult {
	runId: ID;
	week: string;
	status: PromoRun['status'];
	note: string;
	products: number;
	recipients: number;
	invalidNumbers: number;
	message: string;
	provider: unknown;
}
