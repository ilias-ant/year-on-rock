import { useId, type CSSProperties, type ReactNode } from 'react';
import { BANDS } from '../shared/grades.ts';
import type { ClimbRef, StyleShare, YearReview } from '../shared/yearReview.ts';
import { dayLoad, EL_CAP_M, MONTHS } from '../shared/yearReview.ts';
import { BAND_COLORS, Donut, MonthBars, Pyramid, YearCalendar } from './components/charts.tsx';
import { Circled, Handprint, Holds, Tally, Tape, Underline, type Rock } from './components/chalk.tsx';
import { day, fmt, monthShort, noun, plural, splitName, useCountUp } from './lib.ts';

/** `Oct led with 7 days`; when another month climbed as many days, the logs decide it and say so. */
function peakCaption(months: YearReview['months'], peak: number): string {
	const { days, ascents } = months[peak];
	const tied = months.some((m) => m.month !== peak && m.days === days);
	// A number never wraps away from its noun.
	const keep = (n: number, one: string) => plural(n, one).replace(' ', '\u00a0');
	return tied
		? `${monthShort(peak)} led: ${keep(days, 'day')}, ${keep(ascents, 'log')}`
		: `${monthShort(peak)} led with ${plural(days, 'day')}`;
}

/** Coloured chalk for the one highlight on each slide; everything else is white chalk. */
export const CHALK = {
	yellow: '#f6d77a',
	pink: '#f4a7c6',
	blue: '#9fd2ee',
	green: '#bfe39a',
	orange: '#f5ab72'
} as const;
export type ChalkColor = keyof typeof CHALK;

export interface SlideDef {
	id: string;
	rock: Rock;
	chalk: ChalkColor;
	/** Short label for the dashboard tile and screen readers. */
	label: string;
	render: (active: boolean) => ReactNode;
}

const d = (s: number): CSSProperties => ({ '--d': `${s}s` }) as CSSProperties;

function Count({ value, active, suffix = '' }: { value: number; active: boolean; suffix?: string }) {
	const n = useCountUp(value, active);
	// A saved image shows the final number, even if it's saved mid-count.
	return (
		<span data-final={fmt(value) + suffix}>
			{fmt(n)}
			{suffix}
		</span>
	);
}

function RouteName({ name }: { name: string }) {
	const [main, alt] = splitName(name);
	return (
		<span className="route-name">
			{main}
			{alt && <span className="route-name__alt">{alt}</span>}
		</span>
	);
}

function Stars({ n }: { n: number | null }) {
	if (!n) return null;
	return (
		<span className="stars" aria-label={`${n} stars`}>
			{'★'.repeat(n)}
		</span>
	);
}

/** Grades go on tape, coloured by band like a gym's circuit tape. */
function GradeTape({ climb, tilt = -3 }: { climb: ClimbRef; tilt?: number }) {
	return (
		<Tape color={BAND_COLORS[(climb.band ?? 1) - 1]} tilt={tilt} className="tape--grade tape--lg">
			{climb.grade ?? '?'}
		</Tape>
	);
}

/** Shrink display text so its longest word fits the slide (Anton is condensed, so it's generous). */
function fit(text: string, max: number, width = 84, charWidth = 0.5): CSSProperties {
	const words = splitName(text)[0].split(/\s+/);
	const longest = Math.max(...words.map(glyphs), 1);
	return { fontSize: `${Math.min(max, width / (longest * charWidth))}cqw` };
}

/**
 * A word's width in average glyphs. M and W run about half as wide again, and other letters
 * slightly over the average, so a name like KALYMNOS or ΒΑΡΑΣΟΒΑ shrinks rather than breaking mid-word.
 */
