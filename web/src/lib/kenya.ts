// The 47 counties of Kenya, for the delivery address picker.
export const KENYA_COUNTIES = [
	'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay', 'Isiolo',
	'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale',
	'Laikipia', 'Lamu', 'Machakos', 'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa',
	"Murang'a", 'Nairobi', 'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya',
	'Taita-Taveta', 'Tana River', 'Tharaka-Nithi', 'Trans Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga',
	'Wajir', 'West Pokot'
] as const;

export const SORT_OPTIONS = [
	{ value: 'featured', label: 'Featured' },
	{ value: 'price_asc', label: 'Price: low to high' },
	{ value: 'price_desc', label: 'Price: high to low' },
	{ value: 'rating', label: 'Top rated' },
	{ value: 'name', label: 'Name A-Z' }
] as const;

export const ORDER_STATUSES = ['pending', 'paid', 'fulfilled', 'cancelled'] as const;

export function initials(name: string | undefined | null): string {
	return (name ?? '?')
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((w) => w[0]!.toUpperCase())
		.join('');
}
