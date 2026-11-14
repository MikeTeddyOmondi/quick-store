import type { StoreTheme } from './types';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
	const clean = hex.replace('#', '');
	const full =
		clean.length === 3
			? clean
					.split('')
					.map((c) => c + c)
					.join('')
			: clean;
	const num = parseInt(full, 16);
	return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function isLightColor(hex: string): boolean {
	const { r, g, b } = hexToRgb(hex);
	const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
	return luminance > 150;
}

export function contrastForeground(hex: string): string {
	return isLightColor(hex) ? '#0a0a0a' : '#ffffff';
}

function radiusValue(radius: StoreTheme['radius']): string {
	switch (radius) {
		case 'sharp':
			return '0px';
		case 'round':
			return '18px';
		case 'soft':
		default:
			return '10px';
	}
}

export function themeTokens(theme: StoreTheme): Record<string, string> {
	const primaryForeground = contrastForeground(theme.primary);
	const accentForeground = contrastForeground(theme.accent);
	const surface = theme.surface;
	const surfaceForeground = contrastForeground(surface);

	return {
		'--brand-primary': theme.primary,
		'--brand-primary-foreground': primaryForeground,
		'--brand-accent': theme.accent,
		'--brand-accent-foreground': accentForeground,
		'--brand-surface': surface,
		'--font-display-family': `'${theme.fontDisplay}', ui-sans-serif, system-ui, sans-serif`,
		'--font-body': `'${theme.fontBody}', ui-sans-serif, system-ui, sans-serif`,

		'--radius': radiusValue(theme.radius),

		'--primary': theme.primary,
		'--primary-foreground': primaryForeground,
		'--accent': theme.accent,
		'--accent-foreground': accentForeground,
		'--background': surface,
		'--foreground': surfaceForeground,
		'--card': surface,
		'--card-foreground': surfaceForeground,
		'--popover': surface,
		'--popover-foreground': surfaceForeground,
		'--ring': theme.primary,
		'--border': isLightColor(surface) ? 'oklch(0.922 0 0)' : 'oklch(0.27 0 0)',
		'--input': isLightColor(surface) ? 'oklch(0.922 0 0)' : 'oklch(0.32 0 0)',
		'--muted': isLightColor(surface) ? 'oklch(0.965 0 0)' : 'oklch(0.21 0 0)',
		'--muted-foreground': isLightColor(surface) ? 'oklch(0.556 0 0)' : 'oklch(0.708 0 0)',
		'--secondary': isLightColor(surface) ? 'oklch(0.965 0 0)' : 'oklch(0.21 0 0)',
		'--secondary-foreground': surfaceForeground
	};
}

export function themeStyle(theme: StoreTheme): string {
	return Object.entries(themeTokens(theme))
		.map(([key, value]) => `${key}: ${value};`)
		.join('');
}

export function themeFontHref(theme: StoreTheme): string {
	const families: string[] = [];
	if (theme.fontDisplay !== theme.fontBody) {
		families.push(`${theme.fontDisplay.replace(/ /g, '+')}:wght@400;500;600;700`);
	}
	families.push(`${theme.fontBody.replace(/ /g, '+')}:wght@400;500;600;700`);
	return `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&')}&display=swap`;
}