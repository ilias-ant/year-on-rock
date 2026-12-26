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

/**
 * Twelve tiny month grids; a dot for each climbing day, brighter for bigger days.
 * Accent dots are days with at least one send, white dots days out without one.
 */
export function YearCalendar({ year, calendar }: { year: number; calendar: YearReview['calendar'] }) {
	const byDate = new Map(calendar.map((c) => [c.date, c]));
	const max = Math.max(1, ...calendar.map((c) => c.ascents));
	const sendDays = calendar.filter((c) => c.sends > 0).length;
	const plainDays = calendar.length - sendDays;
	return (
		<>
		<div className="year-cal" role="img" aria-label={`${calendar.length} climbing ${calendar.length === 1 ? 'day' : 'days'} in ${year}, ${sendDays} with a send`}>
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
										title={hit ? `${day(iso)}: ${hit.ascents} logged, ${hit.sends ? `${hit.sends} sent` : 'no sends'}` : undefined}
									/>
								);
							})}
						</div>
					</div>
				);
			})}
		</div>
		<ul className="legend year-cal__legend" aria-hidden="true">
			{sendDays > 0 && (
				<li>
					<i className="year-cal__key has-send" /> sent something
				</li>
			)}
			{plainDays > 0 && (
				<li>
					<i className="year-cal__key" /> climbed, no send
				</li>
			)}
		</ul>
		</>
	);
}

export function Donut({ segments }: { segments: { label: string; value: number; color: string }[] }) {
	const total = segments.reduce((s, x) => s + x.value, 0);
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

type PyramidRow = YearReview['pyramid'][number]['rows'][number];

/**
 * Every grade, up to `limit` rows. Only a year spread over even more grades folds its easiest ones
 * into a last "≤5c" row (relative to that climber's own grades), so the counts still add up to the
 * sends in the headline.
 */
function pyramidRows(rows: PyramidRow[], limit: number): PyramidRow[] {
	if (rows.length <= limit) return rows;
	const easier = rows.slice(limit - 1);
	const sum = (key: 'count' | 'firstGo') => easier.reduce((s, r) => s + r[key], 0);
	return [...rows.slice(0, limit - 1), { ...easier[0], grade: `≤${easier[0].grade}`, count: sum('count'), firstGo: sum('firstGo') }];
}

/** Rows at full size; with more, they shrink so the chart stays this tall. */
const FULL_ROWS = 10;

export function Pyramid({ rows, limit = 14 }: { rows: PyramidRow[]; limit?: number }) {
	const shown = pyramidRows(rows, limit);
	const max = Math.max(1, ...shown.map((r) => r.count));
	return (
		<div className="pyramid" style={{ '--row-scale': Math.min(1, FULL_ROWS / shown.length) } as CSSProperties}>
			{shown.map((r, i) => (
				<div key={r.grade} className="pyramid__row">
					<span className="pyramid__grade">{r.grade}</span>
					<span className="pyramid__track">
						<span
							className="pyramid__bar grow-x"
							style={{
								...delay(shown.length - i, 0.07),
								width: `${Math.max(8, (r.count / max) * 100)}%`,
								background: BAND_COLORS[r.band - 1]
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
