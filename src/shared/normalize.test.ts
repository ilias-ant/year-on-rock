import { describe, expect, it } from 'vitest';
import { MAX_CSV_BYTES, parseCsvLogbook, profileFromCsvFileName } from './csv.ts';
import { gradeScore } from './grades.ts';
import { calendarDay, fromApiAscent, fromCsvRow, heightMetres, profileFromApi, splitPartners } from './normalize.ts';

/** The smallest API ascent the mapper accepts; spread overrides on top. */
const apiAscent = (over: Record<string, unknown> = {}, route: Record<string, unknown> = {}) => ({
	id: 1,
	date: '2026-03-01',
	route: { id: 9, name: 'Lizard Arete', ...route },
	...over
});

describe('calendarDay', () => {
	it('rejects year zero, non-dates, and non-strings', () => {
		expect(calendarDay('0000-01-01')).toBeNull();
		expect(calendarDay('yesterday')).toBeNull();
		expect(calendarDay(null)).toBeNull();
		expect(calendarDay({})).toBeNull();
	});
});

describe('heightMetres', () => {
	it('reads every shape theCrag uses', () => {
		expect(heightMetres(12)).toBe(12);
		expect(heightMetres('15')).toBe(15);
		expect(heightMetres('50ft')).toBeCloseTo(15.24);
		expect(heightMetres([20, null])).toBe(20);
		expect(heightMetres({ value: 10, unit: 'ft' })).toBeCloseTo(3.048);
		expect(heightMetres({ value: '30' })).toBe(30);
	});

	it('gives nothing for missing, zero, negative, or unreadable heights', () => {
		expect(heightMetres(null)).toBeNull();
		expect(heightMetres(0)).toBeNull();
		expect(heightMetres([-5, 'm'])).toBeNull();
		expect(heightMetres(['', 'm'])).toBeNull();
		expect(heightMetres(['tall', 'm'])).toBeNull();
		expect(heightMetres('tall')).toBeNull();
		expect(heightMetres(true)).toBeNull();
	});
});

describe('splitPartners', () => {
	it('accepts arrays and every separator, skipping blanks', () => {
		expect(splitPartners(['@alex', '', null, 'Mira'])).toEqual(['alex', 'Mira']);
		expect(splitPartners('Alex; Mira & Sam and Jo')).toEqual(['Alex', 'Mira', 'Sam', 'Jo']);
		expect(splitPartners(null)).toEqual([]);
	});
});

describe('fromApiAscent', () => {
	it('drops ascents missing an id, a route, a name, or a real date', () => {
		expect(fromApiAscent(null)).toBeNull();
		expect(fromApiAscent([])).toBeNull();
		expect(fromApiAscent({ ...apiAscent(), id: undefined })).toBeNull();
		expect(fromApiAscent({ ...apiAscent(), route: null })).toBeNull();
		expect(fromApiAscent(apiAscent({}, { id: null }))).toBeNull();
		expect(fromApiAscent(apiAscent({}, { name: '   ' }))).toBeNull();
		expect(fromApiAscent(apiAscent({ date: '2019-02-29' }))).toBeNull();
	});

	it('fills gaps from fallbacks: tick label, ascent style, CPR grade, and route height', () => {
		const a = fromApiAscent(
			apiAscent(
				{ tick: { label: 'Onsight' }, climbedGearStyle: 'Trad', cpr: { base: { grade: '6a' } }, numberAttempts: 0 },
				{ height: '30m' }
			)
		)!;
		expect(a.tick).toBe('Onsight');
		expect(a.kind).toBe('onsight');
		expect(a.route.style).toBe('Trad');
		expect(a.route.discipline).toBe('trad');
		expect(a.route.grade).toBe('6a');
		expect(a.route.score).toBe(197);
		expect(a.route.heightM).toBe(30);
		expect(a.tries).toBeNull();
		expect(a.route.url).toBe('https://www.thecrag.com/en/climbing/route/9');
		expect(a.crag).toBeNull();
		expect(a.route.tags).toEqual([]);
	});

	it("uses the ascent's own score only when it graded the same text", () => {
		const same = fromApiAscent(apiAscent({ grade: '7A', gradeScore: 333 }, { grade: '7a' }))!;
		expect(same.route.score).toBe(333);
		const other = fromApiAscent(apiAscent({ grade: '6c', gradeScore: 260 }, { grade: '7a' }))!;
		expect(other.route.score).toBe(gradeScore('7a'));
	});

	it("falls back to CPR's internal grade for systems it can't read", () => {
		const a = fromApiAscent(apiAscent({ cpr: { base: { internalGrade: 300 } } }, { grade: 'E1 5b' }))!;
		expect(a.route.score).toBe(300);
	});

	it('uses the parent area as the crag when there is no top-level crag, without a sector', () => {
		const a = fromApiAscent(apiAscent({}, { ancestors: { parent: { id: 6, name: 'The Cave', geometry: { coordinates: [23.7, 38] } } } }))!;
		expect(a.crag).toEqual({ id: '6', name: 'The Cave', url: 'https://www.thecrag.com/en/climbing/area/6', lat: 38, lon: 23.7 });
		expect(a.sector).toBeNull();
	});

	it('skips nameless areas, keeps id-less ones without a link, and drops impossible coordinates', () => {
		const a = fromApiAscent(apiAscent({}, { ancestors: { TLC: { id: 1 }, parent: { name: 'Far Side', geometry: [200, 10] } } }))!;
		expect(a.crag).toEqual({ id: null, name: 'Far Side', url: null, lat: null, lon: null });
	});

	it('ignores malformed tag trees', () => {
		expect(fromApiAscent(apiAscent({}, { tags: 'Limestone' }))!.route.tags).toEqual([]);
		expect(fromApiAscent(apiAscent({}, { tags: { 'Rock type': 'Limestone' } }))!.route.tags).toEqual([]);
		expect(fromApiAscent(apiAscent({}, { tags: { 'Rock type': { x: { name: '' } } } }))!.route.tags).toEqual([]);
	});
});

