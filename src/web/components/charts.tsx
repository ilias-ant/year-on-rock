import type { CSSProperties } from 'react';
import type { YearReview } from '../../shared/yearReview.ts';
import { day, monthShort } from '../lib.ts';

const delay = (i: number, step = 0.06, base = 0.3): CSSProperties =>
	({ '--d': `${base + i * step}s` }) as CSSProperties;

export function MonthBars({ months, peak }: { months: YearReview['months']; peak: number | null }) {
	const max = Math.max(1, ...months.map((m) => m.days));
	return (
		<div className="month-bars" role="img" aria-label="Climbing days per month">
			{months.map((m) => (
				<div key={m.month} className={`month-bar${m.month === peak ? ' is-peak' : ''}`}>
					<span className="month-bar__value">{m.days || ''}</span>
					<span className="month-bar__fill grow-y" style={{ ...delay(m.month), height: `${(m.days / max) * 100}%` }} />
					<span className="month-bar__label">{monthShort(m.month)[0]}</span>
				</div>
			))}
		</div>
	);
}

/** Twelve tiny month grids; a dot for each climbing day, bigger for bigger days. */
export function YearCalendar({ year, calendar }: { year: number; calendar: YearReview['calendar'] }) {
	const byDate = new Map(calendar.map((c) => [c.date, c]));
	const max = Math.max(1, ...calendar.map((c) => c.ascents));
	return (
		<div className="year-cal" role="img" aria-label={`${calendar.length} climbing days in ${year}`}>
			{Array.from({ length: 12 }, (_, m) => {
				const first = new Date(Date.UTC(year, m, 1));
				const offset = (first.getUTCDay() + 6) % 7;
				const len = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
				return (
					<div key={m} className="year-cal__month">
						<span className="year-cal__name">{monthShort(m)}</span>
						<div className="year-cal__grid">
							{Array.from({ length: offset }, (_, i) => (
								<span key={`o${i}`} />
							))}
							{Array.from({ length: len }, (_, d) => {
								const iso = `${year}-${String(m + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
								const hit = byDate.get(iso);
								return (
									<span
										key={iso}
										className={hit ? `year-cal__day is-on pop${hit.sends ? ' has-send' : ''}` : 'year-cal__day'}
										style={hit ? { ...delay(m, 0.08, 0.2), opacity: 0.55 + 0.45 * (hit.ascents / max) } : undefined}
										title={hit ? `${day(iso)}: ${hit.ascents} logged` : undefined}
									/>
								);
							})}
						</div>
					</div>
				);
			})}
		</div>
	);
}

export function Donut({ segments }: { segments: { label: string; value: number; color: string }[] }) {
	const total = segments.reduce((s, x) => s + x.value, 0) || 1;
	const r = 40;
	const c = 2 * Math.PI * r;
	let acc = 0;
	return (
		<svg className="donut" viewBox="0 0 100 100" role="img" aria-label={segments.map((s) => `${s.label} ${s.value}`).join(', ')}>
			{segments.map((s, i) => {
				const len = (s.value / total) * c;
				const el = (
					<circle
						key={s.label}
						className="donut__seg"
						cx="50"
						cy="50"
						r={r}
						fill="none"
						style={{ stroke: s.color, ...delay(i, 0.15), '--len': len, '--gap': c - len } as CSSProperties}
						strokeWidth="16"
						strokeDasharray={`${len} ${c - len}`}
						strokeDashoffset={-acc}
						transform="rotate(-90 50 50)"
					/>
				);
				acc += len;
				return el;
			})}
		</svg>
	);
}

/** Band colours as gym-tape colours: green, blue, yellow, orange, pink. */
export const BAND_COLORS = ['#a9d98a', '#8cc8ea', '#f3d36b', '#f2a066', '#ef93ba'];

export function Pyramid({ rows, limit = 8 }: { rows: YearReview['pyramid'][number]['rows']; limit?: number }) {
	const shown = rows.slice(0, limit);
	const max = Math.max(1, ...shown.map((r) => r.count));
	return (
		<div className="pyramid">
			{shown.map((r, i) => (
				<div key={r.grade} className="pyramid__row">
					<span className="pyramid__grade">{r.grade}</span>
					<span className="pyramid__track">
						<span
							className="pyramid__bar grow-x"
							style={{
								...delay(shown.length - i, 0.07),
								width: `${Math.max(8, (r.count / max) * 100)}%`,
								background: BAND_COLORS[(r.band ?? 1) - 1]
							}}
						>
							{r.firstGo > 0 && (
								<span className="pyramid__firstgo" style={{ width: `${(r.firstGo / r.count) * 100}%` }} />
							)}
						</span>
					</span>
					<span className="pyramid__count">{r.count}</span>
				</div>
			))}
		</div>
	);
}

/** A stylised map: crags as dots, home as a ring, trips as arcs flying out of home. */
export function PlaceMap({ w }: { w: YearReview }) {
	const pts = w.places;
	if (!pts.length) return null;
	const lats = pts.map((p) => p.lat);
	const lons = pts.map((p) => p.lon);
	const pad = 0.12;
	const [minLat, maxLat, minLon, maxLon] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
	// Equirectangular, aspect preserved, centred on the bounding box.
	const midLat = (minLat + maxLat) / 2;
	const midLon = (minLon + maxLon) / 2;
	const cos = Math.cos((midLat * Math.PI) / 180);
	const k = (1 - 2 * pad) / Math.max(0.5, (maxLon - minLon) * cos, maxLat - minLat);
	const project = (lat: number, lon: number) => ({
		x: 50 + (lon - midLon) * cos * k * 100,
		y: 50 - (lat - midLat) * k * 100
	});
	const home = w.home ? project(w.home.lat, w.home.lon) : null;
	const maxDays = Math.max(...pts.map((p) => p.days));
	// Arcs for every trip. Labels go to home, then trips by distance, skipping any that would
	// collide with one already placed (crags near home cluster tightly).
	const tripNames = new Set(w.trips.map((t) => t.name));
	const placed: { x: number; y: number }[] = [];
	const labelled = new Set<string>();
	for (const name of [w.home?.name, ...[...w.trips].sort((a, b) => b.km - a.km).map((t) => t.name)]) {
		const p = pts.find((x) => x.name === name);
		if (!p) continue;
		const q = project(p.lat, p.lon);
		if (placed.some((o) => Math.abs(o.x - q.x) < 22 && Math.abs(o.y - q.y) < 7)) continue;
		placed.push(q);
		labelled.add(p.name);
	}
	return (
		<svg className="place-map" viewBox="0 0 100 100" role="img" aria-label={`Map of ${pts.length} crags`}>
			<defs>
				<pattern id="map-dots" width="4" height="4" patternUnits="userSpaceOnUse">
					<circle cx="2" cy="2" r="0.35" className="place-map__grid" />
				</pattern>
			</defs>
			<rect width="100" height="100" fill="url(#map-dots)" />
			{home &&
				pts
					.filter((p) => tripNames.has(p.name))
					.map((p, i) => {
						const q = project(p.lat, p.lon);
						const mx = (home.x + q.x) / 2;
						const my = Math.min(home.y, q.y) - Math.abs(home.x - q.x) * 0.35 - 6;
						return (
							<path
								key={p.name}
								className="place-map__arc draw"
								d={`M${home.x},${home.y} Q${mx},${my} ${q.x},${q.y}`}
								pathLength={1}
								style={delay(i, 0.3, 0.6)}
							/>
						);
					})}
			{pts.map((p, i) => {
				const q = project(p.lat, p.lon);
				return (
					<g key={p.name} className="pop" style={delay(i, 0.05)}>
						<circle cx={q.x} cy={q.y} r={1.2 + 2.6 * (p.days / maxDays)} className="place-map__dot" />
						{(labelled.has(p.name) || p.name === w.home?.name) && (
							<text
								x={q.x < 35 ? q.x - 3 : q.x > 65 ? q.x + 3 : q.x}
								y={p.name === w.home?.name ? q.y + 11 : q.y - 6}
								className="place-map__label"
								textAnchor={q.x < 35 ? 'start' : q.x > 65 ? 'end' : 'middle'}
							>
								{p.name}
							</text>
						)}
					</g>
				);
			})}
			{home && <circle cx={home.x} cy={home.y} r={6} className="place-map__home" />}
		</svg>
	);
}
