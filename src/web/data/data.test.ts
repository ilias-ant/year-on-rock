// @vitest-environment happy-dom
import '../../test/dom.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLogbook, loadLogbook, saveLogbook } from './db.ts';
import { clearAll, forgetKey, importCsv, loadDemo, openLogbook, savedKey, syncFromTheCrag } from './sources.ts';

const KEY_STORAGE = 'year-on-rock:thecrag-key';
const HINT = 'year-on-rock:has-logbook';
const CSV_HEADER = 'Ascent ID,Route ID,Route Name,Ascent Date,Ascent Type,Route Grade,Route Gear Style,Crag Name';
const csvFile = (name: string, rows: string[]) => new File([[CSV_HEADER, ...rows].join('\n')], name, { type: 'text/csv' });

/** One raw theCrag API ascent. */
const raw = (id: number) => ({
	id,
	date: '2026-04-01',
	tick: { name: 'Onsight' },
	route: { id: 100 + id, name: `Route ${id}`, grade: '6a' }
});
const page = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200 });

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('IndexedDB store', () => {
	it('saves, loads, replaces, and clears one logbook', async () => {
		expect(await loadLogbook()).toBeNull();
		await saveLogbook({ source: 'demo', syncedAt: 'now', profile: null, ascents: [] });
		expect((await loadLogbook())?.source).toBe('demo');
		await clearLogbook();
		expect(await loadLogbook()).toBeNull();
	});

	it('reports a blocked database and failed requests', async () => {
		const open = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
			const req = {} as IDBOpenDBRequest;
			queueMicrotask(() => req.onerror?.(new Event('error')));
			return req;
		});
		await expect(loadLogbook()).rejects.toThrow('blocked local storage');
		open.mockRestore();

		const get = vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementationOnce(() => {
			const req = {} as IDBRequest;
			queueMicrotask(() => req.onerror?.(new Event('error')));
			return req;
		});
		await expect(loadLogbook()).rejects.toThrow('Could not use local storage');
		get.mockRestore();
	});
});

describe('logbook sources', () => {
	it('sets the returning-visitor hint only while a logbook has ascents', async () => {
		expect(await openLogbook()).toBeNull();
		expect(localStorage.getItem(HINT)).toBeNull();
		await loadDemo();
		expect((await openLogbook())?.source).toBe('demo');
		expect(localStorage.getItem(HINT)).toBe('1');
		await clearAll();
		await openLogbook();
		expect(localStorage.getItem(HINT)).toBeNull();
	});

	it('imports a CSV, naming the climber from the file name unless a synced profile exists', async () => {
		await importCsv(csvFile('JANE_DOE-logbook-2026-12-20.csv', ['1,2,Goat Roof,2026-04-01,Onsight,6a,Sport,Sunny Wall']));
		const book = (await loadLogbook())!;
		expect(book.source).toBe('csv');
		expect(book.profile?.name).toBe('Jane Doe');
		expect(book.ascents).toHaveLength(1);

		const profile = { name: 'Synced Name', login: 'synced', avatar: null, country: null };
		await saveLogbook({ ...book, source: 'api', profile });
		await importCsv(csvFile('renamed.csv', ['1,2,Goat Roof,2026-04-01,Onsight,6a,Sport,Sunny Wall']));
		expect((await loadLogbook())?.profile).toEqual(profile);
	});

	it('imports an 8a.nu export as its own source', async () => {
		const file = new File(['route_boulder,name,date,difficulty,type\nROUTE,Goat Roof,2026-04-01 12:00:00,7a,os'], 'data.csv');
		await importCsv(file);
		expect(await loadLogbook()).toMatchObject({ source: '8a', profile: null, ascents: [{ kind: 'onsight' }] });
	});

	it('forgets a remembered key when clearing', async () => {
		localStorage.setItem(KEY_STORAGE, 'secret-key-123');
		expect(savedKey()).toBe('secret-key-123');
		forgetKey();
		expect(savedKey()).toBeNull();
		localStorage.setItem(KEY_STORAGE, 'secret-key-123');
		await clearAll();
		expect(savedKey()).toBeNull();
	});
});

describe('syncFromTheCrag', () => {
	it('explains a key that cannot be one, without sending it', async () => {
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		await expect(syncFromTheCrag('abcde', false)).rejects.toThrow("isn't valid");
		expect(fetch).not.toHaveBeenCalled();
	});

	it('reads every page a second apart, keeps the profile, and remembers the key only when asked', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout'] });
		const fetch = vi
			.fn()
			.mockResolvedValueOnce(page({ account: { name: 'Jane Doe' }, ascents: [raw(1), { junk: true }], numberAscents: 3, perPage: 2 }))
			.mockResolvedValueOnce(page({ account: { name: 'Ignored' }, ascents: [raw(2), raw(3)], numberAscents: 3, perPage: 2 }));
		vi.stubGlobal('fetch', fetch);
		const progress = vi.fn();
		const done = syncFromTheCrag('secret-key-123', true, progress);
		await vi.advanceTimersByTimeAsync(1000);
		await done;
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(fetch.mock.calls[1][0]).toBe('/api/thecrag/ascents?page=2');
		expect(fetch.mock.calls[0][1].headers).toEqual({ 'x-requested-with': 'year-on-rock', 'x-thecrag-key': 'secret-key-123' });
		expect(progress).toHaveBeenLastCalledWith(3, 3);
		const book = (await loadLogbook())!;
		expect(book).toMatchObject({ source: 'api', profile: { name: 'Jane Doe' } });
		expect(book.ascents).toHaveLength(3);
		expect(savedKey()).toBe('secret-key-123');
	});

	it('stops on an empty page, works without totals or progress, and forgets the key when not remembering', async () => {
		localStorage.setItem(KEY_STORAGE, 'old-key-123');
		vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(page({ ascents: [raw(1)] })));
		await syncFromTheCrag('secret-key-123', false);
		expect((await loadLogbook())?.profile).toBeNull();
		expect(savedKey()).toBeNull();
	});

	it('stops at the page cap', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout'] });
		const fetch = vi.fn(async () => page({ ascents: [raw(1)], numberAscents: 1e9, perPage: 1 }));
		vi.stubGlobal('fetch', fetch);
		const done = syncFromTheCrag('secret-key-123', false);
		await vi.advanceTimersByTimeAsync(200_000);
		await done;
		expect(fetch).toHaveBeenCalledTimes(200);
	});

	it('turns failures into plain messages, and saves nothing', async () => {
		const fails = async (response: Response | Error, message: string) => {
			vi.stubGlobal(
				'fetch',
				vi.fn(async () => (response instanceof Error ? Promise.reject(response) : response))
			);
			await expect(syncFromTheCrag('secret-key-123', true)).rejects.toThrow(message);
		};
		await fails(new Error('offline'), 'Could not reach the app server');
		await fails(
			new Response(JSON.stringify({ error: 'theCrag rejected this API key.' }), { status: 401 }),
			'theCrag rejected this API key.'
		);
		await fails(new Response('not json', { status: 500 }), 'Sync failed (HTTP 500).');
		await fails(new Response('not json', { status: 200 }), 'unreadable response');
		await fails(page({ ascents: [] }), 'no ascents for this key');
		await fails(page({}), 'no ascents for this key');
		expect(await loadLogbook()).toBeNull();
		expect(savedKey()).toBeNull();
	});
});