describe('profileFromApi', () => {
	it('builds an avatar URL from a hash and keeps the profile fields', () => {
		expect(profileFromApi({ name: 'Jane Doe', login: 'jane', country: 'Atlantis', avatar: { hashID: 'abcdef12' } })).toEqual({
			name: 'Jane Doe',
			login: 'jane',
			avatar: 'https://image.thecrag.com/200x200/ab/cd/abcdef12',
			country: 'Atlantis'
		});
	});

	it('only ever keeps https avatars', () => {
		expect(profileFromApi({ avatar: '//image.thecrag.com/x.png' })?.avatar).toBe('https://image.thecrag.com/x.png');
		expect(profileFromApi({ avatar: 'https://image.thecrag.com/x.png' })?.avatar).toBe('https://image.thecrag.com/x.png');
		expect(profileFromApi({ avatar: 'http://example.com/x.png' })?.avatar).toBeNull();
		expect(profileFromApi({ avatar: 'javascript:alert(1)' })?.avatar).toBeNull();
		expect(profileFromApi({ avatar: { hashID: 'ab' } })?.avatar).toBeNull();
		expect(profileFromApi({})).toEqual({ name: null, login: null, avatar: null, country: null });
	});

	it('gives no profile for a missing account', () => {
		expect(profileFromApi(null)).toBeNull();
		expect(profileFromApi('jane')).toBeNull();
	});
});

describe('fromCsvRow', () => {
	const row = (over: Record<string, string>) => ({
		'Ascent ID': '1',
		'Route ID': '2',
		'Route Name': 'Goat Roof',
		'Ascent Date': '2026-04-01',
		...over
	});

	it('falls back to the ascent style, and has no crag when the row names none', () => {
		const a = fromCsvRow(row({ 'Ascent Gear Style': 'Boulder' }))!;
		expect(a.route.discipline).toBe('boulder');
		expect(a.crag).toBeNull();
		expect(a.sector).toBeNull();
		expect(a.url).toBe('https://www.thecrag.com/ascent/1');
		expect(a.route.stars).toBeNull();
	});

	it('takes the sector from the end of the crag path, unless it is the crag itself', () => {
		const a = fromCsvRow(
			row({ 'Crag Name': 'Sunny Wall', 'Crag Path': 'Sunny Wall - Left Side', 'Crag Link': 'https://www.thecrag.com/area/77' })
		)!;
		expect(a.crag).toMatchObject({ id: '77', name: 'Sunny Wall' });
		expect(a.sector?.name).toBe('Left Side');
		const b = fromCsvRow(row({ 'Crag Name': 'Sunny Wall', 'Crag Path': 'Area - Sunny Wall', 'Crag Link': 'somewhere' }))!;
		expect(b.crag?.id).toBeNull();
		expect(b.sector).toBeNull();
	});

	it('drops rows without the essentials', () => {
		expect(fromCsvRow(row({ 'Ascent Date': '2026-13-01' }))).toBeNull();
		expect(fromCsvRow(row({ 'Route Name': '' }))).toBeNull();
	});
});

describe('parseCsvLogbook', () => {
	it('refuses oversized files before parsing', () => {
		expect(() => parseCsvLogbook('x'.repeat(MAX_CSV_BYTES + 1))).toThrow('over 25 MB');
	});

	it('refuses text that is not a CSV, and CSVs with no ascents', () => {
		expect(() => parseCsvLogbook('a,b\n"unclosed')).toThrow("doesn't look like");
		expect(() => parseCsvLogbook('Name,Date\nx,y')).toThrow('No ascents found');
	});

	it('gives no name for a file name that is all separators', () => {
		expect(profileFromCsvFileName('_-logbook-2026-12-20.csv')).toBeNull();
	});
});
