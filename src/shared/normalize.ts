/**
 * theCrag logbook → canonical Ascent. Two inputs: the Logbook Read API (supporter key) and the
 * CSV export. Comments (`markdown`, `privateMarkdown`, CSV `Comment`) are never read.
 */
import { disciplineOf, gradeScore } from './grades.ts';
import { classifyTick } from './ticks.ts';
import type { Ascent, Place, Profile, RouteTag } from './types.ts';

const SITE = 'https://www.thecrag.com';

type Json = Record<string, unknown>;
const obj = (v: unknown): Json | null =>
	v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null;
export const str = (v: unknown): string | null => {
	if (typeof v === 'number' && Number.isFinite(v)) return String(v);
	if (typeof v !== 'string') return null;
	const s = v.trim();
	return s || null;
};
const num = (v: unknown): number | null => {
	if (v == null || v === '') return null;
	const n = typeof v === 'number' ? v : Number(v);
	return Number.isFinite(n) ? n : null;
};

/** Accept `YYYY-MM-DD…` only when it is a real calendar day (rejects 2018-00-00, 2019-02-29). */
export function calendarDay(value: unknown): string | null {
	const s = str(value);
	const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})/);
	if (!m) return null;
	const [, y, mo, d] = m;
	if (y === '0000') return null;
	const t = new Date(Date.UTC(+y, +mo - 1, +d));
	return t.getUTCFullYear() === +y && t.getUTCMonth() === +mo - 1 && t.getUTCDate() === +d
		? `${y}-${mo}-${d}`
		: null;
}

