/**
 * theCrag Logbook Read API pass-through. The visitor's own supporter key arrives in a header, is
 * forwarded to one fixed theCrag endpoint for one page, and is never stored or logged. The browser
 * paces the pages (one a second) and normalises them, dropping notes before anything is saved.
 * Success bodies are streamed through untouched, so a Worker spends almost no CPU on them.
 */
export const THECRAG_LOGBOOK = 'https://www.thecrag.com/api/logbook/ascents';
export const MAX_PAGES = 200;
export const KEY_HEADER = 'x-thecrag-key';

/** Fixed, user-facing messages. Response bodies are never echoed: they can contain the key. */
export function advice(status: number, label: string | null): string {
	if (status === 401 || label === 'invalid-api-key' || label === 'missing-api-key')
		return 'theCrag rejected this API key. Check you copied the whole Logbook Read key.';
	if (status === 403 || label === 'insufficient-api-permissions')
		return 'theCrag denied logbook access for this key. Use a supporter Logbook Read key, or upload your CSV export instead.';
	if (status === 429 || (label != null && /quota|limit|usage|rate|throttl/.test(label)))
		return "This key has hit theCrag's usage limit. Wait for it to reset and try again.";
	return `theCrag API request failed (HTTP ${status}). Try again later.`;
}

/** theCrag `errorLabel` codes look like `invalid-api-key`; keep only that shape, never the key. */
export function safeLabel(body: unknown, key: string): string | null {
	const raw = (body as { errorLabel?: unknown } | null)?.errorLabel;
	if (typeof raw !== 'string') return null;
	const label = raw.trim().toLowerCase();
	if (label.length > 60 || !/^[a-z]+(?:-[a-z]+)*$/.test(label)) return null;
	return key && (label.includes(key.toLowerCase()) || key.toLowerCase().includes(label)) ? null : label;
}

/** Keys are opaque tokens; refuse anything that could smuggle extra header content. */
export const validKey = (key: string) => /^[\x21-\x7e]{8,200}$/.test(key);

export async function fetchLogbookPage(key: string, page: number, fetcher: typeof fetch = fetch): Promise<Response> {
	const json = (status: number, error: string) =>
		new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
	if (!validKey(key)) return json(400, 'Paste your theCrag Logbook Read API key.');
	if (!Number.isInteger(page) || page < 1 || page > MAX_PAGES) return json(400, 'Bad page number.');
	const url = new URL(THECRAG_LOGBOOK);
	url.searchParams.set('page', String(page));
	let res: Response;
	try {
		res = await fetcher(url, { headers: { Accept: 'application/json', 'X-CData-Key': `key=${key}` } });
	} catch {
		return json(502, 'Could not reach theCrag. Check your connection and try again.');
	}
	if (!res.ok) {
		const body: unknown = await res.json().catch(() => null);
		// A rejected key is the visitor's to fix (4xx); anything else is theCrag's side (502).
		const status = res.status >= 400 && res.status < 500 ? res.status : 502;
		return json(status, advice(res.status, safeLabel(body, key)));
	}
	return new Response(res.body, {
		status: 200,
		headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
	});
}
