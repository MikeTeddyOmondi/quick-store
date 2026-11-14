import type { Product } from '../types';

export interface ProductQuery {
	category?: string | null; // category slug
	search?: string | null;
	promo?: boolean;
	sort?: 'featured' | 'price_asc' | 'price_desc' | 'name' | 'rating';
	page?: number;
	limit?: number;
}

export interface ProductPage {
	items: Product[];
	total: number;
	page: number;
	limit: number;
}
