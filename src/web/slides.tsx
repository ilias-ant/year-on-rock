import type { CSSProperties, ReactNode } from 'react';
import { BANDS } from '../shared/grades.ts';
import type { ClimbRef, Wrapped } from '../shared/wrapped.ts';
import { MONTHS } from '../shared/wrapped.ts';
import { BAND_COLORS, Donut, MonthBars, PlaceMap, Pyramid, YearCalendar } from './components/charts.tsx';
import { day, fmt, monthShort, plural, splitName, useCountUp } from './lib.ts';

export type Theme = 'lime' | 'pink' | 'violet' | 'orange' | 'teal' | 'yellow' | 'blue' | 'ink';

export interface SlideDef {
	id: string;
	theme: Theme;
	/** Short label for the dashboard tile and screen readers. */
	label: string;
	render: (active: boolean) => ReactNode;
}

const d = (s: number): CSSProperties => ({ '--d': `${s}s` }) as CSSProperties;

function Count({ value, active, suffix = '' }: { value: number; active: boolean; suffix?: string }) {
	const n = useCountUp(value, active);
	return (
		<>
			{fmt(n)}
			{suffix}
		</>
	);
}

function RouteName({ name, className = '' }: { name: string; className?: string }) {
	const [main, alt] = splitName(name);
	return (
		<span className={`route-name ${className}`}>
			{main}
			{alt && <span className="route-name__alt">{alt}</span>}
		</span>
	);
}

function Stars({ n }: { n: number | null }) {
	if (!n) return null;
	return <span className="stars" aria-label={`${n} stars`}>{'★'.repeat(n)}</span>;
}

function Grade({ climb, className = '' }: { climb: ClimbRef; className?: string }) {
	return (
		<span className={`grade-chip ${className}`} style={{ '--band': BAND_COLORS[(climb.band ?? 1) - 1] } as CSSProperties}>
			{climb.grade ?? '?'}
		</span>
	);
}

const Shape = ({ kind }: { kind: 'blob' | 'ring' | 'zig' | 'sun' }) => (
	<svg className={`shape shape--${kind}`} viewBox="0 0 200 200" aria-hidden="true">
		{kind === 'blob' && <path d="M45 30C80 0 150 10 175 55s10 110-40 125S20 170 15 120 10 60 45 30Z" />}
		{kind === 'ring' && <circle cx="100" cy="100" r="70" fill="none" strokeWidth="28" />}
		{kind === 'zig' && <path d="M0 140 L40 60 L80 140 L120 60 L160 140 L200 60" fill="none" strokeWidth="18" strokeLinejoin="round" />}
		{kind === 'sun' && <path d="M100 0 L118 70 L200 100 L118 130 L100 200 L82 130 L0 100 L82 70Z" />}
	</svg>
);

function Monogram({ w, small = false }: { w: Wrapped; small?: boolean }) {
	const name = w.climber?.name ?? w.climber?.login ?? '';
	const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '★';
	return (
		<span className={`avatar${small ? ' avatar--sm' : ' rise'}`} style={small ? undefined : d(0.1)} aria-hidden="true">
			{initials}
		</span>
	);
}

/** Shrink a display title so its longest word fits the slide width (Unbounded is wide). */
function fit(text: string, max: number, width = 84): CSSProperties {
	const longest = Math.max(...splitName(text)[0].split(/\s+/).map((w) => w.length), 1);
	const lines = Math.ceil(splitName(text)[0].length / 14);
	return { fontSize: `${Math.min(max, width / (longest * 0.78), lines > 2 ? max * 0.8 : max)}cqw` };
}

const firstName = (w: Wrapped) => w.climber?.name?.split(/\s+/)[0] ?? w.climber?.login ?? 'climber';

const TICK_COLORS: Record<string, string> = {
	onsight: '#3bd1ff',
	flash: '#ffe14d',
	redpoint: '#ff3d6e',
	pinkpoint: '#ff8fc7',
	send: '#7ee081',
	toprope: '#b9a6ff',
	second: '#9ae6d8',
	solo: '#ffffff',
	hangdog: '#ff9f43',
	attempt: '#ffc48a',
	other: '#8a8aa0'
};

