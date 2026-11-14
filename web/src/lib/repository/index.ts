import { env } from '$env/dynamic/public';
import { HttpRepository } from './http';

/**
 * PUBLIC_API_BASE_URL is the Locci Functions invoke URL of the API, e.g.
 *   https://functions.locci.cloud/invoke/proj_xxx/quick-store-api
 * Locally: http://localhost:8788 (locci-functions dev).
 */
export const API_BASE_URL = (env.PUBLIC_API_BASE_URL || 'http://localhost:8788').replace(/\/+$/, '');

export const repository = new HttpRepository(API_BASE_URL);

export { ApiError } from './http';
export type { ProductPage, ProductQuery } from './repository';