/** Heights arrive as `[20, "m"]`, `"15m"`, `"50ft"`, `{value, unit}` or a bare number. */
export function heightMetres(value: unknown): number | null {
	if (value == null) return null;
	const convert = (n: number | null, unit: string | null) =>
		n == null || n <= 0 ? null : /^f/i.test(unit ?? 'm') ? n * 0.3048 : n;
	if (Array.isArray(value)) return convert(num(value[0]), str(value[1]));
	if (typeof value === 'number') return convert(value, 'm');
	if (typeof value === 'string') {
		const m = value.trim().match(/^([\d.]+)\s*(m|ft|feet|')?/i);
		return m ? convert(num(m[1]), m[2] ?? 'm') : null;
	}
	const o = obj(value);
	return o ? convert(num(o.value), str(o.unit)) : null;
}

function placeFrom(node: unknown): Place | null {
	const o = obj(node);
	const name = str(o?.name);
	if (!o || !name) return null;
	const id = str(o.id);
	const stub = str(o.urlAncestorStub)?.replace(/^\/+/, '') ?? null;
	let lat: number | null = null;
	let lon: number | null = null;
	// theCrag sends area geometry as a bare [lon, lat] pair, sometimes as a GeoJSON point.
	const geometry = Array.isArray(o.geometry) ? o.geometry : obj(o.geometry)?.coordinates;
	if (Array.isArray(geometry) && geometry.length >= 2) {
		lon = num(geometry[0]);
		lat = num(geometry[1]);
	}
	if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) lat = lon = null;
	return {
		id,
		name,
		url: id ? `${SITE}/en/climbing/${stub ? `${stub}/` : ''}area/${id}` : null,
		lat,
		lon
	};
}

function flattenTags(tags: unknown): RouteTag[] {
	const out: RouteTag[] = [];
	for (const [category, leaves] of Object.entries(obj(tags) ?? {})) {
		for (const leaf of Object.values(obj(leaves) ?? {})) {
			const name = str(obj(leaf)?.name);
			if (name) out.push({ category, name });
		}
	}
	return out;
}

export function splitPartners(value: unknown): string[] {
	const list = Array.isArray(value) ? value : (str(value)?.split(/,|;|&| and /) ?? []);
	const seen = new Map<string, string>();
	for (const raw of list) {
		const name = str(raw)?.replace(/^@/, '');
		if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
	}
	return [...seen.values()];
}

/** Map one `GET /api/logbook/ascents` item. */
export function fromApiAscent(raw: unknown): Ascent | null {
	const a = obj(raw);
	const route = obj(a?.route);
	const id = str(a?.id);
	const routeId = str(route?.id);
	const routeName = str(route?.name);
	const date = calendarDay(a?.date);
	if (!a || !route || !id || !routeId || !routeName || !date) return null;

	const tickObj = obj(a.tick);
	const tick = str(tickObj?.name) ?? str(tickObj?.label);
	const { kind, isSend } = classifyTick(tick);
	const style = str(route.style) ?? str(a.climbedGearStyle);
	const discipline = disciplineOf(style);
	const cprBase = obj(obj(a.cpr)?.base);
	const grade = str(route.grade) ?? str(cprBase?.grade);
	// The ascent's own gradeScore scores the route only when it graded the same text.
	const sameGrade =
		str(a.grade) != null && str(a.grade)?.toLowerCase() === str(route.grade)?.toLowerCase();
	const score =
		(sameGrade ? num(a.gradeScore) : null) ??
		gradeScore(grade, discipline) ??
		num(cprBase?.internalGrade);

	const ancestors = obj(route.ancestors);
	const tlc = placeFrom(ancestors?.TLC);
	const parent = placeFrom(ancestors?.parent);
	const crag = tlc ?? parent;
	const stub = str(route.urlAncestorStub)?.replace(/^\/+/, '') ?? null;
	const tries = num(a.numberAttempts);

	return {
		id,
		date,
		tick,
		kind,
		isSend,
		tries: tries != null && tries > 0 ? Math.round(tries) : null,
		url: `${SITE}/ascent/${id}`,
		quality: str(a.quality) ?? str(a.qualityLabel),
		partners: splitPartners(a.with),
		route: {
			id: routeId,
			name: routeName,
			grade,
			score,
			discipline,
			style,
			heightM: heightMetres(route.displayHeight) ?? heightMetres(route.height),
			stars: num(route.stars),
			url: `${SITE}/en/climbing/${stub ? `${stub}/` : ''}route/${routeId}`,
			tags: flattenTags(route.tags)
		},
		crag,
		sector: parent && crag && parent.id !== crag.id ? parent : null,
		country: str(obj(ancestors?.country)?.name)
	};
}

export function profileFromApi(account: unknown): Profile | null {
	const a = obj(account);
	if (!a) return null;
	let avatar = str(a.avatar);
	const avatarObj = obj(a.avatar);
	const hash = str(avatarObj?.hashID);
	if (hash && hash.length >= 4)
		avatar = `https://image.thecrag.com/200x200/${hash.slice(0, 2)}/${hash.slice(2, 4)}/${hash}`;
	if (avatar?.startsWith('//')) avatar = `https:${avatar}`;
	return {
		name: str(a.name),
		login: str(a.login),
		avatar: avatar && /^https:\/\//.test(avatar) ? avatar : null,
		country: str(a.country)
	};
}

/** Map one row of theCrag's logbook CSV export. */
export function fromCsvRow(row: Record<string, string>): Ascent | null {
	const id = str(row['Ascent ID']);
	const routeId = str(row['Route ID']);
	const routeName = str(row['Route Name']);
	const date = calendarDay(row['Ascent Date']);
	if (!id || !routeId || !routeName || !date) return null;

	const tick = str(row['Ascent Type']);
	const { kind, isSend } = classifyTick(tick);
	const style = str(row['Route Gear Style']) ?? str(row['Ascent Gear Style']);
	const discipline = disciplineOf(style);
	const grade = str(row['Route Grade']) ?? str(row['Ascent Grade']);
	const cragName = str(row['Crag Name']);
	const cragUrl = str(row['Crag Link']);
	// Crag Path reads "Crag - Sector - Sub-sector"; the last segment is the sector.
	const path = (str(row['Crag Path']) ?? '').split(' - ').map((s) => s.trim());
	const sectorName = path.length > 1 ? path[path.length - 1] : null;

	return {
		id,
		date,
		tick,
		kind,
		isSend,
		tries: null,
		url: str(row['Ascent Link']) ?? `${SITE}/ascent/${id}`,
		quality: str(row['Quality']),
		partners: splitPartners(row['With']),
		route: {
			id: routeId,
			name: routeName,
			grade,
			score: gradeScore(grade, discipline),
			discipline,
			style,
			heightM: heightMetres(row['Ascent Height']) ?? heightMetres(row['Route Height']),
			stars: (row['Route Stars'] ?? '').match(/\*/g)?.length ?? null,
			url: str(row['Route Link']),
			tags: []
		},
		crag: cragName
			? { id: cragUrl?.match(/area\/(\d+)/)?.[1] ?? null, name: cragName, url: cragUrl, lat: null, lon: null }
			: null,
		sector: sectorName && sectorName !== cragName ? { id: null, name: sectorName, url: null, lat: null, lon: null } : null,
		country: str(row['Country'])
	};
}
