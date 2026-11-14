import { error } from '@sveltejs/kit';
import { repository } from '$lib/repository';
// Importing the store wires the Authorization header into the repository.
import { auth } from '$lib/stores/auth.svelte';

export async function load({ params }) {
	if (!auth.signedIn) throw error(401, { message: 'Sign in to view this order.' });
	const order = await repository.getOrder(params.id);
	if (!order) throw error(404, { message: 'Order not found.' });
	return { order };
}
