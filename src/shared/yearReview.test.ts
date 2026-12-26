import { describe, expect, it } from 'vitest';
import { demoLogbook } from './demo.ts';
import { bandOf, gradeScore } from './grades.ts';
import { calendarDay, fromApiAscent, fromCsvRow, heightMetres, splitPartners } from './normalize.ts';
import { classifyTick } from './ticks.ts';
import { ascent } from '../test/fixtures.ts';
import { computeYearReview, defaultYear, wholePercents } from './yearReview.ts';

describe('grades', () => {
	it('scores the common systems on one scale', () => {
		expect(gradeScore('6a')).toBe(197);
		expect(gradeScore('7A')).toBe(332);
		expect(gradeScore('5.10a')).toBe(191);
		expect(gradeScore('V1')).toBe(213);
		expect(gradeScore('18')).toBe(192);
		expect(gradeScore('6a/a+')).toBe(197);
		expect(gradeScore('E1 5b')).toBeNull();
	});
	it('reads lowercase boulder grades as Font', () => {
		expect(gradeScore('6a', 'boulder')).toBe(gradeScore('6A'));
		expect(gradeScore('5+', 'boulder')).toBe(gradeScore('5C'));
	});
	it('puts bands 100 points apart', () => {
		expect(bandOf(197)).toBe(2);
		expect(bandOf(294)).toBe(3);
		expect(bandOf(null)).toBeNull();
	});
});

describe('normalise', () => {
	it('rejects impossible dates', () => {
		expect(calendarDay('2026-05-20T00:00:00Z')).toBe('2026-05-20');
		expect(calendarDay('2018-00-00')).toBeNull();
		expect(calendarDay('2019-02-29')).toBeNull();
	});
	it('parses theCrag height shapes', () => {
		expect(heightMetres([27, 'm'])).toBe(27);
		expect(heightMetres(['100', 'ft'])).toBeCloseTo(30.48);
		expect(heightMetres('15m')).toBe(15);
	});
	it('dedupes partners and strips @', () => {
		expect(splitPartners('@alex, Mira, alex')).toEqual(['alex', 'Mira']);
	});
	it('maps an API ascent without reading notes', () => {
		const a = fromApiAscent({
			id: 1,
			date: '2026-03-01T00:00:00Z',
			markdown: 'public note',
			privateMarkdown: 'secret note',
			numberAttempts: 3,
			tick: { name: 'Hang dog' },
			with: ['@partner'],
			cpr: { base: { grade: '7a+', internalGrade: 290 } },
			route: {
				id: 9,
				name: 'Goat Roof/Κατσίκα',
				grade: '7a+',
				style: 'Sport',
				stars: 3,
				displayHeight: [27, 'm'],
				urlAncestorStub: 'greece',
				ancestors: {
					TLC: { id: 5, name: 'Sunny Wall', geometry: [23.8, 37.9], urlAncestorStub: 'greece' },
					parent: { id: 6, name: 'Sector A' },
					country: { name: 'Greece' }
				},
				tags: { 'Rock type': { x: { name: 'Limestone' } } }
			}
		})!;
		expect(JSON.stringify(a)).not.toMatch(/note/);
		expect(a).toMatchObject({
			date: '2026-03-01',
			kind: 'hangdog',
			isSend: false,
			tries: 3,
			partners: ['partner'],
			country: 'Greece',
			crag: { name: 'Sunny Wall', lat: 37.9, lon: 23.8 },
			sector: { name: 'Sector A' },
			route: { score: 294, heightM: 27, tags: [{ category: 'Rock type', name: 'Limestone' }] }
		});
		expect(a.route.url).toBe('https://www.thecrag.com/en/climbing/greece/route/9');
	});
	it('maps a CSV row without reading the comment', () => {
		const a = fromCsvRow({
			'Ascent ID': '1',
			'Route ID': '2',
			'Route Name': 'Sample',
			'Ascent Type': 'Onsight',
			'Route Grade': '18',
			'Route Gear Style': 'Sport',
			'Route Height': '15m',
			'Route Stars': '**',
			'Crag Name': 'Example Crag',
			'Crag Path': 'Example Crag - North Wall',
			Country: 'Australia',
			With: 'Partner A',
			Comment: 'private',
			'Ascent Date': '2026-01-15T00:00:00Z'
		})!;
		expect(JSON.stringify(a)).not.toMatch(/private/);
		expect(a).toMatchObject({ kind: 'onsight', isSend: true, sector: { name: 'North Wall' }, route: { stars: 2, heightM: 15 } });
	});
});