function glyphs(word: string): number {
	let n = 0;
	for (const ch of word) n += /[MWmw]/.test(ch) ? 1.45 : /[Iil1.,:;'’!|]/.test(ch) ? 0.5 : 1.05;
	return n;
}

/** Size a marker-tape label so it stays on one line across the slide (Permanent Marker is wide). */
function tapeFit(text: string, max = 8.5, width = 80): CSSProperties {
	return { fontSize: `${Math.min(max, width / (text.length * 0.56 + 1.5))}cqw` };
}

const firstName = (w: YearReview) => w.climber?.name?.split(/\s+/)[0] ?? w.climber?.login ?? 'climber';

const TICK_CHALK: Record<string, string> = {
	onsight: CHALK.blue,
	flash: CHALK.yellow,
	redpoint: '#f28b82',
	pinkpoint: CHALK.pink,
	send: CHALK.green,
	toprope: '#c9b8f0',
	second: '#a8e0d4',
	solo: '#ffffff',
	hangdog: CHALK.orange,
	attempt: '#d8c3a5',
	other: '#9a9a9a'
};

/** Only called when the year has ticks. */
function tickHeadline(w: YearReview): [string, string] {
	const top = w.ticks[0];
	const firstGo = w.ticks.filter((t) => t.kind === 'onsight' || t.kind === 'flash').reduce((s, t) => s + t.count, 0);
	if (top.kind === 'hangdog' || top.kind === 'attempt')
		return [`${fmt(top.count)} ${top.kind === 'hangdog' ? 'hang dogs' : 'attempts'}.`, 'Falling is just data. You collected a lot of it.'];
	if (firstGo / Math.max(1, w.totals.sends) > 0.5) return [`${fmt(firstGo)} first-go sends.`, 'You read the beta off the rock.'];
	return [`${fmt(top.count)} ${top.label.toLowerCase()}s.`, 'Your tick of choice.'];
}

/** El Capitan as seen from Tunnel View: a long shoulder rising from the left, then the Nose, a sheer prow down to the valley. */
const EL_CAP = 'M0 90 C4 82 8 72 12 62 C16 50 21 38 29 28 C37 19 49 13 63 10 C77 8 89 7 97 7 C100 7 101 8 101 11 C101 32 100 52 103 70 C104 78 106 84 107 90 Z';
/** Long vertical streaks of the granite face. */
const STREAKS = 'M96 12 C95 36 95 60 97 86 M83 11 C82 38 81 62 79 86 M68 12 C68 40 66 62 64 86 M52 15 C51 42 49 64 46 86 M37 24 C36 46 34 68 31 86 M23 40 C22 56 20 72 18 86';
/** A strip of pines along the valley floor, for scale. */
const PINES = Array.from({ length: 14 }, (_, i) => {
	const x = 3 + i * 7.6 + (i % 3);
	const h = 5 + ((i * 7) % 4);
	return `M${x - 2.2} 90 L${x} ${90 - h} L${x + 2.2} 90`;
}).join(' ');

/** The page's chalk white (--chalk in styles.css). */
const CHALK_WHITE = '#f3efe6';
/**
 * Paint goes in attributes, not CSS classes: image export inlines each element's computed style but
 * skips the shapes inside an SVG, so class-styled paths came out as solid black silhouettes.
 * currentColor is the card's chalk colour, set on the SVG itself.
 */
const LINE = { fill: 'none', stroke: 'currentColor', strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** One sketch of El Capitan per 900 m climbed, chalked in from the ground up; the last one only partly. */
function ElCaps({ caps }: { caps: number }) {
	const id = useId();
	const many = caps > 12;
	const n = many ? 1 : Math.max(1, Math.ceil(caps));
	return (
		<div className={`elcaps elcaps--${Math.min(n, 4)}`}>
			<div className="elcaps__row">
				{Array.from({ length: n }, (_, i) => {
					const fill = many ? 1 : Math.min(1, Math.max(0, caps - i));
					const h = 90 * fill;
					return (
						<svg key={i} className="elcap pop" style={d(0.4 + i * 0.08)} viewBox="0 0 110 92" aria-hidden="true">
							<clipPath id={`${id}-${i}`}>
								<path d={EL_CAP} />
							</clipPath>
							<g clipPath={`url(#${id}-${i})`}>
								<rect className="elcap__fill grow-y" style={d(0.6 + i * 0.08)} x="0" y={90 - h} width="110" height={h} fill="currentColor" opacity={0.42} />
							</g>
							<path {...LINE} d={STREAKS} strokeWidth={1} opacity={0.55} />
							<path {...LINE} d={EL_CAP} strokeWidth={2.2} />
							<path {...LINE} d={PINES} stroke={CHALK_WHITE} strokeWidth={1.4} opacity={0.75} />
						</svg>
					);
				})}
				{many && <span className="chalk-text elcaps__times pop" style={d(0.6)}>×{Math.round(caps)}</span>}
			</div>
			<p className="footnote elcaps__key rise" style={d(0.7)}>
				{n > 1 || many ? 'Each one is ' : ''}El Capitan, {EL_CAP_M} m
			</p>
		</div>
	);
}

const STYLE_PEOPLE: Record<StyleShare['discipline'], string> = {
	sport: 'sport climber',
	trad: 'trad climber',
	boulder: 'boulderer',
	other: 'climber off the beaten track'
};

/** A headline for the style mix that works for any style: a specialist, a pair, or an all-rounder. */
function mixHeadline(mix: StyleShare[]): [string, string | null] {
	const [a, b, c] = mix;
	if (a.percent >= 80) {
		const rest = mix.slice(1).map((m) => m.label.toLowerCase());
		// "Through and through" only when nothing else was logged; a little on the side makes it "at heart".
		return rest.length
			? [`A ${STYLE_PEOPLE[a.discipline]} at heart.`, `With a little ${rest.join(' and ')} on the side.`]
			: [`A ${STYLE_PEOPLE[a.discipline]} through and through.`, `Every log this year was ${a.detail ?? a.label.toLowerCase()}.`];
	}
	if (c && c.percent >= 15) return ['A true all-rounder.', `${a.label}, ${b.label.toLowerCase()}, and ${c.label.toLowerCase()}, all in one year.`];
	if (b.percent >= 35) return [`${a.label} and ${b.label.toLowerCase()}, side by side.`, null];
	return [`Mostly ${a.label.toLowerCase()}.`, `With ${b.label.toLowerCase()} for a change of scene.`];
}

/** `site` is where the logbook lives, signed on the summary card. */
export function buildSlides(w: YearReview, site = 'theCrag'): SlideDef[] {
	const t = w.totals;
	const prev = w.previous;
	const slides: SlideDef[] = [];
	const add = (s: SlideDef | false | null) => s && slides.push(s);

	add({
		id: 'intro',
		rock: 'basalt',
		chalk: 'yellow',
		label: 'Intro',
		render: () => (
			<>
				<Handprint className="deco deco--hand-tr" />
				<Handprint className="deco deco--hand-bl" flip />
				<p className="hand hand--lg rise" style={d(0.2)}>Hey {firstName(w)},</p>
				<h1 className="chalk-text mega rise" style={d(0.4)}>{w.year}</h1>
				<p className="rise" style={d(0.7)}>
					<Tape tilt={-4} className="tape--lg">on rock</Tape>
				</p>
				<p className="lede rise" style={d(0.9)}>Chalk up. Here's your year, one tick at a time.</p>
			</>
		)
	});

	add({
		id: 'days',
		rock: 'limestone',
		chalk: 'yellow',
		label: 'Days on rock',
		render: (active) => (
			<>
				<p className="label rise" style={d(0.1)}>Days on rock</p>
				<p className="chalk-text giant rise" style={{ ...d(0.2), ...fit(fmt(t.days), 44, 84, 0.5) }}>
					<Count value={t.days} active={active} />
				</p>
				<div className="rise" style={d(0.35)}>
					<Tally n={t.days} max={90} />
				</div>
				{t.days > 90 && <p className="hand rise" style={d(0.4)}>…and the wall ran out of space</p>}
				<div className="stat-row rise" style={d(0.6)}>
					<span><b>{fmt(t.ascents)}</b> {noun(t.ascents, 'log')}</span>
					<span><b>{fmt(t.routes)}</b> {noun(t.routes, 'route')}</span>
					<span><b>{fmt(t.crags)}</b> {noun(t.crags, 'crag')}</span>
				</div>
				{prev && prev.days > 0 && t.days !== prev.days && (
					<p className="hand hand--accent rise" style={d(0.85)}>
						{t.days > prev.days ? '↑' : '↓'} {Math.abs(Math.round(((t.days - prev.days) / prev.days) * 100))}% on {prev.year}
					</p>
				)}
			</>
		)
	});

	add(
		t.metres > 0 && {
			id: 'vertical',
			rock: 'granite',
			chalk: 'blue',
			label: 'Vertical metres',
			render: (active) => {
				const caps = t.metres / EL_CAP_M;
				return (
					<>
						<p className="label rise" style={d(0.1)}>Straight up</p>
						<p className="chalk-text giant rise" style={{ ...d(0.2), ...fit(`${fmt(t.metres)}m`, 44, 80, 0.5) }}>
							<Count value={t.metres} active={active} />
							<span className="unit">m</span>
						</p>
						<ElCaps caps={caps} />
						<p className="lede rise" style={d(0.8)}>
							{caps >= 1 ? (
								<>That's <span className="accent">El Capitan {caps.toFixed(1)}×</span>, one pitch at a time.</>
							) : (
								<>That's <span className="accent">{Math.round(caps * 100)}%</span> of the way up El Capitan.</>
							)}
						</p>
					</>
				);
			}
		}
	);

	add({
		id: 'calendar',
		rock: 'tufa',
		chalk: 'green',
		label: 'Your year',
		render: () => (
			<>
				<p className="label rise" style={d(0.1)}>Your year in chalk</p>
				<h2 className="chalk-text headline rise" style={d(0.2)}>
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
						<span><b>{w.longestBreak.days}-day</b> rest, then straight back on it</span>
					)}
				</div>
			</>
		)
	});

	add(
		w.topCrags.length > 0 && {
			id: 'crags',
			rock: 'sandstone',
			chalk: 'yellow',
			label: 'Top crags',
			render: () => {
				const [top, ...rest] = w.topCrags;
				return (
					<>
						<Holds className="deco deco--holds" />
						<p className="label rise" style={d(0.1)}>Your home crag</p>
						<h2 className="chalk-text title rise" style={{ ...d(0.2), ...fit(top.name, 22) }}>{top.name}</h2>
						<p className="hand rise" style={d(0.35)}>
							{plural(top.days, 'day')}, {plural(top.ascents, 'log')}. They should name a sector after you.
						</p>
						<ol className="rank rise" start={2} style={d(0.5)}>
							{rest.map((c, i) => (
								<li key={c.name} className="rise" style={d(0.6 + i * 0.12)}>
									<span className="rank__name">
										{c.name}
										{c.isNew && <Tape tilt={3} className="tape--sm">new</Tape>}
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
		w.hardest && {
			id: 'hardest',
			rock: 'sandstone',
			chalk: 'yellow',
			label: 'Hardest send',
			render: () => {
				const h = w.hardest!;
				// Hardest sends always carry a score: unscored sends never compete for hardest.
				const up = prev?.hardest && h.score! > prev.hardest.score!;
				return (
					<>
						<Handprint className="deco deco--hand-tr" />
						<p className="label rise" style={d(0.1)}>Hardest send</p>
						<p className="rise grade-hero" style={d(0.2)}>
							<Circled seed={3}>
								<span className="chalk-text giant grade accent" style={fit(h.grade ?? '', 42, 62, 0.5)}>
									{h.grade}
								</span>
							</Circled>
						</p>
						<h2 className="chalk-text headline rise" style={d(0.4)}>
							<RouteName name={h.route} />
						</h2>
						<p className="lede rise" style={d(0.5)}>
							{h.tick ?? 'Sent'} · {h.crag} · {day(h.date)}
						</p>
						{up && (
							<p className="hand hand--accent rise" style={d(0.7)}>
								↑ up from {prev!.hardest!.grade} in {prev!.year}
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
		w.project && {
			id: 'project',
			rock: 'tufa',
			chalk: 'pink',
			label: 'Project of the year',
			render: (active) => {
				const p = w.project!;
				return (
					<>
						<p className="label rise" style={d(0.1)}>Project of the year</p>
						<h2 className="chalk-text title rise" style={{ ...d(0.2), ...fit(p.climb.route, 17) }}>
							<RouteName name={p.climb.route} />
						</h2>
						<p className="rise" style={d(0.3)}>
							<GradeTape climb={p.climb} /> <Stars n={p.climb.stars} />
						</p>
						<div className="project-tally rise" style={d(0.45)}>
							<Tally n={p.sessions} max={60} />
							<p className="hand hand--lg">
								<b className="accent">
									<Count value={p.sessions} active={active} />
								</b>{' '}
								{noun(p.sessions, 'session')}
								{p.tries != null && (
									<>
										, <b className="accent">{p.tries}</b> {noun(p.tries, 'try', 'tries')}
									</>
								)}
							</p>
						</div>
						<p className="lede rise" style={d(0.6)}>
							First burn {day(p.firstTried, p.spannedYears)}
							{p.climb.crag ? ` at ${p.climb.crag}` : ''}.
						</p>
						<span className="sent stamp-in" style={d(1.1)}>
							<Tape tilt={-8} className="tape--lg">sent {day(p.climb.date)} ✓</Tape>
						</span>
					</>
				);
			}
		}
	);

	add(
		w.unfinished && {
			id: 'unfinished',
			rock: 'gritstone',
			chalk: 'yellow',
			label: 'Unfinished business',
			render: () => {
				const u = w.unfinished!;
				return (
					<>
						<Holds className="deco deco--holds" />
						<p className="label rise" style={d(0.1)}>Unfinished business</p>
						<h2 className="chalk-text title rise" style={{ ...d(0.2), ...fit(u.climb.route, 22) }}>
							<RouteName name={u.climb.route} />
						</h2>
						<p className="rise" style={d(0.3)}>
							<GradeTape climb={u.climb} tilt={2} /> <Stars n={u.climb.stars} />
						</p>
						<p className="lede rise" style={d(0.45)}>
							{plural(u.sessions, 'session')}
							{u.tries != null && `, ${plural(u.tries, 'try', 'tries')}`}
							{u.climb.crag ? ` at ${u.climb.crag}` : ''}. Last burn {day(u.lastTried)}.
						</p>
						<p className="hand hand--xl hand--accent rise" style={d(0.7)}>
							See you in {w.year + 1}.
							<Underline seed={4} />
						</p>
					</>
				);
			}
		}
	);

	add(
		w.pyramid.length > 0 && {
			id: 'pyramid',
			rock: 'basalt',
			chalk: 'blue',
			label: 'Grade pyramid',
			render: () => {
				const p = w.pyramid[0];
				const routes = p.rows.reduce((s, r) => s + r.count, 0);
				return (
					<>
						<p className="label rise" style={d(0.1)}>Your {p.discipline} pyramid</p>
						<h2 className="chalk-text headline rise" style={d(0.2)}>
							{plural(routes, 'route')}, {plural(p.rows.length, 'grade')}
						</h2>
						<div className="rise" style={d(0.3)}>
							<Pyramid rows={p.rows} />
						</div>
						<ul className="legend rise" style={d(0.9)}>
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
		rock: 'granite',
		chalk: 'pink',
		label: 'Month by month',
		render: () => (
			<>
				<p className="label rise" style={d(0.1)}>Month by month</p>
				<h2 className="chalk-text headline rise" style={d(0.2)}>
					{w.peakMonth != null ? peakCaption(w.months, w.peakMonth) : 'Your rhythm'}
				</h2>
				<div className="rise" style={d(0.3)}>
					<MonthBars months={w.months} peak={w.peakMonth} />
				</div>
				<div className="stat-row rise" style={d(0.8)}>
					<span><b>{Math.round(w.weekendShare * 100)}%</b> weekends</span>
					{w.bestDay && w.bestDay.ascents > 1 && <span><b>{dayLoad(w.bestDay)}</b> on your biggest day ({day(w.bestDay.date)})</span>}
				</div>
			</>
		)
	});

	add(
		w.styleMix.length > 0 && {
			id: 'styles',
			rock: 'gritstone',
			chalk: 'orange',
			label: 'Style mix',
			render: (active) => {
				const [headline, sub] = mixHeadline(w.styleMix);
				return (
					<>
						<p className="label rise" style={d(0.1)}>How you climb</p>
						<h2 className="chalk-text headline rise" style={d(0.2)}>
							{headline}
						</h2>
						<div className="mix">
							{w.styleMix.map((m, i) => (
								<div key={m.discipline} className={`mix__row rise${i === 0 ? ' mix__row--top' : ''}`} style={d(0.35 + i * 0.12)}>
									<b className="chalk-text mix__pct">
										<Count value={m.percent} active={active} />%
									</b>
									<div className="mix__body">
										<span className="mix__name">
											{m.label}
											{m.detail && <small> ({m.detail})</small>}
										</span>
										<span className="mix__bar">
											<span className="grow-x" style={{ ...d(0.5 + i * 0.12), width: `${Math.max(m.percent, 1)}%` }} />
										</span>
										<small className="mix__meta">
											{plural(m.count, 'log')} · {plural(m.days, 'day')}
											{m.hardest?.grade && <> · hardest {m.hardest.grade}</>}
										</small>
									</div>
								</div>
							))}
						</div>
						{sub && (
							<p className="lede rise" style={d(0.35 + w.styleMix.length * 0.12)}>
								{sub}
							</p>
						)}
					</>
				);
			}
		}
	);

	add(
		w.ticks.length > 0 && {
			id: 'ticks',
			rock: 'basalt',
			chalk: 'orange',
			label: 'How you ticked',
			render: () => {
				const [headline, sub] = tickHeadline(w);
				return (
					<>
						<p className="label rise" style={d(0.1)}>How you ticked</p>
						<div className="donut-wrap rise" style={d(0.2)}>
							<Donut segments={w.ticks.map((k) => ({ label: k.label, value: k.count, color: TICK_CHALK[k.kind] }))} />
							<span className="donut-wrap__center">
								{/* The ring counts every tick, attempts too, so its total is logs, not sends. */}
								<b className="chalk-text">{fmt(t.ascents)}</b>
								<small>{t.ascents === 1 ? 'log' : 'logs'}</small>
							</span>
						</div>
						<h2 className="chalk-text headline rise" style={d(0.5)}>{headline}</h2>
						<p className="hand rise" style={d(0.6)}>{sub}</p>
						<ul className="legend rise" style={d(0.75)}>
							{w.ticks.slice(0, 5).map((k) => (
								<li key={k.kind}>
									<i style={{ background: TICK_CHALK[k.kind] }} />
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
		w.partners.length > 0 && {
			id: 'partners',
			rock: 'sandstone',
			chalk: 'blue',
			label: 'Rope crew',
			render: () => (
				<>
					<p className="label rise" style={d(0.1)}>On belay</p>
					<h2 className="chalk-text title rise" style={{ ...d(0.2), ...fit(w.partners[0].name, 22) }}>{w.partners[0].name}</h2>
					<p className="hand rise" style={d(0.35)}>held your rope on {plural(w.partners[0].days, 'day')}. Buy them a beer.</p>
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

	add(
		(w.dna.length > 0 || w.classics.count > 0) && {
			id: 'dna',
			rock: 'limestone',
			chalk: 'green',
			label: w.dna.length ? 'Rock DNA' : 'Classics',
			render: () =>
				w.dna.length ? (
				<>
					<p className="label rise" style={d(0.1)}>Your rock DNA</p>
					<div className="dna">
						{w.dna.map((x, i) => (
							<div key={x.category} className="dna__item rise" style={d(0.25 + i * 0.15)}>
								<small>{x.category}</small>
								<b className="chalk-text">{x.category === 'Aspect' ? `${x.value}-facing` : x.value}</b>
								<span className="dna__bar">
									<span className="grow-x" style={{ ...d(0.5 + i * 0.15), width: `${Math.round(x.share * 100)}%` }} />
								</span>
							</div>
						))}
					</div>
					{w.classics.count > 0 && (
						<p className="lede rise" style={d(0.8)}>
							<span className="accent">{plural(w.classics.count, 'classic')}</span> ticked, including{' '}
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
				) : (
					// No rock tags to read: the classics carry the card on their own.
					<>
						<p className="label rise" style={d(0.1)}>Your classics</p>
						<p className="chalk-text giant rise" style={d(0.2)}>{fmt(w.classics.count)}</p>
						<p className="hand rise" style={d(0.35)}>
							{noun(w.classics.count, 'classic')} ticked: three-star routes, and climbs you rated classic.
						</p>
						<ol className="rank rank--from-1 rise" style={d(0.5)}>
							{w.classics.best.map((c, i) => (
								<li key={c.ascentId} className="rise" style={d(0.6 + i * 0.12)}>
									<span className="rank__name">{splitName(c.route)[0]}</span>
									<span className="rank__value">{c.grade}</span>
								</li>
							))}
						</ol>
					</>
				)
		}
	);

	add({
		id: 'personality',
		rock: 'basalt',
		chalk: 'pink',
		label: 'Climbing personality',
		render: () => (
			<>
				<Handprint className="deco deco--hand-bl" flip />
				<p className="label rise" style={d(0.1)}>Your climbing personality</p>
				<h2 className="chalk-text mega mega--personality rise" style={{ ...d(0.35), ...fit(w.personality.title, 22, 84, 0.52) }}>
					{w.personality.title}
				</h2>
				<p className="hand hand--xl hand--accent rise" style={d(0.8)}>“{w.personality.tagline}”</p>
				<p className="lede rise" style={d(1)}>{w.personality.evidence}</p>
			</>
		)
	});

	add({ id: 'summary', rock: 'basalt-soft', chalk: 'yellow', label: 'Your year on rock', render: () => <Summary w={w} site={site} /> });

	return slides;
}

export function Summary({ w, site }: { w: YearReview; site: string }) {
	const t = w.totals;
	return (
		<div className="summary">
			<div className="summary__head rise" style={d(0.1)}>
				<p className="hand hand--lg summary__name">{w.climber?.name ?? 'Your year'}</p>
				<p className="chalk-text summary__title">{w.year} on rock</p>
			</div>
			<p className="summary__persona rise" style={d(0.2)}>
				<Tape tilt={-2} className="tape--md tape--one-line" style={tapeFit(w.personality.title)}>
					{w.personality.title}
				</Tape>
			</p>
			<div className="summary__grid">
				{[
					[noun(t.sends, 'Send'), fmt(t.sends)],
					['Hardest', w.hardest?.grade ?? '–'],
					[noun(t.days, 'Day'), fmt(t.days)],
					[noun(t.crags, 'Crag'), fmt(t.crags)],
					// 8a.nu exports (and some logbooks) carry no heights; zero metres says nothing.
					t.metres > 0 ? [noun(Math.round(t.metres), 'Metre'), fmt(t.metres)] : [noun(t.sectors, 'Sector'), fmt(t.sectors)],
					[noun(t.countries, 'Country', 'Countries'), fmt(t.countries)]
				].map(([k, v], i) => (
					<div key={k} className="summary__stat rise" style={d(0.3 + i * 0.07)}>
						<b className="chalk-text">{v}</b>
						<small>{k}</small>
					</div>
				))}
			</div>
			<div className="summary__sends rise" style={d(0.8)}>
				<small>Big sends</small>
				<ol>
					{w.topSends.map((c) => (
						<li key={c.ascentId}>
							<b className="grade">{c.grade}</b>
							<span>{splitName(c.route)[0]}</span>
						</li>
					))}
				</ol>
			</div>
			<div className="summary__foot rise" style={d(1)}>
				<span>Logged on {site}</span>
			</div>
		</div>
	);
}
