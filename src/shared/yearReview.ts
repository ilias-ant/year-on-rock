/**
 * The year-in-review engine. Pure: ascents in, a `YearReview` out, so the dashboard and a
 * future video renderer can share it.
 */
import { bandOf, firstGrade } from './grades.ts';
import { TICK_LABELS } from './ticks.ts';
import type { Ascent, Discipline, Profile, TickKind } from './types.ts';

export interface StyleShare {
	discipline: Discipline;
	/** Sport, Trad, Bouldering, or Other. */
	label: string;
	/** For Other: the styles it holds, e.g. "top rope and aid". */
	detail: string | null;
	count: number;
	/** Whole percentages that add up to 100. */
	percent: number;
	days: number;
	hardest: ClimbRef | null;
}

const STYLE_LABELS: Record<Discipline, string> = { sport: 'Sport', trad: 'Trad', boulder: 'Bouldering', other: 'Other' };

/** Whole-number percentages that still add up to 100 (largest remainder). Anything logged shows at least 1%. */
export function wholePercents(counts: number[]): number[] {
	const total = counts.reduce((a, b) => a + b, 0);
	if (!total) return counts.map(() => 0);
	const exact = counts.map((c) => (c * 100) / total);
	const out = exact.map(Math.floor);
	const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]);
	for (let k = 0, left = 100 - out.reduce((a, b) => a + b, 0); k < left; k++) out[order[k][1]]++;
	for (let i = 0; i < out.length; i++) {
		if (counts[i] > 0 && out[i] === 0) {
			out[i] = 1;
			out[out.indexOf(Math.max(...out))]--;
		}
	}
	return out;
}

/**
 * The year by climbing style, from each route's gear style on theCrag. Logs with no style
 * (or theCrag's "Unknown") are left out rather than lumped into Other.
 */
export function styleMix(ascents: Ascent[], hardest: ClimbRef[]): StyleShare[] {
	const known = ascents.filter((a) => a.route.style && !/^unknown$/i.test(a.route.style.trim()));
	const groups = new Map<Discipline, Ascent[]>();
	for (const a of known) groups.set(a.route.discipline, [...(groups.get(a.route.discipline) ?? []), a]);
	const rows = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
	const percents = wholePercents(rows.map(([, list]) => list.length));
	return rows.map(([discipline, list], i) => {
		const others =
			discipline === 'other' ? byCount(list.reduce((m, a) => inc(m, a.route.style!.trim().toLowerCase()), new Map<string, number>())) : [];
		return {
			discipline,
			label: STYLE_LABELS[discipline],
			detail: others.length
				? others
						.slice(0, 2)
						.map(([s]) => s)
						.join(' and ')
				: null,
			count: list.length,
			percent: percents[i],
			days: new Set(list.map((a) => a.date.slice(0, 10))).size,
			hardest: hardest.find((h) => h.discipline === discipline) ?? null
		};
	});
}

export interface ClimbRef {
	ascentId: string;
	route: string;
	grade: string | null;
	score: number | null;
	band: number | null;
	discipline: Discipline;
	crag: string | null;
	country: string | null;
	date: string;
	tick: string | null;
	kind: TickKind;
	stars: number | null;
	url: string | null;
}

export interface Personality {
	id: string;
	title: string;
	tagline: string;
	/** Why this archetype was chosen, in plain words. */
	evidence: string;
}

