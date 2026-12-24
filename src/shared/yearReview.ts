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
		tries: number;
		firstTried: string;
		spannedYears: boolean;
	} | null;
	unfinished: {
		climb: ClimbRef;
		sessions: number;
		tries: number;
		lastTried: string;
	} | null;
	pyramid: {
		discipline: Discipline;
		rows: { grade: string; score: number; band: number | null; count: number; firstGo: number }[];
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
const EL_CAP_M = 900;

const dayIndex = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY;
const weekday = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7; // Mon=0
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const byCount = <T>(m: Map<T, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
const inc = <K>(m: Map<K, number>, k: K, by = 1) => m.set(k, (m.get(k) ?? 0) + by);
const tries = (a: Ascent) => a.tries ?? 1;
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

/** Harder first; ties go to first-go ticks, then the earlier date. */
function harder(a: Ascent, b: Ascent): number {
	return (
		(b.route.score ?? -1) - (a.route.score ?? -1) ||
		Number(FIRST_GO.has(b.kind)) - Number(FIRST_GO.has(a.kind)) ||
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
	const share = (kinds: TickKind[]) =>
		t.ascents ? w.ticks.filter((k) => kinds.includes(k.kind)).reduce((s, k) => s + k.count, 0) / t.ascents : 0;
	const working = t.ascents ? t.attempts / t.ascents : 0;
	const firstGo = t.sends ? share(['onsight', 'flash']) * (t.ascents / t.sends) : 0;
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
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDay = (iso: string) => `${Number(iso.slice(8, 10))} ${SHORT_MONTHS[Number(iso.slice(5, 7)) - 1]}`;
/** Bilingual theCrag names (`Kiklopes/Κύκλωπες`) read better as their first half in a sentence. */
const routeName = (name: string) => name.split('/')[0].trim() || name;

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
	if (w.hardest && w.previous?.hardest && (w.hardest.score ?? 0) > (w.previous.hardest.score ?? 0))
		highlights.push(`New high point: ${w.hardest.grade}, up from ${w.previous.hardest.grade} in ${w.previous.year}.`);
	if (w.previous && w.previous.days > 0 && t.days !== w.previous.days) {
		const delta = t.days - w.previous.days;
		highlights.push(`${count(Math.abs(delta), `${delta > 0 ? 'more' : 'fewer'} climbing day`)} than ${w.previous.year}.`);
	}
	if (w.longestWeekStreak && w.longestWeekStreak.weeks >= 3)
		highlights.push(`${w.longestWeekStreak.weeks} weeks in a row with rock under your fingers.`);
	if (w.bestDay && w.bestDay.ascents >= 5)
		highlights.push(`Your biggest day: ${w.bestDay.ascents} routes at ${w.bestDay.crag ?? 'the crag'}.`);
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

export function computeYearReview(all: Ascent[], profile: Profile | null, year: number): YearReview {
	const inYear = (a: Ascent) => a.date.startsWith(`${year}-`);
	const ascents = all.filter(inYear).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
	const before = all.filter((a) => a.date < `${year}-01-01`);
	const sends = ascents.filter((a) => a.isSend);
	const days = [...new Set(ascents.map((a) => a.date))];
	const metresOf = (list: Ascent[]) => list.reduce((s, a) => s + (a.route.heightM ?? 0), 0);

	// Places and people
	const cragKey = (a: Ascent) => a.crag?.id ?? a.crag?.name ?? null;
	const seenCrags = new Set(before.map(cragKey).filter(Boolean));
	const seenCountries = new Set(before.map((a) => a.country).filter(Boolean));
	const cragStats = new Map<string, { a: Ascent; days: Set<string>; ascents: number; sends: number }>();
	const sectors = new Set<string>();
	const countryStats = new Map<string, { days: Set<string>; ascents: number }>();
	const partnerStats = new Map<string, { name: string; days: Set<string>; ascents: number }>();
	for (const a of ascents) {
		const key = cragKey(a);
		if (key) {
			const c = cragStats.get(key) ?? { a, days: new Set(), ascents: 0, sends: 0 };
			c.days.add(a.date);
			c.ascents++;
			if (a.isSend) c.sends++;
			cragStats.set(key, c);
		}
		if (a.sector) sectors.add(`${key}/${a.sector.id ?? a.sector.name}`);
		if (a.country) {
			const c = countryStats.get(a.country) ?? { days: new Set(), ascents: 0 };
			c.days.add(a.date);
			c.ascents++;
			countryStats.set(a.country, c);
		}
		for (const p of a.partners) {
			const c = partnerStats.get(p.toLowerCase()) ?? { name: p, days: new Set(), ascents: 0 };
			c.days.add(a.date);
			c.ascents++;
			partnerStats.set(p.toLowerCase(), c);
		}
	}
	const topCrags = [...cragStats.entries()]
		.map(([key, c]) => ({
			name: c.a.crag!.name,
			country: c.a.country,
			url: c.a.crag!.url,
			days: c.days.size,
			ascents: c.ascents,
			sends: c.sends,
			isNew: before.length > 0 && !seenCrags.has(key)
		}))
		.sort((a, b) => b.days - a.days || b.ascents - a.ascents)
		.slice(0, 5);

	// Home is the most-visited crag with coordinates; trips are runs of days far from it.
	const located = [...cragStats.values()]
		.filter((c) => c.a.crag?.lat != null)
		.sort((a, b) => b.days.size - a.days.size);
	const homeCrag = located[0]?.a.crag;
	const home = homeCrag ? { name: homeCrag.name, lat: homeCrag.lat!, lon: homeCrag.lon! } : null;
	const trips: YearReview['trips'] = [];
	let farthest: YearReview['farthest'] = null;
	if (home) {
		const awayDays = new Map<string, Ascent[]>();
		for (const a of ascents) {
			if (a.crag?.lat == null || a.crag.lon == null) continue;
			const d = km(home, { lat: a.crag.lat, lon: a.crag.lon });
			if (!farthest || d > farthest.km) farthest = { name: a.crag.name, country: a.country, km: Math.round(d) };
			if (d >= 150) awayDays.set(a.date, [...(awayDays.get(a.date) ?? []), a]);
		}
		const sortedAway = [...awayDays.keys()].sort();
		let run: string[] = [];
		const flush = () => {
			if (!run.length) return;
			const list = run.flatMap((d) => awayDays.get(d)!);
			const names = byCount(list.reduce((m, a) => inc(m, a.crag!.name), new Map<string, number>()));
			const countries = byCount(list.reduce((m, a) => inc(m, a.country ?? ''), new Map<string, number>()));
			const lead = list.find((a) => a.crag!.name === names[0][0])!;
			trips.push({
				name: names[0][0],
				country: countries[0][0] || null,
				from: run[0],
				to: run[run.length - 1],
				days: run.length,
				ascents: list.length,
				km: Math.round(km(home, { lat: lead.crag!.lat!, lon: lead.crag!.lon! }))
			});
			run = [];
		};
		for (const d of sortedAway) {
			if (run.length && dayIndex(d) - dayIndex(run[run.length - 1]) > 4) flush();
			run.push(d);
		}
		flush();
		trips.sort((a, b) => b.days - a.days || b.km - a.km);
	}

	// Ticks and disciplines
	const tickCounts = new Map<TickKind, number>();
	const discCounts = new Map<Discipline, number>();
	for (const a of ascents) {
		inc(tickCounts, a.kind);
		inc(discCounts, a.route.discipline);
	}

	// Hardest climbs. The headline compares like with like: the discipline you logged most.
	const primary = byCount(discCounts)[0]?.[0] ?? 'sport';
	const hardestByDiscipline = (['sport', 'trad', 'boulder', 'other'] as Discipline[])
		.map((d) => hardestOf(sends.filter((a) => a.route.discipline === d)))
		.filter((a): a is Ascent => a != null)
		.sort(harder)
		.map(toRef);

	const routesSeen = new Set<string>();
	const topSends = sends
		.filter((a) => a.route.score != null)
		.sort(harder)
		.filter((a) => !routesSeen.has(a.route.id) && !!routesSeen.add(a.route.id))
		.slice(0, 3)
		.map(toRef);

	// Project of the year: the sent route that took the most sessions, counting earlier years.
	const byRoute = new Map<string, Ascent[]>();
	for (const a of all) byRoute.set(a.route.id, [...(byRoute.get(a.route.id) ?? []), a]);
	let project: YearReview['project'] = null;
	let unfinished: YearReview['unfinished'] = null;
	for (const list of byRoute.values()) {
		const history = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
		const send = history.find((a) => a.isSend && inYear(a));
		if (send) {
			// Ignore an earlier send: then this year's tick is a repeat, not a project.
			if (history.some((a) => a.isSend && a.date < send.date)) continue;
			const work = history.filter((a) => a.date <= send.date);
			const sessions = new Set(work.map((a) => a.date)).size;
			const total = work.reduce((s, a) => s + tries(a), 0);
			if (sessions < 2 && total < 3) continue;
			const better =
				!project ||
				(sessions - project.sessions ||
					total - project.tries ||
					(send.route.score ?? 0) - (project.climb.score ?? 0)) > 0;
			if (better)
				project = {
					climb: toRef(send),
					sessions,
					tries: total,
					firstTried: work[0].date,
					spannedYears: work[0].date.slice(0, 4) !== String(year)
				};
		} else if (history.some(inYear) && !history.some((a) => a.isSend && a.date <= `${year}-12-31`)) {
			const work = history.filter((a) => a.date <= `${year}-12-31` && isWorking(a));
			const sessions = new Set(work.map((a) => a.date)).size;
			const total = work.reduce((s, a) => s + tries(a), 0);
			if (sessions < 2 && total < 2) continue;
			const last = work[work.length - 1];
			if (
				!unfinished ||
				sessions > unfinished.sessions ||
				(sessions === unfinished.sessions && total > unfinished.tries)
			)
				unfinished = { climb: toRef(last), sessions, tries: total, lastTried: last.date };
		}
	}

	// Grade pyramid of sends, one per discipline
	const pyramid: YearReview['pyramid'] = [];
	for (const d of ['sport', 'trad', 'boulder', 'other'] as Discipline[]) {
		const rows = new Map<string, YearReview['pyramid'][number]['rows'][number]>();
		for (const a of sends) {
			if (a.route.discipline !== d || a.route.score == null || !a.route.grade) continue;
			// `6a/a+` and `6a+/b` join the bucket of their first grade.
			const label = firstGrade(a.route.grade) || a.route.grade;
			const row = rows.get(label) ?? {
				grade: label,
				score: a.route.score,
				band: bandOf(a.route.score),
				count: 0,
				firstGo: 0
			};
			row.count++;
			if (FIRST_GO.has(a.kind)) row.firstGo++;
			rows.set(label, row);
		}
		if (rows.size) pyramid.push({ discipline: d, rows: [...rows.values()].sort((a, b) => b.score - a.score) });
	}
	pyramid.sort((a, b) => b.rows.reduce((s, r) => s + r.count, 0) - a.rows.reduce((s, r) => s + r.count, 0));

	// Time
	const months: YearReview['months'] = Array.from({ length: 12 }, (_, month) => {
		const list = ascents.filter((a) => Number(a.date.slice(5, 7)) - 1 === month);
		return {
			month,
			ascents: list.length,
			sends: list.filter((a) => a.isSend).length,
			days: new Set(list.map((a) => a.date)).size,
			hardestScore: hardestOf(list.filter((a) => a.isSend))?.route.score ?? null
		};
	});
	const peak = [...months].sort((a, b) => b.days - a.days || b.ascents - a.ascents)[0];
	const weekdays = [0, 0, 0, 0, 0, 0, 0];
	for (const d of days) weekdays[weekday(d)]++;
	const calendar = days.sort().map((date) => {
		const list = ascents.filter((a) => a.date === date);
		return { date, ascents: list.length, sends: list.filter((a) => a.isSend).length };
	});
	const bestDayEntry = [...calendar].sort(
		(a, b) =>
			b.ascents - a.ascents ||
			metresOf(ascents.filter((x) => x.date === b.date)) - metresOf(ascents.filter((x) => x.date === a.date))
	)[0];
	const bestDayList = bestDayEntry ? ascents.filter((a) => a.date === bestDayEntry.date) : [];

	// Classics and crag DNA
	const classicRoutes = new Map<string, Ascent>();
	for (const a of sends)
		if ((a.route.stars ?? 0) >= 3 || /classic/i.test(a.quality ?? ''))
			if (!classicRoutes.has(a.route.id)) classicRoutes.set(a.route.id, a);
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

	const prevYear = year - 1;
	const prevList = all.filter((a) => a.date.startsWith(`${prevYear}-`));
	const previous = prevList.length
		? {
				year: prevYear,
				ascents: prevList.length,
				sends: prevList.filter((a) => a.isSend).length,
				days: new Set(prevList.map((a) => a.date)).size,
				metres: Math.round(metresOf(prevList)),
				hardest: (() => {
					const h = hardestOf(prevList.filter((a) => a.isSend && a.route.discipline === primary));
					return h ? toRef(h) : null;
				})()
			}
		: null;

	const base: Omit<YearReview, 'personality' | 'facts'> = {
		year,
		climber: profile,
		totals: {
			ascents: ascents.length,
			sends: sends.length,
			attempts: ascents.filter(isWorking).length,
			days: days.length,
			routes: new Set(ascents.map((a) => a.route.id)).size,
			crags: cragStats.size,
			sectors: sectors.size,
			countries: countryStats.size,
			metres: Math.round(metresOf(ascents)),
			partners: partnerStats.size
		},
		previous,
		ticks: byCount(tickCounts).map(([kind, count]) => ({ kind, label: TICK_LABELS[kind], count })),
		disciplines: byCount(discCounts).map(([discipline, count]) => ({ discipline, count })),
		hardest: hardestByDiscipline.find((h) => h.discipline === primary) ?? hardestByDiscipline[0] ?? null,
		hardestFirstGo: (() => {
			const h = hardestOf(sends.filter((a) => FIRST_GO.has(a.kind)));
			return h ? toRef(h) : null;
		})(),
		hardestByDiscipline,
		topSends,
		styleMix: styleMix(ascents, hardestByDiscipline),
		project,
		unfinished,
		pyramid,
		months,
		peakMonth: peak && peak.days > 0 ? peak.month : null,
		weekdays,
		weekendShare: days.length ? (weekdays[5] + weekdays[6]) / days.length : 0,
		calendar,
		bestDay: bestDayEntry
			? {
					date: bestDayEntry.date,
					ascents: bestDayEntry.ascents,
					sends: bestDayEntry.sends,
					metres: Math.round(metresOf(bestDayList)),
					crag: byCount(bestDayList.reduce((m, a) => inc(m, a.crag?.name ?? ''), new Map<string, number>()))[0]?.[0] || null,
					routes: bestDayList.map((a) => a.route.name)
				}
			: null,
		...streakAndBreak(days),
		topCrags,
		countries: [...countryStats.entries()]
			.map(([name, c]) => ({
				name,
				days: c.days.size,
				ascents: c.ascents,
				isNew: before.length > 0 && !seenCountries.has(name)
			}))
			.sort((a, b) => b.days - a.days || b.ascents - a.ascents),
		places: located.map((c) => ({
			name: c.a.crag!.name,
			country: c.a.country,
			lat: c.a.crag!.lat!,
			lon: c.a.crag!.lon!,
			days: c.days.size
		})),
		newCrags: before.length ? [...cragStats.keys()].filter((k) => !seenCrags.has(k)).length : 0,
		home,
		trips,
		farthest,
		firstClimb: ascents[0] ? toRef(ascents[0]) : null,
		lastClimb: ascents.length ? toRef(ascents[ascents.length - 1]) : null,
		classics: {
			count: classicRoutes.size,
			best: [...classicRoutes.values()]
				.sort((a, b) => (b.route.stars ?? 0) - (a.route.stars ?? 0) || harder(a, b))
				.slice(0, 3)
				.map(toRef)
		},
		dna,
		partners: [...partnerStats.values()]
			.map((p) => ({ name: p.name, days: p.days.size, ascents: p.ascents }))
			.sort((a, b) => b.days - a.days || b.ascents - a.ascents)
			.slice(0, 5)
	};
	const withPersonality = { ...base, personality: choosePersonality(base) };
	return { ...withPersonality, facts: buildFacts(withPersonality) };
}
