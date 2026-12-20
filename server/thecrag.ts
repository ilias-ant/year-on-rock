/**
 * theCrag Logbook Read API client (supporter key). Only ever called when the owner presses
 * Sync: never on a schedule, never against the website, never downloading exports.
 */
import { fromApiAscent, profileFromApi } from '../src/shared/normalize.ts';
import type { Ascent, Profile } from '../src/shared/types.ts';

const BASE = 'https://www.thecrag.com/api/logbook/ascents';
const MAX_PAGES = 200;

/** Fixed, owner-facing messages. Response bodies are never echoed: they can contain the key. */
function advice(status: number, label: string | null): string {
	if (status === 401 || label === 'invalid-api-key' || label === 'missing-api-key')
		return 'theCrag rejected THECRAG_API_KEY. Check the key in .env and restart the server.';
	if (status === 403 || label === 'insufficient-api-permissions')
		return 'theCrag denied logbook access for this key. Use a supporter Logbook Read key, or import your CSV export instead.';
	if (status === 429 || (label != null && /quota|limit|usage|rate|throttl/.test(label)))
		return "This key has hit theCrag's usage limit. Wait for it to reset and try again.";
	return `theCrag API request failed (HTTP ${status}). Try again later.`;
}

/** theCrag `errorLabel` codes look like `invalid-api-key`; keep only that shape. */
function safeLabel(body: unknown, key: string): string | null {
	const raw = (body as { errorLabel?: unknown } | null)?.errorLabel;
	if (typeof raw !== 'string') return null;
	const label = raw.trim().toLowerCase();
	if (label.length > 60 || !/^[a-z]+(?:-[a-z]+)*$/.test(label)) return null;
	return key && (label.includes(key.toLowerCase()) || key.toLowerCase().includes(label)) ? null : label;
}

export async function fetchLogbook(apiKey: string): Promise<{ profile: Profile | null; ascents: Ascent[] }> {
	const ascents: Ascent[] = [];
	let profile: Profile | null = null;
	for (let page = 1; page <= MAX_PAGES; page++) {
		const url = new URL(BASE);
		url.searchParams.set('page', String(page));
		const res = await fetch(url, {
			headers: { Accept: 'application/json', 'X-CData-Key': `key=${apiKey}` }
		}).catch(() => {
			throw new Error('Could not reach theCrag. Check your connection and try again.');
		});
		if (!res.ok) {
			const body: unknown = await res.json().catch(() => null);
			throw new Error(advice(res.status, safeLabel(body, apiKey)));
		}
		const json = (await res.json().catch(() => {
			throw new Error('theCrag returned an unreadable response. Try again later.');
		})) as { data?: { account?: unknown; ascents?: unknown[]; numberAscents?: number; perPage?: number } };
		const data = json.data;
		if (data?.account && !profile) profile = profileFromApi(data.account);
		const batch = data?.ascents ?? [];
		for (const raw of batch) {
			const a = fromApiAscent(raw);
			if (a) ascents.push(a);
		}
		const perPage = data?.perPage ?? 250;
		const total = data?.numberAscents ?? 0;
		if (batch.length === 0 || page * perPage >= total) break;
		// Be gentle: one page a second.
		await new Promise((r) => setTimeout(r, 1000));
	}
	return { profile, ascents };
}