describe('computeYearReview', () => {
	it('finds a project that spans years and only counts work up to the send', () => {
		const p = { id: 'proj', name: 'The Project', grade: '7a+' };
		const all = [
			ascent({ date: '2025-11-01', tick: 'Hang dog', tries: 3 }, p),
			ascent({ date: '2026-02-01', tick: 'Hang dog', tries: 2 }, p),
			ascent({ date: '2026-03-01', tick: 'Red point' }, p),
			ascent({ date: '2026-04-01', tick: 'Red point' }, p), // a repeat, not more work
			ascent({ date: '2026-03-02', tick: 'Onsight' }, { id: 'easy', grade: '6a' })
		];
		const w = computeYearReview(all, null, 2026);
		expect(w.project).toMatchObject({ sessions: 3, tries: 6, firstTried: '2025-11-01', spannedYears: true });
		expect(w.project?.climb.date).toBe('2026-03-01');
		expect(w.hardest?.grade).toBe('7a+');
	});

	it('reports no tries when no ascent recorded them, as in a theCrag CSV', () => {
		const p = { id: 'proj', name: 'The Project', grade: '7a+' };
		const u = { id: 'open', name: 'Still Open', grade: '7b' };
		const all = [
			ascent({ date: '2026-01-01', tick: 'Hang dog' }, p),
			ascent({ date: '2026-02-01', tick: 'Hang dog' }, p),
			ascent({ date: '2026-03-01', tick: 'Red point' }, p),
			ascent({ date: '2026-04-01', tick: 'Hang dog' }, u),
			ascent({ date: '2026-05-01', tick: 'Hang dog' }, u)
		].map((a) => ({ ...a, tries: null }));
		const w = computeYearReview(all, null, 2026);
		expect(w.project).toMatchObject({ sessions: 3, tries: null });
		expect(w.unfinished).toMatchObject({ sessions: 2, tries: null });
	});

	it('reports unsent routes as unfinished business, not as a project', () => {
		const u = { id: 'open', name: 'Nemesis', grade: '7b+' };
		const w = computeYearReview(
			[ascent({ date: '2026-05-01', tick: 'Hang dog' }, u), ascent({ date: '2026-06-01', tick: 'Attempt' }, u)],
			null,
			2026
		);
		expect(w.project).toBeNull();
		expect(w.unfinished).toMatchObject({ sessions: 2, lastTried: '2026-06-01' });
	});

	it('compares the hardest grade within the main discipline only', () => {
		const all = [
			ascent({ date: '2025-06-01' }, { id: 'b', grade: '7A', discipline: 'boulder', score: gradeScore('7A') }),
			ascent({ date: '2025-06-02' }, { id: 's1', grade: '6c' }),
			ascent({ date: '2026-06-01' }, { id: 's2', grade: '7a' }),
			ascent({ date: '2026-06-02' }, { id: 's3', grade: '6b' })
		];
		const w = computeYearReview(all, null, 2026);
		expect(w.previous?.hardest?.grade).toBe('6c');
		expect(w.facts.some((f) => f.startsWith('New hardest grade: ') && f.includes('up from 6c'))).toBe(true);
	});

	it('lists the three hardest sends as big sends, one per route', () => {
		const route = (id: string, grade: string) => ({ id, name: id, grade, score: gradeScore(grade) });
		const w = computeYearReview(
			[
				ascent({ date: '2026-03-01', tick: 'Hang dog' }, route('hard-project', '7b')),
				ascent({ date: '2026-04-02' }, route('lizard-arete', '7a+')),
				ascent({ date: '2026-04-10' }, route('oracle-crack', '7a+')),
				ascent({ date: '2026-07-01' }, route('oracle-crack', '7a+')),
				ascent({ date: '2026-11-08' }, route('fig-tree', '7a')),
				ascent({ date: '2026-06-12' }, route('kraken-roof', '7a')),
				ascent({ date: '2026-09-01', tick: 'Onsight' }, route('easy-slab', '6a+'))
			],
			null,
			2026
		)!;
		// Attempts never count, repeats count once, and the earlier of two 7a sends wins the tie.
		expect(w.topSends.map((c) => c.route)).toEqual(['lizard-arete', 'oracle-crack', 'kraken-roof']);
	});

	it('merges slash grades into one pyramid row', () => {
		const w = computeYearReview(
			[ascent({ date: '2026-01-01' }, { id: 'x', grade: '6a/a+' }), ascent({ date: '2026-01-02' }, { id: 'y', grade: '6a' })],
			null,
			2026
		);
		expect(w.pyramid[0].rows).toEqual([expect.objectContaining({ grade: '6a', count: 2 })]);
	});

	it('counts each route once in the pyramid, in its best style', () => {
		const w = computeYearReview(
			[
				ascent({ date: '2026-03-01', tick: 'Red point' }, { id: 'a' }),
				ascent({ date: '2026-03-02', tick: 'Onsight' }, { id: 'b' }),
				ascent({ date: '2026-03-03', tick: 'Red point' }, { id: 'b' }),
				ascent({ date: '2026-03-04', tick: 'Red point' }, { id: 'c' }),
				ascent({ date: '2026-03-05', tick: 'Flash' }, { id: 'c' }),
				ascent({ date: '2026-03-06', tick: 'Onsight' }, { id: 'c' })
			],
			null,
			2026
		);
		// Three routes, two of them first go; the six sends still count in the totals.
		expect(w.pyramid[0].rows).toEqual([expect.objectContaining({ count: 3, firstGo: 2 })]);
		expect(w.totals.sends).toBe(6);
	});

	it('breaks grade ties toward the higher range, then onsight over flash', () => {
		const w = computeYearReview(
			[
				ascent({ date: '2026-04-01', tick: 'Flash' }, { id: 'flash', name: 'Early Flash', grade: '6a+' }),
				ascent({ date: '2026-05-01', tick: 'Onsight' }, { id: 'os', name: 'Plain Onsight', grade: '6a+' }),
				ascent({ date: '2026-06-01', tick: 'Onsight' }, { id: 'range', name: 'Range Onsight', grade: '6a+/b' })
			],
			null,
			2026
		);
		expect(w.hardestFirstGo?.route).toBe('Range Onsight');
		const plain = computeYearReview(
			[
				ascent({ date: '2026-04-01', tick: 'Flash' }, { id: 'flash', name: 'Early Flash', grade: '6a+' }),
				ascent({ date: '2026-05-01', tick: 'Onsight' }, { id: 'os', name: 'Plain Onsight', grade: '6a+' })
			],
			null,
			2026
		);
		expect(plain.hardestFirstGo?.route).toBe('Plain Onsight');
	});

	it('counts the biggest day in routes, saying so when a route got several goes', () => {
		const day = (routes: string[]) =>
			computeYearReview(
				routes.map((id) => ascent({ date: '2026-03-07', tick: 'Hang dog' }, { id, name: `Route ${id}` })),
				null,
				2026
			);
		const repeats = day(['a', 'a', 'a', 'b', 'c']);
		expect(repeats.bestDay?.routes).toEqual(['Route a', 'Route b', 'Route c']);
		expect(repeats.facts).toContain('Your biggest day: 5 logs on 3 routes at Home Crag.');
		expect(day(['a', 'b', 'c', 'd', 'e']).facts).toContain('Your biggest day: 5 routes at Home Crag.');
	});

	it('detects trips far from the home crag', () => {
		const away = { id: 'c9', name: 'Faraway Canyon', url: null, lat: 42.3, lon: 0.1 };
		const all = [
			...['2026-01-03', '2026-01-04', '2026-02-07'].map((date) => ascent({ date })),
			ascent({ date: '2026-10-17', crag: away, country: 'Hesperia' }),
			ascent({ date: '2026-10-19', crag: away, country: 'Hesperia' })
		];
		const w = computeYearReview(all, null, 2026);
		expect(w.home?.name).toBe('Home Crag');
		expect(w.trips).toEqual([expect.objectContaining({ name: 'Faraway Canyon', days: 2, country: 'Hesperia' })]);
		expect(w.farthest?.km).toBeGreaterThan(1500);
	});

	it('describes a globetrotter without trips when crags have no coordinates', () => {
		const all = ['Atlantis', 'Hesperia', 'Lemuria', 'Thule'].map((country, i) =>
			ascent({ date: `2026-0${i + 1}-10`, country, crag: { id: `c${i}`, name: `Crag ${i}`, url: null, lat: null, lon: null } }, { id: `r${i}` })
		);
		const w = computeYearReview(all, null, 2026);
		expect(w.trips).toEqual([]);
		expect(w.personality).toMatchObject({ title: 'The Globetrotter', evidence: '4 countries in one year.' });
	});

	it('counts week streaks across a year boundary of weeks and the longest break', () => {
		const w = computeYearReview(
			['2026-01-05', '2026-01-12', '2026-01-19', '2026-03-01'].map((date) => ascent({ date })),
			null,
			2026
		);
		expect(w.longestWeekStreak).toMatchObject({ weeks: 3, from: '2026-01-05', to: '2026-01-19' });
		expect(w.longestBreak).toMatchObject({ days: 40, from: '2026-01-19', to: '2026-03-01' });
	});

	it('wraps the demo logbook end to end', () => {
		const book = demoLogbook(2026);
		expect(defaultYear(book.ascents, new Date('2026-12-20'))).toBe(2026);
		const w = computeYearReview(book.ascents, book.profile, 2026);
		expect(w.totals.ascents).toBeGreaterThan(50);
		expect(w.trips.length).toBeGreaterThan(0);
		expect(w.project).not.toBeNull();
		expect(w.personality.title).toMatch(/^The /);
		expect(w.calendar.length).toBe(w.totals.days);
	});
});

