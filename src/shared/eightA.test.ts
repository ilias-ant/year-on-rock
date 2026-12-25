import { describe, expect, it } from 'vitest';
import { parseCsvLogbook } from './csv.ts';
import { fromEightARow, isEightAHeader } from './eightA.ts';
import { gradeScore } from './grades.ts';

/** 8a.nu's export header, as of December 2026. */
const HEADER =
	'route_boulder,name,location_name,sector_name,area_name,country_code,date,type,sub_type,rating,project,tries,repeats,difficulty,perceived_hardness,comment,height,recommended,sits';

/** One made-up 8a row; spread overrides on top. */
const row = (over: Record<string, string> = {}) => ({
	route_boulder: 'ROUTE',
	name: 'Goat Roof',
	location_name: 'Sunny Crag',
	sector_name: 'Left Wing',
	area_name: 'Somewhere',
	country_code: 'GR',
	date: '2026-04-01 12:00:00',
	type: 'rp',
	rating: '4',
	project: '0',
	tries: '3',
	difficulty: '7a+',
	comment: 'a private note',
	height: '',
	...over
});

describe('8a.nu CSV', () => {
	it('recognises its header and leaves theCrag exports alone', () => {
		expect(isEightAHeader(HEADER.split(','))).toBe(true);
		expect(isEightAHeader(['Ascent ID', 'Route Name'])).toBe(false);
	});

	it('maps a route row, never reading the comment', () => {
		const a = fromEightARow(row())!;
		expect(a).toMatchObject({
			date: '2026-04-01',
			tick: 'Red point',
			kind: 'redpoint',
			isSend: true,
			tries: 3,
			url: null,
			partners: [],
			route: {
				name: 'Goat Roof',
				grade: '7a+',
				score: gradeScore('7a+', 'sport'),
				discipline: 'sport',
				style: 'Sport',
				heightM: null,
				stars: 2,
				url: null
			},
			crag: { id: null, name: 'Sunny Crag', url: null },
			sector: { name: 'Left Wing' },
			country: 'Greece'
		});
		expect(a.id).toBe(`${a.route.id}@2026-04-01`);
		expect(JSON.stringify(a)).not.toContain('private note');
	});

	it('reads boulders as Font and maps every ascent type', () => {
		const b = fromEightARow(row({ route_boulder: 'BOULDER', difficulty: '6B', type: 'f' }))!;
		expect(b.route).toMatchObject({ discipline: 'boulder', style: 'Boulder', score: gradeScore('6B', 'boulder') });
		expect(b.kind).toBe('flash');
		const kinds = ['os', 'fl', 'tr', 'go', 'Repeat', ''].map((type) => fromEightARow(row({ type }))!.kind);
		expect(kinds).toEqual(['onsight', 'flash', 'toprope', 'toprope', 'send', 'other']);
		expect(fromEightARow(row({ project: '1' }))).toMatchObject({ tick: 'Attempt', isSend: false });
	});

	it('scales 1–5 ratings to three stars and keeps odd values sane', () => {
		const stars = ['5', '4', '3', '2', '0', ''].map((rating) => fromEightARow(row({ rating }))!.route.stars);
		expect(stars).toEqual([3, 2, 1, null, null, null]);
		const odd = fromEightARow(row({ tries: '0', height: '25', country_code: 'Atlantis', sector_name: 'SUNNY CRAG' }))!;
		expect(odd).toMatchObject({ tries: null, route: { heightM: 25 }, country: 'Atlantis', sector: null });
		const bare = fromEightARow(row({ location_name: '', sector_name: '', country_code: '', tries: 'x' }))!;
		expect(bare).toMatchObject({ crag: null, sector: null, country: null, tries: null });
		expect(fromEightARow({ name: 'Goat Roof', date: '2026-04-01' })).toMatchObject({ route: { discipline: 'sport' }, country: null });
	});

	it('skips rows without a name or a real date', () => {
		expect(fromEightARow(row({ name: ' ' }))).toBeNull();
		expect(fromEightARow(row({ date: '2026-02-30 12:00:00' }))).toBeNull();
	});

	it('parses a whole export, telling repeat days on one route apart', () => {
		const line = (date: string) => `ROUTE,Goat Roof,Sunny Crag,Left Wing,,GR,${date},rp,,4,0,2,0,7a,0,"line one\nline two",,0,`;
		const { source, ascents } = parseCsvLogbook(
			[HEADER, line('2026-04-01 12:00:00'), line('2026-04-01 12:00:00'), line('2026-05-02 12:00:00')].join('\n')
		);
		expect(source).toBe('8a');
		expect(ascents.map((a) => a.id.split('@')[1])).toEqual(['2026-04-01', '2026-04-01#2', '2026-05-02']);
		expect(new Set(ascents.map((a) => a.route.id)).size).toBe(1);
	});
});
