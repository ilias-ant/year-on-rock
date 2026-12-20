/** The only server route: a stateless pass-through to theCrag's logbook API. Shared by Node and Workers. */
import { Hono } from 'hono';
import { fetchLogbookPage, jsonError, KEY_HEADER, parsePage } from './thecrag.ts';

/** Cloudflare's rate limiting binding; absent when running under Node locally. */
interface RateLimiter {
	limit(options: { key: string }): Promise<{ success: boolean }>;
}
export type Env = { IP_LIMITER?: RateLimiter; KEY_LIMITER?: RateLimiter };

export const app = new Hono<{ Bindings: Env }>();

const sha256 = async (text: string) =>
	[...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');

app.use('/api/*', async (c, next) => {
	// A custom header can't be sent cross-site without a CORS preflight, which we never grant.
	if (c.req.header('x-requested-with') !== 'year-on-rock') return jsonError(403, 'Missing request header.');
	// Belt and braces: browsers always label cross-origin requests with Origin.
	const origin = c.req.header('origin');
	if (origin && origin !== new URL(c.req.url).origin) return jsonError(403, 'Cross-origin requests are not allowed.');
	await next();
});

app.get('/api/thecrag/ascents', async (c) => {
	const key = c.req.header(KEY_HEADER)?.trim() ?? '';
	// Throttle per client IP and per key, so nobody can use this as a bulk proxy to theCrag.
	// The key is hashed first: the raw key never leaves this function except towards theCrag.
	const ip = c.req.header('cf-connecting-ip');
	if (ip && c.env?.IP_LIMITER && !(await c.env.IP_LIMITER.limit({ key: ip })).success)
		return jsonError(429, 'Too many requests. Wait a minute and try again.', { 'retry-after': '60' });
	if (key && c.env?.KEY_LIMITER && !(await c.env.KEY_LIMITER.limit({ key: await sha256(key) })).success)
		return jsonError(429, 'Too many requests for this key. Wait a minute and try again.', { 'retry-after': '60' });
	return fetchLogbookPage(key, parsePage(c.req.query('page')));
});

app.all('/api/*', () => jsonError(404, 'Not found.'));