function tickHeadline(w: Wrapped): [string, string] {
	const top = w.ticks[0];
	if (!top) return ['', ''];
	const firstGo = w.ticks.filter((t) => t.kind === 'onsight' || t.kind === 'flash').reduce((s, t) => s + t.count, 0);
	if (top.kind === 'hangdog' || top.kind === 'attempt')
		return [`${fmt(top.count)} ${top.kind === 'hangdog' ? 'hang dogs' : 'attempts'}.`, 'Falling is just data. You collected a lot of it.'];
	if (firstGo / Math.max(1, w.totals.sends) > 0.5) return [`${fmt(firstGo)} first-go sends.`, 'You read the rock like a book.'];
	return [`${fmt(top.count)} ${top.label.toLowerCase()}s.`, 'Your tick of choice.'];
}

export function buildSlides(w: Wrapped): SlideDef[] {
	const t = w.totals;
	const prev = w.previous;
	const slides: SlideDef[] = [];
	const add = (s: SlideDef | false | null) => s && slides.push(s);

	add({
		id: 'intro',
		theme: 'ink',
		label: 'Intro',
		render: () => (
			<>
				<Shape kind="blob" />
				<Shape kind="sun" />
				<Monogram w={w} />
				<p className="kicker rise" style={d(0.2)}>Hey {firstName(w)}</p>
				<h1 className="mega rise" style={d(0.35)}>
					<span className="mega__year">{w.year}</span>
					<span className="accent">Wrapped</span>
				</h1>
				<p className="lede rise" style={d(0.6)}>A year on rock. Chalk up, let's relive it.</p>
			</>
		)
	});

	add({
		id: 'days',
		theme: 'lime',
		label: 'Days out',
		render: (active) => (
			<>
				<Shape kind="ring" />
				<p className="kicker rise" style={d(0.1)}>You showed up</p>
				<p className="giant rise" style={d(0.2)}>
					<Count value={t.days} active={active} />
				</p>
				<p className="headline rise" style={d(0.35)}>days at the crag</p>
				<div className="stat-row rise" style={d(0.6)}>
					<span><b>{fmt(t.ascents)}</b> logs</span>
					<span><b>{fmt(t.routes)}</b> routes</span>
					<span><b>{fmt(t.crags)}</b> crags</span>
				</div>
				{prev && prev.days > 0 && t.days !== prev.days && (
					<p className="pill rise" style={d(0.85)}>
						{t.days > prev.days ? '▲' : '▼'} {Math.abs(Math.round(((t.days - prev.days) / prev.days) * 100))}% vs {prev.year}
					</p>
				)}
			</>
		)
	});

	add(
		t.metres > 0 && {
			id: 'vertical',
			theme: 'blue',
			label: 'Vertical metres',
			render: (active) => {
				const caps = t.metres / 900;
				return (
					<>
						<p className="kicker rise" style={d(0.1)}>Straight up</p>
						<p className="giant rise" style={d(0.2)}>
							<Count value={t.metres} active={active} />
							<span className="unit">m</span>
						</p>
						<p className="headline rise" style={d(0.35)}>of rock climbed</p>
						<div className="towers rise" style={d(0.5)} aria-hidden="true">
							{Array.from({ length: Math.min(8, Math.ceil(caps)) }, (_, i) => (
								<span key={i} className="tower grow-y" style={{ ...d(0.6 + i * 0.12), height: `${Math.min(1, caps - i) * 100}%` }} />
							))}
						</div>
						<p className="lede rise" style={d(0.8)}>
							{caps >= 1 ? (
								<>That's <b>El Capitan {caps.toFixed(1)}×</b> over.</>
							) : (
								<>That's <b>{Math.round(caps * 100)}%</b> of El Capitan.</>
							)}
						</p>
					</>
				);
			}
		}
	);

	add({
		id: 'calendar',
		theme: 'ink',
		label: 'Your year',
		render: () => (
			<>
				<p className="kicker rise" style={d(0.1)}>Your year in chalk</p>
				<h2 className="headline rise" style={d(0.2)}>
					{w.peakMonth != null ? (
						<>
							<span className="accent">{MONTHS[w.peakMonth]}</span> was on fire
						</>
					) : (
						'Every day out counts'
					)}
				</h2>
				<div className="rise" style={d(0.3)}>
					<YearCalendar year={w.year} calendar={w.calendar} />
				</div>
				<div className="stat-row stat-row--stack rise" style={d(0.7)}>
					{w.longestWeekStreak && w.longestWeekStreak.weeks > 1 && (
						<span><b>{w.longestWeekStreak.weeks} weeks</b> in a row, {day(w.longestWeekStreak.from)} to {day(w.longestWeekStreak.to)}</span>
					)}
					{w.longestBreak && w.longestBreak.days >= 14 && (
						<span><b>{w.longestBreak.days}-day</b> break, then you came back</span>
					)}
				</div>
			</>
		)
	});

	add(
		w.topCrags.length > 0 && {
			id: 'crags',
			theme: 'orange',
			label: 'Top crags',
			render: () => {
				const [top, ...rest] = w.topCrags;
				return (
					<>
						<Shape kind="zig" />
						<p className="kicker rise" style={d(0.1)}>Your #1 crag</p>
						<h2 className="title rise" style={{ ...d(0.2), ...fit(top.name, 13) }}>{top.name}</h2>
						<p className="lede rise" style={d(0.35)}>
							{plural(top.days, 'day')}, {plural(top.ascents, 'log')}. Basically your living room.
						</p>
						<ol className="rank rise" start={2} style={d(0.5)}>
							{rest.map((c, i) => (
								<li key={c.name} className="rise" style={d(0.6 + i * 0.12)}>
									<span className="rank__name">
										{c.name}
										{c.isNew && <span className="tag">new</span>}
									</span>
									<span className="rank__value">{plural(c.days, 'day')}</span>
								</li>
							))}
						</ol>
					</>
				);
			}
		}
	);

	add(
		(w.trips.length > 0 || w.countries.length > 1) && {
			id: 'travel',
			theme: 'teal',
			label: 'On the road',
			render: () => {
				const trip = w.trips[0];
				return (
					<>
						<p className="kicker rise" style={d(0.1)}>You took it on the road</p>
						<div className="map-wrap rise" style={d(0.2)}>
							<PlaceMap w={w} />
						</div>
						{trip && (
							<p className="headline rise" style={d(0.5)}>
								{trip.name}
								{trip.country && <span className="muted">, {trip.country}</span>}
							</p>
						)}
						<div className="stat-row rise" style={d(0.65)}>
							{trip && <span><b>{trip.days}</b> days away</span>}
							{w.farthest && <span><b>{fmt(w.farthest.km)} km</b> from home rock</span>}
							<span><b>{w.countries.length}</b> {w.countries.length === 1 ? 'country' : 'countries'}</span>
						</div>
					</>
				);
			}
		}
	);

	add(
		w.ticks.length > 0 && {
			id: 'ticks',
			theme: 'violet',
			label: 'How you ticked',
			render: (active) => {
				const [headline, sub] = tickHeadline(w);
				return (
					<>
						<p className="kicker rise" style={d(0.1)}>How you ticked</p>
						<div className={`donut-wrap rise${active ? ' play-donut' : ''}`} style={d(0.2)}>
							<Donut segments={w.ticks.map((k) => ({ label: k.label, value: k.count, color: TICK_COLORS[k.kind] }))} />
							<span className="donut-wrap__center">
								<b>{fmt(t.sends)}</b>
								<small>sends</small>
							</span>
						</div>
						<h2 className="headline rise" style={d(0.5)}>{headline}</h2>
						<p className="lede rise" style={d(0.6)}>{sub}</p>
						<ul className="legend rise" style={d(0.75)}>
							{w.ticks.slice(0, 5).map((k) => (
								<li key={k.kind}>
									<i style={{ background: TICK_COLORS[k.kind] }} />
									{k.label} <b>{k.count}</b>
								</li>
							))}
						</ul>
					</>
				);
			}
		}
	);

	add(
		w.project && {
			id: 'project',
			theme: 'pink',
			label: 'Project of the year',
			render: (active) => {
				const p = w.project!;
				return (
					<>
						<Shape kind="sun" />
						<p className="kicker rise" style={d(0.1)}>Project of the year</p>
						<h2 className="title rise" style={{ ...d(0.2), ...fit(p.climb.route, 11) }}>
							<RouteName name={p.climb.route} />
						</h2>
						<p className="rise" style={d(0.3)}>
							<Grade climb={p.climb} className="grade-chip--lg" /> <Stars n={p.climb.stars} />
						</p>
						<div className="tally rise" style={d(0.45)}>
							<span>
								<b><Count value={p.sessions} active={active} /></b>sessions
							</span>
							<span>
								<b><Count value={p.tries} active={active} /></b>tries
							</span>
						</div>
						<p className="lede rise" style={d(0.6)}>
							First tried {day(p.firstTried, p.spannedYears)}{p.climb.crag ? ` at ${p.climb.crag}` : ''}.
						</p>
						<p className="stamp stamp-in" style={d(1.1)}>Sent {day(p.climb.date)}</p>
					</>
				);
			}
		}
	);

	add(
		w.hardest && {
			id: 'hardest',
			theme: 'yellow',
			label: 'Hardest send',
			render: () => {
				const h = w.hardest!;
				const up = prev?.hardest && (h.score ?? 0) > (prev.hardest.score ?? 0);
				return (
					<>
						<Shape kind="ring" />
						<p className="kicker rise" style={d(0.1)}>Hardest send</p>
						<p className="giant giant--grade rise" style={{ ...d(0.2), ...fit(h.grade ?? '', 36, 80) }}>{h.grade}</p>
						<h2 className="headline rise" style={d(0.35)}>
							<RouteName name={h.route} />
						</h2>
						<p className="lede rise" style={d(0.5)}>
							{h.tick ?? 'Sent'} · {h.crag} · {day(h.date)}
						</p>
						{up && (
							<p className="pill rise" style={d(0.7)}>
								▲ up from {prev!.hardest!.grade} in {prev!.year}
							</p>
						)}
						{w.hardestFirstGo && w.hardestFirstGo.ascentId !== h.ascentId && (
							<p className="footnote rise" style={d(0.85)}>
								Hardest first go: <b>{w.hardestFirstGo.grade}</b> {splitName(w.hardestFirstGo.route)[0]} ({w.hardestFirstGo.tick?.toLowerCase()})
							</p>
						)}
					</>
				);
			}
		}
	);

	add(
		w.pyramid.length > 0 && {
			id: 'pyramid',
			theme: 'ink',
			label: 'Grade pyramid',
			render: () => {
				const p = w.pyramid[0];
				const sends = p.rows.reduce((s, r) => s + r.count, 0);
				return (
					<>
						<p className="kicker rise" style={d(0.1)}>Your {p.discipline} pyramid</p>
						<h2 className="headline rise" style={d(0.2)}>
							{plural(sends, 'send')} across {plural(p.rows.length, 'grade')}
						</h2>
						<div className="rise" style={d(0.3)}>
							<Pyramid rows={p.rows} />
						</div>
						<ul className="legend legend--bands rise" style={d(0.9)}>
							{BANDS.filter((b) => p.rows.some((r) => r.band === b.id)).map((b) => (
								<li key={b.id}>
									<i style={{ background: BAND_COLORS[b.id - 1] }} />
									{b.name}
								</li>
							))}
							<li>
								<i className="legend__firstgo" /> first go
							</li>
						</ul>
					</>
				);
			}
		}
	);

	add({
		id: 'months',
		theme: 'lime',
		label: 'Month by month',
		render: () => (
			<>
				<p className="kicker rise" style={d(0.1)}>Month by month</p>
				<h2 className="headline rise" style={d(0.2)}>
					{w.peakMonth != null ? `${monthShort(w.peakMonth)} led with ${w.months[w.peakMonth].days} days` : 'Your rhythm'}
				</h2>
				<div className="rise" style={d(0.3)}>
					<MonthBars months={w.months} peak={w.peakMonth} />
				</div>
				<div className="stat-row rise" style={d(0.8)}>
					<span><b>{Math.round(w.weekendShare * 100)}%</b> weekends</span>
					{w.bestDay && <span><b>{w.bestDay.ascents}</b> routes on your biggest day ({day(w.bestDay.date)})</span>}
				</div>
			</>
		)
	});

	add(
		w.unfinished && {
			id: 'unfinished',
			theme: 'violet',
			label: 'Unfinished business',
			render: () => {
				const u = w.unfinished!;
				return (
					<>
						<Shape kind="zig" />
						<p className="kicker rise" style={d(0.1)}>Unfinished business</p>
						<h2 className="title rise" style={{ ...d(0.2), ...fit(u.climb.route, 13) }}>
							<RouteName name={u.climb.route} />
						</h2>
						<p className="rise" style={d(0.3)}>
							<Grade climb={u.climb} className="grade-chip--lg" /> <Stars n={u.climb.stars} />
						</p>
						<p className="lede rise" style={d(0.45)}>
							{plural(u.sessions, 'session')}, {plural(u.tries, 'try', 'tries')}
							{u.climb.crag ? ` at ${u.climb.crag}` : ''}. Last burn {day(u.lastTried)}.
						</p>
						<p className="headline accent rise" style={d(0.7)}>See you in {w.year + 1}.</p>
					</>
				);
			}
		}
	);

	add(
		(w.dna.length > 0 || w.classics.count > 0) && {
			id: 'dna',
			theme: 'teal',
			label: 'Rock DNA',
			render: () => (
				<>
					<p className="kicker rise" style={d(0.1)}>Your rock DNA</p>
					<div className="dna">
						{w.dna.map((x, i) => (
							<div key={x.category} className="dna__item rise" style={d(0.25 + i * 0.15)}>
								<small>{x.category}</small>
								<b>{x.category === 'Aspect' ? `${x.value}-facing` : x.value}</b>
								<span className="dna__bar">
									<span className="grow-x" style={{ ...d(0.5 + i * 0.15), width: `${Math.round(x.share * 100)}%` }} />
								</span>
							</div>
						))}
					</div>
					{w.classics.count > 0 && (
						<p className="lede rise" style={d(0.8)}>
							<b>{plural(w.classics.count, 'classic')}</b> sent, including{' '}
							{w.classics.best.slice(0, 2).map((c, i) => (
								<span key={c.ascentId}>
									{i > 0 && ' and '}
									<b>{splitName(c.route)[0]}</b>
								</span>
							))}
							.
						</p>
					)}
				</>
			)
		}
	);

	add(
		w.partners.length > 0 && {
			id: 'partners',
			theme: 'orange',
			label: 'Rope crew',
			render: () => (
				<>
					<Shape kind="blob" />
					<p className="kicker rise" style={d(0.1)}>Your rope crew</p>
					<h2 className="title rise" style={{ ...d(0.2), ...fit(w.partners[0].name, 13) }}>{w.partners[0].name}</h2>
					<p className="lede rise" style={d(0.35)}>held your rope on {plural(w.partners[0].days, 'day')}.</p>
					{w.partners.length > 1 && (
						<ol className="rank rise" start={2} style={d(0.5)}>
							{w.partners.slice(1, 5).map((p, i) => (
								<li key={p.name} className="rise" style={d(0.6 + i * 0.12)}>
									<span className="rank__name">{p.name}</span>
									<span className="rank__value">{plural(p.days, 'day')}</span>
								</li>
							))}
						</ol>
					)}
				</>
			)
		}
	);

	add({
		id: 'personality',
		theme: 'pink',
		label: 'Climbing personality',
		render: () => (
			<>
				<Shape kind="sun" />
				<Shape kind="ring" />
				<p className="kicker rise" style={d(0.1)}>Your climbing personality</p>
				<h2 className="mega mega--personality rise" style={{ ...d(0.4), ...fit(w.personality.title, 13.5) }}>
					{w.personality.title}
				</h2>
				<p className="headline rise" style={d(0.8)}>“{w.personality.tagline}”</p>
				<p className="lede rise" style={d(1)}>{w.personality.evidence}</p>
			</>
		)
	});

	add({ id: 'summary', theme: 'ink', label: 'Your year, wrapped', render: () => <Summary w={w} /> });

	return slides;
}

