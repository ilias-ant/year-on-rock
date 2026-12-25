/**
 * 8a.nu logbook CSV export → canonical Ascent. 8a's export has no ids or links, so ids are built
 * from the route's name and place. The `comment` column is never read.
 */
import { calendarDay, heightMetres, str } from './normalize.ts';
import { classifyTick } from './ticks.ts';
import { gradeScore } from './grades.ts';
import type { Ascent, Place } from './types.ts';

/** Headers only 8a's export has; theCrag's columns are Title Case (`Ascent ID`, `Route Name`). */
export const isEightAHeader = (columns: string[]) => columns.includes('route_boulder') && columns.includes('difficulty');

/** 8a's ascent types, in theCrag's words so the usual tick rules apply. */
const TICKS: Record<string, string> = {
	os: 'Onsight',
	f: 'Flash',
	fl: 'Flash',
	rp: 'Red point',
	tr: 'Top rope',
	go: 'Top rope'
};

const regions = new Intl.DisplayNames(['en'], { type: 'region' });

/** `GR` → `Greece`. Anything that isn't a two-letter code is kept as written. */
function countryName(code: string | null): string | null {
	if (!code || !/^[a-z]{2}$/i.test(code)) return code;
	return regions.of(code.toUpperCase())!;
}

const place = (name: string): Place => ({ id: null, name, url: null, lat: null, lon: null });

/**
 * Map one row. 8a rates routes 1–5; theCrag's three stars are the scale the review reads, so
 * 5 → ★★★, 4 → ★★, 3 → ★, and lower or unrated → none.
 */
export function fromEightARow(row: Record<string, string>): Ascent | null {
	const name = str(row.name);
	const date = calendarDay(row.date);
	if (!name || !date) return null;

	const boulder = /^boulder$/i.test(row.route_boulder ?? '');
	const discipline = boulder ? 'boulder' : 'sport';
	const type = (str(row.type) ?? '').toLowerCase();
	// A logged project hasn't gone yet, whatever its type says.
	const tick = row.project === '1' ? 'Attempt' : (TICKS[type] ?? str(row.type));
	const { kind, isSend } = classifyTick(tick);
	const grade = str(row.difficulty);
	const cragName = str(row.location_name);
	const sectorName = str(row.sector_name);
	const tries = Number(row.tries);
	const rating = Number(row.rating);
	const routeId = `8a:${[row.route_boulder, cragName, sectorName, name].join('/').toLowerCase()}`;

	return {
		id: `${routeId}@${date}`,
		date,
		tick,
		kind,
		isSend,
		tries: Number.isInteger(tries) && tries > 0 ? tries : null,
		url: null,
		quality: null,
		partners: [],
		route: {
			id: routeId,
			name,
			grade,
			score: gradeScore(grade, discipline),
			discipline,
			style: boulder ? 'Boulder' : 'Sport',
			heightM: heightMetres(row.height),
			stars: rating >= 3 ? Math.min(rating, 5) - 2 : null,
			url: null,
			tags: []
		},
		crag: cragName ? place(cragName) : null,
		sector: sectorName && sectorName.toLowerCase() !== cragName?.toLowerCase() ? place(sectorName) : null,
		country: countryName(str(row.country_code))
	};
}
