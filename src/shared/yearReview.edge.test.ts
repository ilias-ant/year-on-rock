/** Edge cases for the year-in-review engine: empty years, missing data, and tie-breaks. */
import { describe, expect, it } from 'vitest';
import { ascent } from '../test/fixtures.ts';
import { computeYearReview, defaultYear } from './yearReview.ts';

const AWAY = { id: 'far', name: 'Far Crag', url: null, lat: 45, lon: 10 };
const AWAY2 = { id: 'far2', name: 'Farther Crag', url: null, lat: 50, lon: 0 };

describe('an empty year', () => {
	it('is all zeros and nulls, with an all-rounder personality', () => {
		const w = computeYearReview([ascent({ date: '2025-05-01' })], null, 2026);
		expect(w.totals).toMatchObject({ ascents: 0, sends: 0, days: 0, crags: 0 });
		expect(w).toMatchObject({ peakMonth: null, weekendShare: 0, bestDay: null, firstClimb: null, lastClimb: null, hardest: null });
		expect(w.personality.id).toBe('allrounder');
		expect(w.personality.evidence).toBe('0 days, 0 crags and 0 sends, no single habit dominates.');
	});
});

describe('defaultYear', () => {
	const today = new Date('2026-06-01T12:00:00Z');
	it('picks this year once it has climbs, else the latest year, else nothing', () => {
		expect(defaultYear([ascent({ date: '2026-01-01' }), ascent({ date: '2024-01-01' })], today)).toBe(2026);
		expect(defaultYear([ascent({ date: '2023-01-01' }), ascent({ date: '2024-01-01' })], today)).toBe(2024);
		expect(defaultYear([], today)).toBeNull();
	});
});

describe('places', () => {
	it('keys crags by name when there is no id, and skips logs with no crag or country', () => {
		const named = { id: null, name: 'Nameless Wall', url: null, lat: null, lon: null };
		const w = computeYearReview(
			[
				ascent({ date: '2026-02-01', crag: named, sector: { id: null, name: 'Left', url: null, lat: null, lon: null } }),
				ascent({ date: '2026-02-02', crag: null, country: null, sector: { id: 's1', name: 'Right', url: null, lat: null, lon: null } })
			],
			null,
			2026
		);
		expect(w.totals.crags).toBe(1);
		expect(w.totals.countries).toBe(1);
		expect(w.totals.sectors).toBe(2);
		expect(w.topCrags[0].name).toBe('Nameless Wall');
		expect(w.lastClimb?.crag).toBeNull();
		expect(w.home).toBeNull();
	});

	it('measures trips from home, ignoring crags without coordinates and ordering ties by distance', () => {
		const home = Array.from({ length: 4 }, (_, i) => ascent({ date: `2026-01-0${i + 1}` }));
		const w = computeYearReview(
			[
				...home,
				ascent({ date: '2026-03-01', crag: AWAY, country: null }),
				ascent({ date: '2026-05-01', crag: AWAY2, country: 'Elsewhere' }),
				ascent({ date: '2026-07-01', crag: { ...AWAY, id: 'nowhere', lat: null, lon: null } })
			],
			null,
			2026
		);
		expect(w.trips.map((t) => [t.name, t.country])).toEqual([
			['Farther Crag', 'Elsewhere'],
			['Far Crag', null]
		]);
		expect(w.farthest?.name).toBe('Farther Crag');
		expect(w.personality.evidence).not.toBe('');
	});

	it('describes trips and a single country for a travelling local', () => {
		const w = computeYearReview(
			[ascent({ date: '2026-01-01' }), ascent({ date: '2026-01-02' }), ascent({ date: '2026-03-01', crag: AWAY })],
			null,
			2026
		);
		expect(w.trips).toHaveLength(1);
		expect(w.totals.countries).toBe(1);
	});
});

