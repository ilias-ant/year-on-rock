import { describe, expect, it, vi } from 'vitest';
import { app } from './app.ts';
import { fetchLogbookPage, THECRAG_LOGBOOK } from './thecrag.ts';

const KEY = 'abcDEF123456key';
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe('theCrag pass-through', () => {
	it('forwards one page to the fixed endpoint with the key header, body untouched', async () => {
		const fetcher = vi.fn(async () => ok({ data: { ascents: [{ id: 1, privateMarkdown: 'x' }] } }));
		const res = await fetchLogbookPage(KEY, 3, fetcher as unknown as typeof fetch);
		expect(res.status).toBe(200);
		expect(res.headers.get('cache-control')).toBe('no-store');
		const [url, init] = fetcher.mock.calls[0] as unknown as [URL, RequestInit];
		expect(url.toString()).toBe(`${THECRAG_LOGBOOK}?page=3`);
		expect((init.headers as Record<string, string>)['X-CData-Key']).toBe(`key=${KEY}`);
		expect(await res.json()).toEqual({ data: { ascents: [{ id: 1, privateMarkdown: 'x' }] } });
	});

	it('refuses bad keys and pages without calling theCrag', async () => {
		const fetcher = vi.fn();
		for (const [key, page] of [['', 1], ['short', 1], [`${KEY}\r\nX-Evil: 1`, 1], [KEY, 0], [KEY, 201], [KEY, 1.5]] as const) {
			const res = await fetchLogbookPage(key, page, fetcher as unknown as typeof fetch);
			expect(res.status).toBe(400);
		}
		expect(fetcher).not.toHaveBeenCalled();
	});

	it('maps refusals to fixed advice and never echoes the response or key', async () => {
		const body = { errorLabel: 'invalid-api-key', message: `bad key ${KEY}` };
		const res = await fetchLogbookPage(KEY, 1, (async () => new Response(JSON.stringify(body), { status: 400 })) as unknown as typeof fetch);
		expect(res.status).toBe(400);
		const text = await res.text();
		expect(text).toContain('rejected this API key');
		expect(text).not.toContain(KEY);
		const quota = await fetchLogbookPage(KEY, 1, (async () => new Response('{"errorLabel":"usage-limit-exceeded"}', { status: 400 })) as unknown as typeof fetch);
		expect(await quota.text()).toContain('usage limit');
		const down = await fetchLogbookPage(KEY, 1, (async () => new Response('oops', { status: 503 })) as unknown as typeof fetch);
		expect(down.status).toBe(502);
		const offline = await fetchLogbookPage(KEY, 1, (async () => {
			throw new Error(`connect failed for ${KEY}`);
		}) as unknown as typeof fetch);
		expect(offline.status).toBe(502);
		expect(await offline.text()).not.toContain(KEY);
	});

	it('only answers requests carrying the app header', async () => {
		expect((await app.request('/api/thecrag/ascents?page=1', { headers: { 'x-thecrag-key': KEY } })).status).toBe(403);
		expect((await app.request('/api/thecrag/ascents?page=1', { headers: { 'x-requested-with': 'year-on-rock' } })).status).toBe(400);
		expect((await app.request('/api/anything-else', { headers: { 'x-requested-with': 'year-on-rock' } })).status).toBe(404);
	});
});