describe('CSV import', () => {
	it('parses a theCrag export in the browser build of csv-parse and drops comments', async () => {
		const { parseCsvLogbook } = await import('./csv.ts');
		const csv = 'Ascent ID,Route ID,Ascent Date,Ascent Type,Route Name,Ascent Grade,Route Gear Style,Crag Name,Comment\n1,9,2026-03-01,Red point,Test Route,7a,Sport,Test Crag,secret beta\n';
		const { ascents } = parseCsvLogbook(csv);
		expect(ascents).toHaveLength(1);
		expect(JSON.stringify(ascents)).not.toContain('secret beta');
		expect(() => parseCsvLogbook('foo,bar\n1,2\n')).toThrow(/No ascents/);
	});
});

describe('hero facts', () => {
	it('always gives the same number of facts, so switching years never reflows the hero', async () => {
		const { computeYearReview, availableYears, FACT_COUNT } = await import('./yearReview.ts');
		const book = demoLogbook(2026);
		for (const year of availableYears(book.ascents)) {
			const facts = computeYearReview(book.ascents, book.profile, year).facts;
			expect(facts).toHaveLength(FACT_COUNT);
			expect(new Set(facts).size).toBe(FACT_COUNT);
		}
	});
});

describe('style mix', () => {
	const boulder = (date: string, grade: string, i: number) =>
		ascent({ date }, { id: `b${i}`, discipline: 'boulder', style: 'Boulder', grade, score: gradeScore(grade, 'boulder') });
	const trad = (date: string, i: number) => ascent({ date }, { id: `t${i}`, discipline: 'trad', style: 'Trad', grade: '18', score: gradeScore('18', 'trad') });
	const sport = (date: string, i: number) => ascent({ date }, { id: `s${i}`, discipline: 'sport', style: 'Sport' });

	it('puts a boulderer\'s bouldering first, with its own hardest send and days', () => {
		const list = [
			...Array.from({ length: 6 }, (_, i) => boulder(`2026-03-0${1 + (i % 3)}`, i === 5 ? '7A' : '6B', i)),
			...Array.from({ length: 3 }, (_, i) => sport('2026-05-01', i)),
			trad('2026-06-01', 0)
		];
		const mix = computeYearReview(list, null, 2026).styleMix;
		expect(mix.map((m) => [m.label, m.percent, m.count, m.days])).toEqual([
			['Bouldering', 60, 6, 3],
			['Sport', 30, 3, 1],
			['Trad', 10, 1, 1]
		]);
		expect(mix[0].hardest?.grade).toBe('7A');
		expect(mix[2].hardest?.discipline).toBe('trad');
	});

	it('leaves out logs with no style, and names what Other holds', () => {
		const list = [
			trad('2026-01-01', 1),
			trad('2026-01-02', 2),
			ascent({ date: '2026-01-03' }, { id: 'u1', discipline: 'other', style: 'Unknown' }),
			ascent({ date: '2026-01-03' }, { id: 'u2', discipline: 'other', style: null }),
			ascent({ date: '2026-01-04' }, { id: 'o1', discipline: 'other', style: 'Top rope' }),
			ascent({ date: '2026-01-04' }, { id: 'o2', discipline: 'other', style: 'Top rope' }),
			ascent({ date: '2026-01-05' }, { id: 'o3', discipline: 'other', style: 'Aid' })
		];
		const mix = computeYearReview(list, null, 2026).styleMix;
		expect(mix.map((m) => [m.label, m.count, m.percent])).toEqual([
			['Other', 3, 60],
			['Trad', 2, 40]
		]);
		expect(mix[0].detail).toBe('top rope and aid');
	});

	it('is a single 100% row for a one-style year', () => {
		const mix = computeYearReview([sport('2026-02-01', 1), sport('2026-02-02', 2)], null, 2026).styleMix;
		expect(mix).toHaveLength(1);
		expect(mix[0]).toMatchObject({ label: 'Sport', percent: 100 });
	});

	it('rounds to whole percentages that add up to 100', () => {
		expect(wholePercents([1, 1, 1])).toEqual([34, 33, 33]);
		expect(wholePercents([199, 1])).toEqual([99, 1]);
		expect(wholePercents([2, 1, 1, 1, 1, 1, 1]).reduce((a, b) => a + b)).toBe(100);
		expect(wholePercents([0, 0])).toEqual([0, 0]);
	});
});
