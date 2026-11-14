import { repository } from '$lib/repository';
import { STORE_DEFAULTS } from '$lib/store';
import type { Category, StoreInfo } from '$lib/types';

export const ssr = false;
export const prerender = false;

// Store info and categories for the header and home page. The API is a
// separate Locci Function, so a failure here is shown as a banner rather than
// breaking navigation.
export const load = async (): Promise<{ store: StoreInfo; categories: Category[]; apiError: string | null }> => {
	try {
		const [store, categories] = await Promise.all([repository.getStore(), repository.listCategories()]);
		return { store, categories, apiError: null };
	} catch (e) {
		return {
			store: STORE_DEFAULTS,
			categories: [],
			apiError: e instanceof Error ? e.message : 'API unreachable'
		};
	}
};
