/** Test helpers: a compact way to build ascents with sensible defaults. */
import { gradeScore } from '../shared/grades.ts';
import { classifyTick } from '../shared/ticks.ts';
import type { Ascent } from '../shared/types.ts';

let seq = 0;

/** One ascent; `over` sets ascent fields, `route` sets route fields. Defaults to a 6a sport redpoint. */
export function ascent(over: Partial<Ascent> & { date: string }, route: Partial<Ascent['route']> = {}): Ascent {
	const tick = over.tick ?? 'Red point';
	return {
		id: `a${String(++seq).padStart(4, '0')}`,
		tick,
		...classifyTick(tick),
		tries: null,
		url: null,
		quality: null,
		partners: [],
		crag: { id: 'c1', name: 'Home Crag', url: null, lat: 38, lon: 23.7 },
		sector: null,
		country: 'Atlantis',
		...over,
		route: {
			id: 'r1',
			name: 'Test Route',
			grade: '6a',
			score: gradeScore(route.grade ?? '6a'),
			discipline: 'sport',
			style: 'Sport',
			heightM: 20,
			stars: 2,
			url: null,
			tags: [],
			...route
		}
	};
}
