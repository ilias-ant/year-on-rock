/**
 * Every way a logbook gets into this browser: theCrag API (via the pass-through), a theCrag or
 * 8a.nu CSV export, or demo.
 * The parsers load on first use, so the landing page doesn't download them.
 */
import { validKey, WRONG_KEY } from '../../shared/apiKey.ts';
import type { Ascent, Logbook, Profile } from '../../shared/types.ts';
import { clearLogbook, loadLogbook, saveLogbook } from './db.ts';

const KEY_STORAGE = 'year-on-rock:thecrag-key';
const PAGE_GAP_MS = 1000;

export const savedKey = () => localStorage.getItem(KEY_STORAGE);
export const forgetKey = () => localStorage.removeItem(KEY_STORAGE);

/** Lets the page's head script skip the landing page for returning visitors, before any JS loads. */
const HINT_STORAGE = 'year-on-rock:has-logbook';

export async function openLogbook(): Promise<Logbook | null> {
	const book = await loadLogbook();
	if (book?.ascents.length) localStorage.setItem(HINT_STORAGE, '1');
	else localStorage.removeItem(HINT_STORAGE);
	return book;
}

export async function importCsv(file: File): Promise<void> {
	const { parseCsvLogbook, profileFromCsvFileName } = await import('../../shared/csv.ts');
	const { source, ascents } = parseCsvLogbook(await file.text());
	const previous = await loadLogbook();
	// A CSV has no profile. Keep one synced from theCrag (never the demo's), else read the name
	// theCrag puts in the export's file name.
	const profile = previous?.source === 'api' ? previous.profile : profileFromCsvFileName(file.name);
	await saveLogbook({ source, syncedAt: new Date().toISOString(), profile, ascents });
}

export const loadDemo = async () => saveLogbook((await import('../../shared/demo.ts')).demoLogbook());

export async function clearAll(): Promise<void> {
	forgetKey();
	await clearLogbook();
}

type Page = { data?: { account?: unknown; ascents?: unknown[]; numberAscents?: number; perPage?: number } };

/**
 * Read the whole logbook, one page a second. Each page is normalised as it arrives, so ascent
 * notes (`markdown`, `privateMarkdown`) are dropped before anything is kept.
 */
export async function syncFromTheCrag(key: string, remember: boolean, onProgress?: (done: number, total: number) => void): Promise<void> {
	// A key that can't be one is never sent.
	if (!validKey(key)) throw new Error(WRONG_KEY);
	const { fromApiAscent, profileFromApi } = await import('../../shared/normalize.ts');
	const ascents: Ascent[] = [];
	let profile: Profile | null = null;
	for (let page = 1; ; page++) {
		if (page > 1) await new Promise((r) => setTimeout(r, PAGE_GAP_MS));
		const res = await fetch(`/api/thecrag/ascents?page=${page}`, {
			headers: { 'x-requested-with': 'year-on-rock', 'x-thecrag-key': key }
		}).catch(() => {
			throw new Error('Could not reach the app server. Check your connection and try again.');
		});
		if (!res.ok) {
			const body = (await res.json().catch(() => null)) as { error?: string } | null;
			throw new Error(body?.error ?? `Sync failed (HTTP ${res.status}).`);
		}
		const data = ((await res.json().catch(() => null)) as Page | null)?.data;
		if (!data) throw new Error('theCrag returned an unreadable response. Try again later.');
		if (data.account && !profile) profile = profileFromApi(data.account);
		const batch = data.ascents ?? [];
		for (const raw of batch) {
			const a = fromApiAscent(raw);
			if (a) ascents.push(a);
		}
		const total = data.numberAscents ?? ascents.length;
		onProgress?.(ascents.length, total);
		if (batch.length === 0 || page * (data.perPage ?? 250) >= total || page >= 200) break;
	}
	if (!ascents.length) throw new Error('theCrag returned no ascents for this key.');
	await saveLogbook({ source: 'api', syncedAt: new Date().toISOString(), profile, ascents });
	if (remember) localStorage.setItem(KEY_STORAGE, key);
	else forgetKey();
}
