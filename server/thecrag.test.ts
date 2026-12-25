import { describe, expect, it, vi } from 'vitest';
import { app } from './app.ts';
import { WRONG_KEY } from '../src/shared/apiKey.ts';
import { fetchLogbookPage, parsePage, safeLabel, THECRAG_LOGBOOK } from './thecrag.ts';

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
		expect(await (await fetchLogbookPage('short', 1, fetcher as unknown as typeof fetch)).json()).toEqual({ error: WRONG_KEY });
		expect(fetcher).not.toHaveBeenCalled();
	});

	it('maps refusals to fixed advice and never echoes the response or key', async () => {
		const body = { errorLabel: 'invalid-api-key', message: `bad key ${KEY}` };
		const res = await fetchLogbookPage(KEY, 1, (async () => new Response(JSON.stringify(body), { status: 400 })) as unknown as typeof fetch);
		expect(res.status).toBe(400);
		const text = await res.text();
		expect(text).toContain("isn't valid");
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

	it('explains denied access, and drops labels that are malformed or could carry the key', async () => {
		const respond = (status: number, body: unknown) =>
			fetchLogbookPage(KEY, 1, (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch);
		expect(await (await respond(403, {})).text()).toContain('denied logbook access');
		expect(await (await respond(400, { errorLabel: 'insufficient-api-permissions' })).text()).toContain('denied logbook access');
		expect(safeLabel({ errorLabel: 'Not A Label!' }, KEY)).toBeNull();
		expect(safeLabel({ errorLabel: 'a'.repeat(61) }, KEY)).toBeNull();
		expect(safeLabel({ errorLabel: 'abc' }, 'xxabcxx')).toBeNull();
		expect(safeLabel({ errorLabel: 'quota-exceeded' }, '')).toBe('quota-exceeded');
		expect(safeLabel(null, KEY)).toBeNull();
		expect(await (await respond(418, {})).text()).toContain('HTTP 418');
	});

	it('only answers requests carrying the app header', async () => {
		expect((await app.request('/api/thecrag/ascents?page=1', { headers: { 'x-thecrag-key': KEY } })).status).toBe(403);
		expect((await app.request('/api/thecrag/ascents?page=1', { headers: { 'x-requested-with': 'year-on-rock' } })).status).toBe(400);
		expect((await app.request('/api/anything-else', { headers: { 'x-requested-with': 'year-on-rock' } })).status).toBe(404);
	});

	it('accepts only plain decimal page numbers', () => {
		expect([parsePage('1'), parsePage('42'), parsePage('200')]).toEqual([1, 42, 200]);
		for (const bad of ['0', '01', '1e2', '0x10', ' 1', '1.0', '-1', '1000', '', undefined]) expect(parsePage(bad)).toBeNaN();
	});

	it('refuses cross-origin requests even with the header', async () => {
		const res = await app.request('http://app.test/api/thecrag/ascents?page=1', {
			headers: { 'x-requested-with': 'year-on-rock', 'x-thecrag-key': KEY, origin: 'https://evil.example' }
		});
		expect(res.status).toBe(403);
	});

	it('rate-limits per IP and per hashed key before contacting theCrag', async () => {
		const seen: string[] = [];
		const limiter = (allow: boolean) => ({ limit: async ({ key }: { key: string }) => (seen.push(key), { success: allow }) });
		const headers = { 'x-requested-with': 'year-on-rock', 'x-thecrag-key': KEY, 'cf-connecting-ip': '203.0.113.7' };
		const blockedIp = await app.request('/api/thecrag/ascents?page=1', { headers }, { IP_LIMITER: limiter(false), KEY_LIMITER: limiter(true) });
		expect(blockedIp.status).toBe(429);
		expect(blockedIp.headers.get('retry-after')).toBe('60');
		const blockedKey = await app.request('/api/thecrag/ascents?page=1', { headers }, { IP_LIMITER: limiter(true), KEY_LIMITER: limiter(false) });
		expect(blockedKey.status).toBe(429);
		expect(seen).toContain('203.0.113.7');
		expect(seen.some((k) => /^[0-9a-f]{64}$/.test(k))).toBe(true);
		expect(seen.join()).not.toContain(KEY);
	});

	it('sends hardening headers and never passes upstream headers through', async () => {
		const upstream = new Response('{"data":{}}', { status: 200, headers: { 'set-cookie': 'session=1', 'x-upstream': 'y' } });
		const res = await fetchLogbookPage(KEY, 1, (async () => upstream) as unknown as typeof fetch);
		expect(res.headers.get('x-content-type-options')).toBe('nosniff');
		expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
		expect(res.headers.get('set-cookie')).toBeNull();
		expect(res.headers.get('x-upstream')).toBeNull();
	});
});
