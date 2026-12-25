/**
 * A synthetic, deterministic logbook for the demo mode and tests. Every crag, route and
 * partner here is invented; coordinates only place them plausibly on a map.
 */
import { gradeScore } from './grades.ts';
import { classifyTick } from './ticks.ts';
import type { Ascent, Logbook, Place } from './types.ts';

function rng(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const crag = (id: string, name: string, lat: number, lon: number): Place => ({
	id,
	name,
	url: null,
	lat,
	lon
});

const CRAGS = {
	home: { crag: crag('c1', 'Limestone Gully', 38.05, 23.7), country: 'Atlantis', weight: 6 },
	second: { crag: crag('c2', 'The Orange Wall', 38.2, 23.9), country: 'Atlantis', weight: 3 },
	boulders: { crag: crag('c3', 'Pebble Forest', 38.1, 23.55), country: 'Atlantis', weight: 1 },
	trip: { crag: crag('c4', 'Canyon of Echoes', 42.3, 0.1), country: 'Hesperia', weight: 0 },
	trip2: { crag: crag('c5', 'Seacliff Point', 36.8, 25.4), country: 'Atlantis', weight: 0 }
};

const ADJ = ['Silent', 'Crimson', 'Lazy', 'Electric', 'Hidden', 'Golden', 'Broken', 'Wild', 'Tiny', 'Midnight', 'Salty', 'Velvet'];
const NOUN = ['Arete', 'Dihedral', 'Tufa', 'Goat', 'Lizard', 'Pocket', 'Roof', 'Dyno', 'Crack', 'Oracle', 'Fig Tree', 'Kraken'];
const SPORT = ['5c', '6a', '6a+', '6b', '6b+', '6c', '6c+', '7a', '7a+', '7b'];
const BOULDER = ['5', '5+', '6A', '6A+', '6B', '6B+', '6C', '7A'];
const PARTNERS = ['Alex R.', 'Mira K.', 'Theo P.', 'Sam W.'];

export function demoLogbook(year = new Date().getUTCFullYear()): Logbook {
	const rand = rng(year);
	const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
	const ascents: Ascent[] = [];
	let n = 0;
	const routes = new Map<string, { name: string; grade: string; height: number; stars: number }>();

	const routeAt = (key: string, discipline: 'sport' | 'boulder', level: number) => {
		const ladder = discipline === 'sport' ? SPORT : BOULDER;
		const grade = ladder[Math.max(0, Math.min(ladder.length - 1, level))];
		const id = `${key}-${discipline}-${grade}-${Math.floor(rand() * 4)}`;
		if (!routes.has(id))
			routes.set(id, {
				name: `${pick(ADJ)} ${pick(NOUN)}`,
				grade,
				height: discipline === 'sport' ? 12 + Math.round(rand() * 25) : 4,
				stars: Math.floor(rand() * 4)
			});
		return id;
	};

	const log = (date: string, cragKey: keyof typeof CRAGS, routeId: string, tick: string, tries: number, partner?: string) => {
		const r = routes.get(routeId)!;
		const place = CRAGS[cragKey];
		const discipline = routeId.includes('-boulder-') ? 'boulder' : 'sport';
		// Every demo grade is on theCrag's ladders, so it always has a score.
		const score = gradeScore(r.grade, discipline)!;
		ascents.push({
			id: `demo-${++n}`,
			date,
			tick,
			...classifyTick(tick),
			tries,
			url: null,
			quality: r.stars === 3 ? 'Classic' : null,
			partners: partner ? [partner] : [],
			route: {
				id: routeId,
				name: r.name,
				grade: r.grade,
				score,
				discipline,
				style: discipline === 'sport' ? 'Sport' : 'Boulder',
				heightM: r.height,
				stars: r.stars,
				url: null,
				tags: [
					{ category: 'Rock type', name: cragKey === 'trip' ? 'Conglomerate' : 'Limestone' },
					{ category: 'Steepness', name: score > 260 ? 'Overhanging' : 'Vertical' },
					{ category: 'Aspect', name: pick(['S', 'SW', 'SE', 'W']) }
				]
			},
			crag: place.crag,
			sector: null,
			country: place.country
		});
	};

	for (const y of [year - 1, year]) {
		const progress = y === year ? 1 : 0;
		const project = routeAt('home', 'sport', 8 + progress);
		let projectSessions = 0;
		for (let day = 0; day < 365; day++) {
			const date = new Date(Date.UTC(y, 0, 1 + day));
			const iso = date.toISOString().slice(0, 10);
			const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
			const month = date.getUTCMonth();
			const summerLull = month === 7 ? 0.3 : 1;
			const trip = y === year && month === 4 && date.getUTCDate() >= 10 && date.getUTCDate() <= 16;
			const island = y === year && month === 8 && date.getUTCDate() >= 20 && date.getUTCDate() <= 23;
			const goes = trip || island || rand() < (weekend ? 0.5 : 0.06) * summerLull;
			if (!goes) continue;

			const where: keyof typeof CRAGS = trip
				? 'trip'
				: island
					? 'trip2'
					: rand() < 0.6
						? 'home'
						: rand() < 0.75
							? 'second'
							: 'boulders';
			const partner = rand() < 0.6 ? pick(PARTNERS) : undefined;
			const discipline = where === 'boulders' ? 'boulder' : 'sport';
			const routesToday = discipline === 'boulder' ? 5 + Math.floor(rand() * 5) : 2 + Math.floor(rand() * 4);
			const skill = 4 + progress + Math.floor(month / 6) * progress;

			for (let i = 0; i < routesToday; i++) {
				const level = skill - 3 + Math.floor(rand() * 4);
				const id = routeAt(where, discipline, level);
				const roll = rand();
				const tick = level <= skill - 2 ? (roll < 0.3 ? 'Onsight' : roll < 0.45 ? 'Flash' : 'Red point') : roll < 0.4 ? 'Hang dog' : roll < 0.7 ? 'Red point' : 'Flash';
				log(iso, where, id, tick, tick === 'Hang dog' ? 2 : 1, partner);
			}
			if (where === 'home' && month >= 2 && month <= 10 && rand() < 0.35) {
				projectSessions++;
				const sendNow = projectSessions >= 6 && month >= 9;
				log(iso, 'home', project, sendNow ? 'Red point' : 'Hang dog', sendNow ? 1 : 3, partner);
				if (sendNow) projectSessions = -99;
			}
		}
	}

	return {
		source: 'demo',
		syncedAt: new Date().toISOString(),
		profile: { name: 'Jane Doe', login: 'janedoe', avatar: null, country: 'Atlantis' },
		ascents
	};
}
