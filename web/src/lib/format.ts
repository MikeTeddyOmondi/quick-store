// KES with grouping, e.g. "KES 34,999". Whole shillings.
export function formatMoney(amount: number, currency = 'KES'): string {
	const n = Math.round(amount);
	return `${currency} ${n.toLocaleString('en-KE')}`;
}

export function formatDate(iso: string): string {
	return new Date(iso).toLocaleDateString('en-KE', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function formatDateTime(iso: string): string {
	return new Date(iso).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatRating(rating: number): string {
	return rating.toFixed(1);
}