describe('personalities', () => {
	it('crowns the Projector when most logs are work in progress', () => {
		const w = computeYearReview(
			[
				// Spread over crags, so no single crag dominates.
				ascent({ date: '2026-01-01', tick: 'Hang dog', crag: null }),
				ascent({ date: '2026-01-08', tick: 'Hang dog', crag: null }),
				ascent({ date: '2026-01-15', tick: 'Hang dog', crag: null }),
				ascent({ date: '2026-01-22', crag: null })
			],
			null,
			2026
		);
		expect(w.personality.id).toBe('projector');
		expect(w.personality.evidence).toContain('and Test Route finally went');
	});

	it('crowns the Gear Wizard for a mostly trad year', () => {
		const trad = { discipline: 'trad' as const, style: 'Trad' };
		const days = ['2026-01-05', '2026-02-11', '2026-03-17', '2026-04-22'];
		const w = computeYearReview(
			days.map((date, i) =>
				ascent({ date, crag: { id: `c${i}`, name: `Crag ${i}`, url: null, lat: null, lon: null } }, { ...trad, id: `t${i}` })
			),
			null,
			2026
		);
		expect(w.personality.id).toBe('trad');
	});

	it('falls back to the All-Rounder when no habit stands out', () => {
		const spread = ['2026-01-05', '2026-02-10', '2026-03-17', '2026-04-23'].map((date, i) =>
			ascent(
				{ date, crag: { id: `c${i}`, name: `Crag ${i}`, url: null, lat: null, lon: null } },
				{ id: `r${i}`, discipline: i % 2 ? 'boulder' : 'sport', style: i % 2 ? 'Boulder' : 'Sport' }
			)
		);
		const w = computeYearReview(spread, null, 2026);
		expect(w.personality.id).toBe('allrounder');
		expect(w.personality.evidence).toBe('4 days, 4 crags and 4 sends, no single habit dominates.');
	});
});

describe('hero facts', () => {
	it('counts fewer days than last year, and names a big day with no crag', () => {
		const lastYear = ['2025-01-01', '2025-01-02', '2025-01-03'].map((date) => ascent({ date }));
		const bigDay = Array.from({ length: 5 }, (_, i) => ascent({ date: '2026-04-04', crag: null }, { id: `big${i}` }));
		const w = computeYearReview([...lastYear, ...bigDay], null, 2026);
		expect(w.facts).toContain('2 fewer climbing days than 2025.');
		expect(w.facts).toContain('Your biggest day: 5 routes at the crag.');
		expect(w.bestDay?.crag).toBeNull();
	});

	it('keeps a route name whole when its first half is blank', () => {
		const w = computeYearReview([ascent({ date: '2026-04-04' }, { name: '/Κατσίκα' })], null, 2026);
		expect(w.facts).toContain('First climb of the year: /Κατσίκα, 4 Apr.');
	});
});

describe('projects', () => {
	it('breaks a tie in sessions and tries by grade', () => {
		const work = (route: string, grade: string, send: string) => [
			ascent({ date: '2026-02-01', tick: 'Hang dog' }, { id: route, grade }),
			ascent({ date: send }, { id: route, grade })
		];
		const w = computeYearReview([...work('easy', '6a', '2026-02-08'), ...work('hard', '7a', '2026-02-09')], null, 2026);
		expect(w.project?.climb.grade).toBe('7a');
		const unscored = computeYearReview([...work('hard', '7a', '2026-02-09'), ...work('odd', 'E1 5b', '2026-02-08')], null, 2026);
		expect(unscored.project?.climb.grade).toBe('7a');
		const unscoredFirst = computeYearReview([...work('odd', 'E1 5b', '2026-02-08'), ...work('hard', '7a', '2026-02-09')], null, 2026);
		expect(unscoredFirst.project?.climb.grade).toBe('7a');
	});
});

describe('pyramid and classics', () => {
	it('buckets a grade with no readable first part under its full text', () => {
		const w = computeYearReview([ascent({ date: '2026-02-01' }, { grade: '/7a', score: 274 })], null, 2026);
		expect(w.pyramid[0].rows[0].grade).toBe('/7a');
	});

	it('counts classics by stars or quality, ranking unrated and ungraded ones last', () => {
		const w = computeYearReview(
			[
				ascent({ date: '2026-02-01', quality: 'Classic' }, { id: 'q1', stars: null, score: null, grade: null }),
				ascent({ date: '2026-02-02', quality: 'Classic' }, { id: 'q2', stars: null, score: null, grade: null }),
				ascent({ date: '2026-02-03' }, { id: 's3', stars: 3 }),
				ascent({ date: '2026-02-04' }, { id: 'plain', stars: null })
			],
			null,
			2026
		);
		expect(w.classics.count).toBe(3);
		expect(w.classics.best.map((c) => c.ascentId)).toHaveLength(3);
		expect(w.classics.best[0].stars).toBe(3);
		expect(w.totals.metres).toBe(80);
	});

	it('counts metres only where a height is known', () => {
		const w = computeYearReview([ascent({ date: '2026-02-01' }, { heightM: null }), ascent({ date: '2026-02-02' })], null, 2026);
		expect(w.totals.metres).toBe(20);
	});
});
