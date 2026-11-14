import type { Address } from './types';
import { z } from 'zod';

// Kenyan mobile: 07XXXXXXXX, 01XXXXXXXX, 7XXXXXXXX, +2547XXXXXXXX, 2541XXXXXXXX ...
export const kePhone = z
	.string()
	.trim()
	.refine((v) => /^(?:\+?254|0)?[17]\d{8}$/.test(v.replace(/[\s-]/g, '')), 'Enter a Kenyan mobile number, e.g. 0712 345 678');

export const addressSchema = z.object({
	fullName: z.string().trim().min(2, 'Name is too short'),
	line1: z.string().trim().min(2, 'Street / building is required'),
	line2: z.string().optional(),
	city: z.string().trim().min(2, 'Town is required'),
	region: z.string().trim().min(2, 'County is required'),
	postalCode: z.string().optional().default(''),
	country: z.string().default('KE'),
	phone: kePhone
});

export const registerSchema = z.object({
	name: z.string().trim().min(2, 'Name is too short'),
	email: z.email('Enter a valid email address'),
	phone: kePhone,
	password: z.string().min(6, 'At least 6 characters'),
	smsOptIn: z.boolean()
});

export type FieldErrors = Record<string, string | undefined>;

export function collectErrors(error: z.ZodError): FieldErrors {
	const out: FieldErrors = {};
	for (const issue of error.issues) {
		const path = issue.path.join('.');
		if (!out[path]) out[path] = issue.message;
	}
	return out;
}

export function validate<T>(schema: z.ZodType<T>, value: unknown): { ok: true; value: T } | { ok: false; errors: FieldErrors } {
	const r = schema.safeParse(value);
	return r.success ? { ok: true, value: r.data } : { ok: false, errors: collectErrors(r.error) };
}

export type AddressForm = Address;
