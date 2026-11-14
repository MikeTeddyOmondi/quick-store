import { error } from '@sveltejs/kit';
import { repository } from '$lib/repository';

export async function load({ params }) {
	const product = await repository.getProduct(params.id);
	if (!product) throw error(404, { message: 'Product not found.' });
	return { product };
}