export function Summary({ w }: { w: Wrapped }) {
	const t = w.totals;
	return (
		<div className="summary">
			<div className="summary__head rise" style={d(0.1)}>
				<Monogram w={w} small />
				<div>
					<p className="kicker">{w.climber?.name ?? 'Climbing'}</p>
					<p className="summary__title">{w.year} Wrapped</p>
				</div>
			</div>
			<div className="summary__personality rise" style={d(0.2)}>
				<small>Personality</small>
				<b>{w.personality.title}</b>
			</div>
			<div className="summary__grid">
				{[
					['Days', fmt(t.days)],
					['Logs', fmt(t.ascents)],
					['Metres', fmt(t.metres)],
					['Crags', fmt(t.crags)],
					['Hardest', w.hardest?.grade ?? '–'],
					['Countries', fmt(t.countries)]
				].map(([k, v], i) => (
					<div key={k} className="summary__stat rise" style={d(0.3 + i * 0.07)}>
						<small>{k}</small>
						<b>{v}</b>
					</div>
				))}
			</div>
			<div className="summary__lists rise" style={d(0.8)}>
				<div>
					<small>Top crags</small>
					<ol>
						{w.topCrags.slice(0, 3).map((c) => (
							<li key={c.name}>{c.name}</li>
						))}
					</ol>
				</div>
				<div>
					<small>Big sends</small>
					<ol>
						{w.project && <li>{splitName(w.project.climb.route)[0]} {w.project.climb.grade}</li>}
						{w.hardest && (!w.project || w.hardest.ascentId !== w.project.climb.ascentId) && (
							<li>{splitName(w.hardest.route)[0]} {w.hardest.grade}</li>
						)}
					</ol>
				</div>
			</div>
			<p className="summary__foot rise" style={d(1)}>Logged on theCrag</p>
		</div>
	);
}