export interface YearReview {
	year: number;
	climber: Profile | null;
	totals: {
		ascents: number;
		sends: number;
		attempts: number;
		days: number;
		routes: number;
		crags: number;
		sectors: number;
		countries: number;
		metres: number;
		partners: number;
	};
	previous: {
		year: number;
		ascents: number;
		sends: number;
		days: number;
		metres: number;
		hardest: ClimbRef | null;
	} | null;
	ticks: { kind: TickKind; label: string; count: number }[];
	disciplines: { discipline: Discipline; count: number }[];
	/** How the year splits across sport, trad, bouldering, and anything else, biggest first. */
	styleMix: StyleShare[];
	hardest: ClimbRef | null;
	hardestFirstGo: ClimbRef | null;
	hardestByDiscipline: ClimbRef[];
	/** The year's three hardest sends, one per route, hardest first (ties: first-go ticks, then earlier). */
	topSends: ClimbRef[];
	project: {
		climb: ClimbRef;
		sessions: number;
		/** Null when no ascent recorded its tries (theCrag's CSV export never does). */
		tries: number | null;
		firstTried: string;
		spannedYears: boolean;
	} | null;
	unfinished: {
		climb: ClimbRef;
		sessions: number;
		tries: number | null;
		lastTried: string;
	} | null;
	pyramid: {
		discipline: Discipline;
		rows: { grade: string; score: number; band: number; count: number; firstGo: number }[];
	}[];
	months: { month: number; ascents: number; sends: number; days: number; hardestScore: number | null }[];
	peakMonth: number | null;
	weekdays: number[];
	weekendShare: number;
	calendar: { date: string; ascents: number; sends: number }[];
	bestDay: {
		date: string;
		ascents: number;
		sends: number;
		metres: number;
		crag: string | null;
		routes: string[];
	} | null;
	longestWeekStreak: { weeks: number; from: string; to: string } | null;
	longestBreak: { days: number; from: string; to: string } | null;
	topCrags: {
		name: string;
		country: string | null;
		url: string | null;
		days: number;
		ascents: number;
		sends: number;
		isNew: boolean;
	}[];
	countries: { name: string; days: number; ascents: number; isNew: boolean }[];
	/** Every crag climbed this year that has coordinates, for the map. */
	places: { name: string; country: string | null; lat: number; lon: number; days: number }[];
	newCrags: number;
	home: { name: string; lat: number; lon: number } | null;
	trips: {
		name: string;
		country: string | null;
		from: string;
		to: string;
		days: number;
		ascents: number;
		km: number;
	}[];
	farthest: { name: string; country: string | null; km: number } | null;
	firstClimb: ClimbRef | null;
	lastClimb: ClimbRef | null;
	classics: { count: number; best: ClimbRef[] };
	dna: { category: string; value: string; share: number }[];
	partners: { name: string; days: number; ascents: number }[];
	personality: Personality;
	/** Short, data-driven sentences used as slide captions. */
	facts: string[];
}

const DAY = 86_400_000;
/** El Capitan's height, the yardstick for metres climbed. */
export const EL_CAP_M = 900;

const dayIndex = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY;
const weekday = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7; // Mon=0
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const byCount = <T>(m: Map<T, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
const inc = <K>(m: Map<K, number>, k: K, by = 1) => m.set(k, (m.get(k) ?? 0) + by);
const tries = (a: Ascent) => a.tries ?? 1;
const daysOf = (list: Ascent[]) => new Set(list.map((a) => a.date)).size;
const metresOf = (list: Ascent[]) => list.reduce((s, a) => s + (a.route.heightM ?? 0), 0);
const chronological = (a: Ascent, b: Ascent) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
const push = <K, T>(m: Map<K, T[]>, k: K, item: T) => {
	const list = m.get(k);
	if (list) list.push(item);
	else m.set(k, [item]);
	return m;
};
const groupBy = <K, T>(list: T[], key: (item: T) => K) => list.reduce((m, item) => push(m, key(item), item), new Map<K, T[]>());
/** The first item for each key, in order. */
function uniqueBy<T>(list: T[], key: (item: T) => string): T[] {
	const seen = new Set<string>();
	return list.filter((item) => {
		const k = key(item);
		if (seen.has(k)) return false;
		seen.add(k);
		return true;
	});
}
/** The most frequent value; ties go to whichever appeared first. */
const mostCommon = <T>(values: T[]) => byCount(values.reduce((m, v) => inc(m, v), new Map<T, number>()))[0]?.[0];
const isWorking = (a: Ascent) => !a.isSend;
const FIRST_GO = new Set<TickKind>(['onsight', 'flash']);

export function toRef(a: Ascent): ClimbRef {
	return {
		ascentId: a.id,
		route: a.route.name,
		grade: a.route.grade,
		score: a.route.score,
		band: bandOf(a.route.score),
		discipline: a.route.discipline,
		crag: a.crag?.name ?? null,
		country: a.country,
		date: a.date,
		tick: a.tick,
		kind: a.kind,
		stars: a.route.stars,
		url: a.route.url
	};
}

/** Great-circle distance in km. */
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
	const r = Math.PI / 180;
	const h =
		Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
		Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Onsight beats flash beats any other send. */
const styleRank = (a: Ascent) => (a.kind === 'onsight' ? 0 : a.kind === 'flash' ? 1 : 2);

/** `6a+/b` or `21-22`: a range scores as its lower grade but reaches higher. */
const isRange = (a: Ascent) => /\/|–|-(?=\d)/.test(a.route.grade ?? '');

/** Harder first; ties go to ranges (`6a+/b` over `6a+`), then onsight, flash, others, then the earlier date. */
function harder(a: Ascent, b: Ascent): number {
	return (
		(b.route.score ?? -1) - (a.route.score ?? -1) ||
		Number(isRange(b)) - Number(isRange(a)) ||
		styleRank(a) - styleRank(b) ||
		a.date.localeCompare(b.date)
	);
}

const hardestOf = (list: Ascent[]) =>
	list.filter((a) => a.route.score != null).sort(harder)[0] ?? null;

export function availableYears(ascents: Ascent[]): number[] {
	return [...new Set(ascents.map((a) => Number(a.date.slice(0, 4))))].sort((a, b) => b - a);
}

/** The year to wrap by default: this year once it has climbs, else the latest year that does. */
export function defaultYear(ascents: Ascent[], today = new Date()): number | null {
	const years = availableYears(ascents);
	return years.includes(today.getUTCFullYear()) ? today.getUTCFullYear() : (years[0] ?? null);
}

function streakAndBreak(days: string[]) {
	const sorted = [...days].sort();
	let longestBreak: YearReview['longestBreak'] = null;
	for (let i = 1; i < sorted.length; i++) {
		const gap = dayIndex(sorted[i]) - dayIndex(sorted[i - 1]) - 1;
		if (gap > 0 && (!longestBreak || gap > longestBreak.days))
			longestBreak = { days: gap, from: sorted[i - 1], to: sorted[i] };
	}
	// Weeks start on Monday; count runs of consecutive weeks with at least one climbing day.
	const weekOf = (d: string) => Math.floor((dayIndex(d) + 3) / 7);
	const weeks = [...new Set(sorted.map(weekOf))].sort((a, b) => a - b);
	const firstDayOfWeek = new Map<number, string>();
	const lastDayOfWeek = new Map<number, string>();
	for (const d of sorted) {
		if (!firstDayOfWeek.has(weekOf(d))) firstDayOfWeek.set(weekOf(d), d);
		lastDayOfWeek.set(weekOf(d), d);
	}
	let best: YearReview['longestWeekStreak'] = null;
	let start = 0;
	for (let i = 0; i < weeks.length; i++) {
		if (i > 0 && weeks[i] !== weeks[i - 1] + 1) start = i;
		const len = i - start + 1;
		if (!best || len > best.weeks)
			best = { weeks: len, from: firstDayOfWeek.get(weeks[start])!, to: lastDayOfWeek.get(weeks[i])! };
	}
	return { longestBreak, longestWeekStreak: best };
}

function choosePersonality(w: Omit<YearReview, 'personality' | 'facts'>): Personality {
	const t = w.totals;
	const working = t.ascents ? t.attempts / t.ascents : 0;
	const firstGoSends = w.ticks.filter((k) => FIRST_GO.has(k.kind)).reduce((s, k) => s + k.count, 0);
	const firstGo = t.sends ? firstGoSends / t.sends : 0;
	const topCragShare = t.days && w.topCrags[0] ? w.topCrags[0].days / t.days : 0;
	const perDay = t.days ? t.ascents / t.days : 0;
	const disc = (d: Discipline) => (t.ascents ? (w.disciplines.find((x) => x.discipline === d)?.count ?? 0) / t.ascents : 0);
	const pct = (n: number) => `${Math.round(n * 100)}%`;

	const candidates: (Personality & { strength: number })[] = [
		{
			id: 'projector',
			title: 'The Projector',
			tagline: 'Patience is a grade too.',
			evidence: `${pct(working)} of your logs were work-in-progress burns${w.project ? `, and ${w.project.climb.route} finally went` : ''}.`,
			strength: working >= 0.35 ? working + (w.project ? 0.2 : 0) : 0
		},
		{
			id: 'onsight',
			title: 'The Onsight Hunter',
			tagline: 'First go or no go.',
			evidence: `${pct(firstGo)} of your sends were onsights or flashes.`,
			strength: firstGo >= 0.45 ? firstGo : 0
		},
		{
			id: 'globetrotter',
			title: 'The Globetrotter',
			tagline: 'Have chalk bag, will travel.',
			// CSV exports carry no coordinates, so trips can be zero even for a well-travelled climber.
			evidence: w.trips.length
				? `${t.countries === 1 ? '1 country' : `${t.countries} countries`} and ${count(w.trips.length, 'trip')} away from home rock.`
				: `${t.countries} countries in one year.`,
			strength: t.countries >= 3 || w.trips.length >= 3 ? 0.5 + 0.1 * Math.max(t.countries, w.trips.length) : 0
		},
		{
			id: 'metres',
			title: 'The Metre Machine',
			tagline: 'Metres in the bank, pitch after pitch.',
			evidence: `${perDay.toFixed(1)} routes per climbing day, ${t.ascents} logs in total.`,
			strength: perDay >= 4 || t.ascents >= 250 ? 0.5 + perDay / 20 : 0
		},
		{
			id: 'local',
			title: 'The Local Legend',
			tagline: 'They should name a sector after you.',
			evidence: `${pct(topCragShare)} of your days were at ${w.topCrags[0]?.name ?? 'one crag'}.`,
			strength: topCragShare >= 0.45 ? topCragShare : 0
		},
		{
			id: 'boulder',
			title: 'The Boulder Gremlin',
			tagline: 'Why climb 30 metres when four will do?',
			evidence: `${pct(disc('boulder'))} of your logs were boulders.`,
			strength: disc('boulder') >= 0.6 ? disc('boulder') : 0
		},
		{
			id: 'trad',
			title: 'The Gear Wizard',
			tagline: 'Every cam placed, every nut cleaned.',
			evidence: `${pct(disc('trad'))} of your logs were on trad.`,
			strength: disc('trad') >= 0.5 ? disc('trad') : 0
		},
		{
			id: 'weekend',
			title: 'The Weekend Warrior',
			tagline: 'Desk Monday to Friday, crag Saturday and Sunday.',
			evidence: `${pct(w.weekendShare)} of your climbing days fell on a weekend.`,
			strength: w.weekendShare >= 0.75 ? w.weekendShare - 0.1 : 0
		}
	];
	const best = candidates.sort((a, b) => b.strength - a.strength)[0];
	if (best.strength > 0) {
		const { strength: _, ...p } = best;
		return p;
	}
	return {
		id: 'allrounder',
		title: 'The All-Rounder',
		tagline: 'A bit of everything, a lot of fun.',
		evidence: `${count(t.days, 'day')}, ${count(t.crags, 'crag')} and ${count(t.sends, 'send')}, no single habit dominates.`
	};
}

/** The hero always shows exactly this many facts, so switching years never reflows the page. */
export const FACT_COUNT = 6;

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDay = (iso: string) => `${Number(iso.slice(8, 10))} ${SHORT_MONTHS[Number(iso.slice(5, 7)) - 1]}`;
/** Bilingual theCrag names (`Goat Roof/Κατσίκα`) read better as their first half in a sentence. */
const routeName = (name: string) => name.split('/')[0].trim() || name;

/** `5 routes`, or `6 logs on 2 routes` when some routes got more than one go. */
export function dayLoad(day: { ascents: number; routes: string[] }): string {
	const routes = count(day.routes.length, 'route');
	return day.ascents === day.routes.length ? routes : `${count(day.ascents, 'log')} on ${routes}`;
}

/**
 * Up to FACT_COUNT one-liners for the hero. Year-specific highlights come first, in priority
 * order; steady facts that any year with a climb can produce fill the rest, so the count only
 * drops for the tiniest logbooks.
 */
function buildFacts(w: Omit<YearReview, 'facts'>): string[] {
	const t = w.totals;
	const highlights: (string | false | null | undefined)[] = [];
	const steady: (string | false | null | undefined)[] = [];

	if (t.metres >= 100) {
		const caps = t.metres / EL_CAP_M;
		highlights.push(
			caps >= 1
				? `You climbed ${Math.round(t.metres).toLocaleString('en')} metres, El Capitan ${caps.toFixed(1)} times over.`
				: `You climbed ${Math.round(t.metres).toLocaleString('en')} metres, ${Math.round(caps * 100)}% of the way up El Capitan.`
		);
	}
	// Hardest sends always carry a score: unscored sends never compete for hardest.
	if (w.hardest && w.previous?.hardest && w.hardest.score! > w.previous.hardest.score!)
		highlights.push(`New hardest grade: ${w.hardest.grade}, up from ${w.previous.hardest.grade} in ${w.previous.year}.`);
	if (w.previous && w.previous.days > 0 && t.days !== w.previous.days) {
		const delta = t.days - w.previous.days;
		highlights.push(`${count(Math.abs(delta), `${delta > 0 ? 'more' : 'fewer'} climbing day`)} than ${w.previous.year}.`);
	}
	if (w.longestWeekStreak && w.longestWeekStreak.weeks >= 3)
		highlights.push(`${w.longestWeekStreak.weeks} weeks in a row with rock under your fingers.`);
	if (w.bestDay && w.bestDay.ascents >= 5)
		highlights.push(`Your biggest day: ${dayLoad(w.bestDay)} at ${w.bestDay.crag ?? 'the crag'}.`);
	if (w.newCrags > 0) highlights.push(`${count(w.newCrags, 'crag')} you'd never climbed at before.`);
	if (w.classics.count > 0) highlights.push(`${count(w.classics.count, 'classic')} ticked.`);
	if (w.farthest && w.farthest.km >= 150)
		highlights.push(`Farthest from home: ${w.farthest.name}, ${Math.round(w.farthest.km).toLocaleString('en')} km away.`);

	if (w.peakMonth != null) steady.push(`${MONTHS[w.peakMonth]} was your biggest month.`);
	if (w.hardest) steady.push(`Hardest send: ${routeName(w.hardest.route)}, ${w.hardest.grade}.`);
	if (t.sends > 0) steady.push(`${count(t.sends, 'send')} from ${count(t.ascents, 'log')}.`);
	if (w.partners[0]) steady.push(`${w.partners[0].name} shared the rope on ${count(w.partners[0].days, 'day')}.`);
	const busiest = w.weekdays.indexOf(Math.max(...w.weekdays));
	if (t.days > 1 && w.weekdays[busiest] > 0) steady.push(`${WEEKDAYS[busiest]} was your favourite day to climb.`);
	if (w.firstClimb) steady.push(`First climb of the year: ${routeName(w.firstClimb.route)}, ${shortDay(w.firstClimb.date)}.`);
	if (w.lastClimb && w.lastClimb.ascentId !== w.firstClimb?.ascentId)
		steady.push(`Last climb of the year: ${routeName(w.lastClimb.route)}, ${shortDay(w.lastClimb.date)}.`);
	if (t.routes > 0) steady.push(`${count(t.routes, 'different route')} across ${count(t.crags, 'crag')}.`);

	return [...highlights, ...steady].filter((f): f is string => typeof f === 'string').slice(0, FACT_COUNT);
}

export const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

type CragStat = { first: Ascent; days: Set<string>; ascents: number; sends: number };
type Tally = { name: string; days: Set<string>; ascents: number };

const cragKey = (a: Ascent) => a.crag?.id ?? a.crag?.name ?? null;

/** Days, logs, and sends per crag, keyed by crag id (or name, for CSV imports). */
function cragStats(ascents: Ascent[]): Map<string, CragStat> {
	const stats = new Map<string, CragStat>();
	for (const a of ascents) {
		const key = cragKey(a);
		if (!key) continue;
		const c = stats.get(key) ?? { first: a, days: new Set(), ascents: 0, sends: 0 };
		c.days.add(a.date);
		c.ascents++;
		if (a.isSend) c.sends++;
		stats.set(key, c);
	}
	return stats;
}

/** Days and logs per name (a country, a partner). `caseless` merges names that differ only in case. */
function tallyBy(ascents: Ascent[], names: (a: Ascent) => (string | null)[], caseless = false): Map<string, Tally> {
	const stats = new Map<string, Tally>();
	for (const a of ascents) {
		for (const name of names(a)) {
			if (!name) continue;
			const key = caseless ? name.toLowerCase() : name;
			const t = stats.get(key) ?? { name, days: new Set(), ascents: 0 };
			t.days.add(a.date);
			t.ascents++;
			stats.set(key, t);
		}
	}
	return stats;
}

const busiestFirst = <T extends { days: number; ascents: number }>(a: T, b: T) => b.days - a.days || b.ascents - a.ascents;

/**
 * Home is the most-visited crag with coordinates. Trips are runs of days 150 km or more from it,
 * with gaps of up to four days; the farthest crag is measured from home too.
 */
function homeAndTrips(ascents: Ascent[], crags: Map<string, CragStat>) {
	const located = [...crags.values()].filter((c) => c.first.crag?.lat != null).sort((a, b) => b.days.size - a.days.size);
	const homeCrag = located[0]?.first.crag;
	const home = homeCrag ? { name: homeCrag.name, lat: homeCrag.lat!, lon: homeCrag.lon! } : null;
	const trips: YearReview['trips'] = [];
	let farthest: YearReview['farthest'] = null;
	if (!home) return { located, home, trips, farthest };

	const awayDays = new Map<string, Ascent[]>();
	for (const a of ascents) {
		if (a.crag?.lat == null || a.crag.lon == null) continue;
		const d = km(home, { lat: a.crag.lat, lon: a.crag.lon });
		if (!farthest || d > farthest.km) farthest = { name: a.crag.name, country: a.country, km: Math.round(d) };
		if (d >= 150) push(awayDays, a.date, a);
	}
	const toTrip = (run: string[]) => {
		const list = run.flatMap((d) => awayDays.get(d)!);
		const name = mostCommon(list.map((a) => a.crag!.name))!;
		const lead = list.find((a) => a.crag!.name === name)!.crag!;
		return {
			name,
			country: mostCommon(list.map((a) => a.country ?? '')) || null,
			from: run[0],
			to: run[run.length - 1],
			days: run.length,
			ascents: list.length,
			km: Math.round(km(home, { lat: lead.lat!, lon: lead.lon! }))
		};
	};
	let run: string[] = [];
	for (const d of [...awayDays.keys()].sort()) {
		if (run.length && dayIndex(d) - dayIndex(run[run.length - 1]) > 4) {
			trips.push(toTrip(run));
			run = [];
		}
		run.push(d);
	}
	if (run.length) trips.push(toTrip(run));
	trips.sort((a, b) => b.days - a.days || b.km - a.km);
	return { located, home, trips, farthest };
}

/**
 * Project of the year: the route sent this year (for the first time) that took the most sessions,
 * counting earlier years. Unfinished business: the most-worked route still unsent by the year's end.
 */
function projects(all: Ascent[], year: number) {
	const inYear = (a: Ascent) => a.date.startsWith(`${year}-`);
	const yearEnd = `${year}-12-31`;
	const triesOf = (list: Ascent[]) => list.reduce((s, a) => s + tries(a), 0);
	// Ranking counts an unrecorded ascent as one try; the review only reports tries someone recorded.
	const reported = (list: Ascent[], total: number) => (list.some((a) => a.tries != null) ? total : null);
	let project: YearReview['project'] = null;
	let unfinished: YearReview['unfinished'] = null;
	let projectTries = 0;
	let unfinishedTries = 0;

	for (const list of groupBy(all, (a) => a.route.id).values()) {
		const history = [...list].sort(chronological);
		const send = history.find((a) => a.isSend && inYear(a));
		if (send) {
			// Ignore an earlier send: then this year's tick is a repeat, not a project.
			if (history.some((a) => a.isSend && a.date < send.date)) continue;
			const work = history.filter((a) => a.date <= send.date);
			const sessions = daysOf(work);
			const total = triesOf(work);
			if (sessions < 2 && total < 3) continue;
			const better =
				!project ||
				(sessions - project.sessions || total - projectTries || (send.route.score ?? 0) - (project.climb.score ?? 0)) > 0;
			if (better) {
				projectTries = total;
				project = {
					climb: toRef(send),
					sessions,
					tries: reported(work, total),
					firstTried: work[0].date,
					spannedYears: work[0].date.slice(0, 4) !== String(year)
				};
			}
		} else if (history.some(inYear) && !history.some((a) => a.isSend && a.date <= yearEnd)) {
			const work = history.filter((a) => a.date <= yearEnd && isWorking(a));
			const sessions = daysOf(work);
			const total = triesOf(work);
			if (sessions < 2 && total < 2) continue;
			const last = work[work.length - 1];
			if (!unfinished || sessions > unfinished.sessions || (sessions === unfinished.sessions && total > unfinishedTries)) {
				unfinishedTries = total;
				unfinished = { climb: toRef(last), sessions, tries: reported(work, total), lastTried: last.date };
			}
		}
	}
	return { project, unfinished };
}

const DISCIPLINES: Discipline[] = ['sport', 'trad', 'boulder', 'other'];

/**
 * One pyramid of graded routes per discipline, biggest pyramid first. Each route counts once, in its
 * best style: a route onsighted in June and repeated in August is one first-go route, not two sends.
 */
function gradePyramid(sends: Ascent[]): YearReview['pyramid'] {
	const best = new Map<string, Ascent>();
	for (const a of sends) {
		const seen = best.get(a.route.id);
		if (!seen || styleRank(a) < styleRank(seen)) best.set(a.route.id, a);
	}
	const pyramid: YearReview['pyramid'] = [];
	for (const discipline of DISCIPLINES) {
		const rows = new Map<string, YearReview['pyramid'][number]['rows'][number]>();
		for (const a of best.values()) {
			if (a.route.discipline !== discipline || a.route.score == null || !a.route.grade) continue;
			// `6a/a+` and `6a+/b` join the bucket of their first grade.
			const grade = firstGrade(a.route.grade) || a.route.grade;
			const row = rows.get(grade) ?? { grade, score: a.route.score, band: bandOf(a.route.score)!, count: 0, firstGo: 0 };
			row.count++;
			if (FIRST_GO.has(a.kind)) row.firstGo++;
			rows.set(grade, row);
		}
		if (rows.size) pyramid.push({ discipline, rows: [...rows.values()].sort((a, b) => b.score - a.score) });
	}
	const routesIn = (p: YearReview['pyramid'][number]) => p.rows.reduce((s, r) => s + r.count, 0);
	return pyramid.sort((a, b) => routesIn(b) - routesIn(a));
}

function monthsOf(ascents: Ascent[]): YearReview['months'] {
	return Array.from({ length: 12 }, (_, month) => {
		const list = ascents.filter((a) => Number(a.date.slice(5, 7)) - 1 === month);
		return {
			month,
			ascents: list.length,
			sends: list.filter((a) => a.isSend).length,
			days: daysOf(list),
			hardestScore: hardestOf(list.filter((a) => a.isSend))?.route.score ?? null
		};
	});
}

/** The day with the most logs (ties: more metres, then the earlier day). */
function bestDayOf(calendar: YearReview['calendar'], byDay: Map<string, Ascent[]>): YearReview['bestDay'] {
	const [best] = [...calendar].sort((a, b) => b.ascents - a.ascents || metresOf(byDay.get(b.date)!) - metresOf(byDay.get(a.date)!));
	if (!best) return null;
	const list = byDay.get(best.date)!;
	return {
		date: best.date,
		ascents: best.ascents,
		sends: best.sends,
		metres: Math.round(metresOf(list)),
		crag: mostCommon(list.map((a) => a.crag?.name ?? '')) || null,
		routes: uniqueBy(list, (a) => a.route.id).map((a) => a.route.name)
	};
}

/** Three-star or "classic" routes sent this year, one entry per route. */
function classicsOf(sends: Ascent[]): YearReview['classics'] {
	const classics = uniqueBy(
		sends.filter((a) => (a.route.stars ?? 0) >= 3 || /classic/i.test(a.quality ?? '')),
		(a) => a.route.id
	);
	return {
		count: classics.length,
		best: classics
			.sort((a, b) => (b.route.stars ?? 0) - (a.route.stars ?? 0) || harder(a, b))
			.slice(0, 3)
			.map(toRef)
	};
}

/** The most common rock type, steepness, and aspect, once at least five logs carry that tag. */
function rockDna(ascents: Ascent[]): YearReview['dna'] {
	const dna: YearReview['dna'] = [];
	for (const category of ['Rock type', 'Steepness', 'Aspect']) {
		const counts = new Map<string, number>();
		let tagged = 0;
		for (const a of ascents) {
			const tags = a.route.tags.filter((t) => t.category === category);
			if (!tags.length) continue;
			tagged++;
			for (const t of tags) inc(counts, t.name);
		}
		const top = byCount(counts)[0];
		if (top && tagged >= 5) dna.push({ category, value: top[0], share: top[1] / tagged });
	}
	return dna;
}

/** Last year's headline numbers, for "up from" comparisons. Hardest compares the same discipline. */
function previousYear(all: Ascent[], year: number, primary: Discipline): YearReview['previous'] {
	const list = all.filter((a) => a.date.startsWith(`${year - 1}-`));
	if (!list.length) return null;
	const hardest = hardestOf(list.filter((a) => a.isSend && a.route.discipline === primary));
	return {
		year: year - 1,
		ascents: list.length,
		sends: list.filter((a) => a.isSend).length,
		days: daysOf(list),
		metres: Math.round(metresOf(list)),
		hardest: hardest ? toRef(hardest) : null
	};
}

export function computeYearReview(all: Ascent[], profile: Profile | null, year: number): YearReview {
	const ascents = all.filter((a) => a.date.startsWith(`${year}-`)).sort(chronological);
	const before = all.filter((a) => a.date < `${year}-01-01`);
	const sends = ascents.filter((a) => a.isSend);
	const byDay = groupBy(ascents, (a) => a.date);
	const days = [...byDay.keys()];

	// Places and people. "New" needs history: with no earlier logs, nothing counts as new.
	const crags = cragStats(ascents);
	const seenCrags = new Set(before.map(cragKey));
	const seenCountries = new Set(before.map((a) => a.country));
	const countries = tallyBy(ascents, (a) => [a.country]);
	const partners = tallyBy(ascents, (a) => a.partners, true);
	const sectors = new Set(ascents.filter((a) => a.sector).map((a) => `${cragKey(a)}/${a.sector!.id ?? a.sector!.name}`));
	const { located, home, trips, farthest } = homeAndTrips(ascents, crags);

	// Hardest climbs. The headline compares like with like: the discipline you logged most.
	const tickCounts = new Map<TickKind, number>();
	const discCounts = new Map<Discipline, number>();
	for (const a of ascents) {
		inc(tickCounts, a.kind);
		inc(discCounts, a.route.discipline);
	}
	const primary = byCount(discCounts)[0]?.[0] ?? 'sport';
	const hardestByDiscipline = DISCIPLINES.map((d) => hardestOf(sends.filter((a) => a.route.discipline === d)))
		.filter((a): a is Ascent => a != null)
		.sort(harder)
		.map(toRef);
	const hardestFirstGo = hardestOf(sends.filter((a) => FIRST_GO.has(a.kind)));

	// Time
	const months = monthsOf(ascents);
	const [peak] = [...months].sort(busiestFirst);
	const weekdays = [0, 0, 0, 0, 0, 0, 0];
	for (const d of days) weekdays[weekday(d)]++;
	const calendar = days.map((date) => {
		const list = byDay.get(date)!;
		return { date, ascents: list.length, sends: list.filter((a) => a.isSend).length };
	});

	const base: Omit<YearReview, 'personality' | 'facts'> = {
		year,
		climber: profile,
		totals: {
			ascents: ascents.length,
			sends: sends.length,
			attempts: ascents.filter(isWorking).length,
			days: days.length,
			routes: new Set(ascents.map((a) => a.route.id)).size,
			crags: crags.size,
			sectors: sectors.size,
			countries: countries.size,
			metres: Math.round(metresOf(ascents)),
			partners: partners.size
		},
		previous: previousYear(all, year, primary),
		ticks: byCount(tickCounts).map(([kind, count]) => ({ kind, label: TICK_LABELS[kind], count })),
		disciplines: byCount(discCounts).map(([discipline, count]) => ({ discipline, count })),
		hardest: hardestByDiscipline.find((h) => h.discipline === primary) ?? hardestByDiscipline[0] ?? null,
		hardestFirstGo: hardestFirstGo ? toRef(hardestFirstGo) : null,
		hardestByDiscipline,
		topSends: uniqueBy(sends.filter((a) => a.route.score != null).sort(harder), (a) => a.route.id)
			.slice(0, 3)
			.map(toRef),
		styleMix: styleMix(ascents, hardestByDiscipline),
		...projects(all, year),
		pyramid: gradePyramid(sends),
		months,
		peakMonth: peak.days > 0 ? peak.month : null,
		weekdays,
		weekendShare: days.length ? (weekdays[5] + weekdays[6]) / days.length : 0,
		calendar,
		bestDay: bestDayOf(calendar, byDay),
		...streakAndBreak(days),
		topCrags: [...crags.entries()]
			.map(([key, c]) => ({
				name: c.first.crag!.name,
				country: c.first.country,
				url: c.first.crag!.url,
				days: c.days.size,
				ascents: c.ascents,
				sends: c.sends,
				isNew: before.length > 0 && !seenCrags.has(key)
			}))
			.sort(busiestFirst)
			.slice(0, 5),
		countries: [...countries.values()]
			.map((c) => ({
				name: c.name,
				days: c.days.size,
				ascents: c.ascents,
				isNew: before.length > 0 && !seenCountries.has(c.name)
			}))
			.sort(busiestFirst),
		places: located.map((c) => ({
			name: c.first.crag!.name,
			country: c.first.country,
			lat: c.first.crag!.lat!,
			lon: c.first.crag!.lon!,
			days: c.days.size
		})),
		newCrags: before.length ? [...crags.keys()].filter((k) => !seenCrags.has(k)).length : 0,
		home,
		trips,
		farthest,
		firstClimb: ascents.length ? toRef(ascents[0]) : null,
		lastClimb: ascents.length ? toRef(ascents[ascents.length - 1]) : null,
		classics: classicsOf(sends),
		dna: rockDna(ascents),
		partners: [...partners.values()]
			.map((p) => ({ name: p.name, days: p.days.size, ascents: p.ascents }))
			.sort(busiestFirst)
			.slice(0, 5)
	};
	const withPersonality = { ...base, personality: choosePersonality(base) };
	return { ...withPersonality, facts: buildFacts(withPersonality) };
}
