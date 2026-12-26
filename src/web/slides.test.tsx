// @vitest-environment happy-dom
import { setReducedMotion } from '../test/dom.ts';
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { demoLogbook } from '../shared/demo.ts';
import { computeYearReview, defaultYear, type ClimbRef, type StyleShare, type YearReview } from '../shared/yearReview.ts';
import { SlideFrame } from './components/SlideFrame.tsx';
import { buildSlides } from './slides.tsx';

const demo = demoLogbook();
const BASE = computeYearReview(demo.ascents, demo.profile, defaultYear(demo.ascents)!);

const climb = (over: Partial<ClimbRef> = {}): ClimbRef => ({ ...BASE.hardest!, ...over });
const share = (discipline: StyleShare['discipline'], percent: number, over: Partial<StyleShare> = {}): StyleShare => ({
	discipline,
	label: { sport: 'Sport', trad: 'Trad', boulder: 'Bouldering', other: 'Other' }[discipline],
	detail: null,
	count: percent,
	percent,
	days: 1,
	hardest: null,
	...over
});

/** Render every slide of a review, inactive then active, and return the page text by slide id. */
function renderAll(w: YearReview): Record<string, string> {
	const text: Record<string, string> = {};
	for (const slide of buildSlides(w)) {
		for (const active of [false, true]) {
			const { container, unmount } = render(<SlideFrame slide={slide} active={active} />);
			text[slide.id] = container.textContent ?? '';
			unmount();
		}
	}
	return text;
}

// Reduced motion shows every count-up at its final value.
beforeEach(() => setReducedMotion(true));

const variant = (patch: Partial<YearReview>): YearReview => ({ ...BASE, ...patch });

describe('slides', () => {
	it('renders the demo year end to end', () => {
		const text = renderAll(BASE);
		expect(Object.keys(text)).toContain('summary');
		expect(text.intro).toContain(`Hey ${demo.profile!.name!.split(' ')[0]},`);
	});

	it('skips slides with nothing to show, and words the rest for a quiet year', () => {
		const quiet = variant({
			climber: { name: null, login: 'jdoe', avatar: null, country: null },
			totals: { ...BASE.totals, metres: 0, days: 1, sends: 1 },
			previous: null,
			topCrags: [],
			hardest: null,
			project: null,
			unfinished: null,
			pyramid: [],
			styleMix: [],
			ticks: [],
			partners: [],
			dna: [],
			classics: { count: 0, best: [] },
			peakMonth: null,
			bestDay: null,
			longestWeekStreak: null,
			longestBreak: null,
			topSends: []
		});
		const text = renderAll(quiet);
		expect(Object.keys(text)).toEqual(['intro', 'days', 'calendar', 'months', 'personality', 'summary']);
		expect(text.intro).toContain('Hey jdoe,');
		expect(text.calendar).toContain('Every day out counts');
		expect(text.months).toContain('Your rhythm');
		expect(text.summary).toContain('–');
		expect(text.summary).toMatch(/^Your year\d{4} on rock/);
		expect(text.summary).toMatch(/Send.*Hardest.*Day.*Crags?.*Sectors?.*Countr/);
		expect(text.summary).not.toMatch(/\dMetres?/);
		expect(renderAll(BASE).summary).toContain('Metres');
		expect(renderAll(variant({ climber: null })).intro).toContain('Hey climber,');
	});

	it('celebrates a bigger year: more days, a new hardest grade, and a wall of tallies', () => {
		const text = renderAll(
			variant({
				totals: { ...BASE.totals, days: 120, metres: 12_000 },
				previous: { year: BASE.year - 1, ascents: 1, sends: 1, days: 60, metres: 10, hardest: climb({ grade: '5a', score: 1 }) },
				hardest: climb({ tick: null, crag: 'Sunny Wall' }),
				hardestFirstGo: climb({ ascentId: 'other', tick: 'Onsight' }),
				longestWeekStreak: { weeks: 5, from: `${BASE.year}-03-02`, to: `${BASE.year}-04-05` },
				longestBreak: { days: 30, from: `${BASE.year}-06-01`, to: `${BASE.year}-07-01` }
			})
		);
		expect(text.days).toContain('…and the wall ran out of space');
		expect(text.days).toContain('↑ 100% on');
		expect(text.hardest).toContain('↑ up from 5a');
		expect(text.hardest).toContain('Sent · Sunny Wall');
		expect(text.hardest).toContain('Hardest first go');
		expect(text.vertical).toContain('El Capitan 13.3×');
		expect(text.calendar).toContain('5 weeks in a row');
		expect(text.calendar).toContain('30-day rest');
	});

	it('names the busiest month, owning up to a tie on days', () => {
		const months = BASE.months.map((m) => ({ ...m, days: 0, ascents: 0 }));
		months[4] = { ...months[4], days: 7, ascents: 12 };
		months[9] = { ...months[9], days: 7, ascents: 14 };
		expect(renderAll(variant({ months, peakMonth: 9 })).months).toContain('Oct led: 7\u00a0days, 14\u00a0logs');
		months[4] = { ...months[4], days: 1, ascents: 1 };
		expect(renderAll(variant({ months, peakMonth: 9 })).months).toContain('Oct led with 7 days');
		const single = months.map((m) => ({ ...m, days: m.month === 0 ? 1 : 0 }));
		expect(renderAll(variant({ months: single, peakMonth: 0 })).months).toContain('Jan led with 1 day');
		const bestDay = { date: `${BASE.year}-06-27`, ascents: 5, sends: 1, metres: 90, crag: 'Sunny Wall', routes: ['a', 'b'] };
		expect(renderAll(variant({ bestDay })).months).toContain('5 logs on 2 routes on your biggest day');
		// Every day had one log: there is no biggest day to speak of.
		expect(renderAll(variant({ bestDay: { ...bestDay, ascents: 1, routes: ['a'] } })).months).not.toContain('biggest day');
	});

	it('shows every grade, shrinking the rows past ten and folding only the easiest past fourteen', () => {
		const pyramidOf = (n: number) => {
			const rows = Array.from({ length: n }, (_, i) => ({ grade: `g${i}`, score: 100 - i, band: 3, count: i + 1, firstGo: i % 2 }));
			const slide = buildSlides(variant({ pyramid: [{ discipline: 'sport', rows }] })).find((s) => s.id === 'pyramid')!;
			const { container, unmount } = render(<SlideFrame slide={slide} active />);
			const chart = container.querySelector<HTMLElement>('.pyramid')!;
			const shown = [...chart.querySelectorAll('.pyramid__row')].map((r) => [
				r.querySelector('.pyramid__grade')!.textContent,
				Number(r.querySelector('.pyramid__count')!.textContent)
			]);
			const result = {
				text: container.textContent,
				scale: chart.style.getPropertyValue('--row-scale'),
				shown,
				chart: chart.cloneNode(true) as HTMLElement
			};
			unmount();
			return result;
		};
		expect(pyramidOf(10)).toMatchObject({ scale: '1', shown: expect.arrayContaining([['g9', 10]]) });
		const twelve = pyramidOf(12);
		expect(twelve.shown).toHaveLength(12);
		expect(Number(twelve.scale)).toBeCloseTo(10 / 12);

		// Sixteen grades: the hardest thirteen, then one row for the climber's three easiest.
		const sixteen = pyramidOf(16);
		expect(sixteen.text).toContain('136 routes, 16 grades');
		expect(sixteen.shown).toHaveLength(14);
		expect(sixteen.shown.at(-1)).toEqual(['≤g13', 14 + 15 + 16]);
		expect(sixteen.shown.reduce((s, [, n]) => s + (n as number), 0)).toBe(136);
		const folded = [...sixteen.chart.querySelectorAll<HTMLElement>('.pyramid__row')].at(-1)!;
		expect(folded.querySelector<HTMLElement>('.pyramid__firstgo')!.style.width).toBe(`${(2 / 45) * 100}%`);
	});

	it('handles a smaller year, and a hardest send that was also the hardest first go', () => {
		const text = renderAll(
			variant({
				totals: { ...BASE.totals, days: 10, metres: 450 },
				previous: { year: BASE.year - 1, ascents: 1, sends: 1, days: 20, metres: 10, hardest: climb({ score: 1e6 }) },
				hardestFirstGo: BASE.hardest
			})
		);
		expect(text.days).toContain('↓ 50% on');
		expect(text.vertical).toContain('50% of the way up El Capitan');
		expect(text.hardest).not.toContain('up from');
		expect(text.hardest).not.toContain('Hardest first go');
		const twice = renderAll(variant({ totals: { ...BASE.totals, metres: 1500 } }));
		expect(twice.vertical).toContain('Each one is El Capitan');
	});

	it('words projects, unfinished business, and crags with or without a crag name', () => {
		const project = {
			climb: climb({ crag: null, stars: null, band: null, route: 'Goat Roof/Κατσίκα' }),
			sessions: 1,
			tries: 1,
			firstTried: `${BASE.year - 1}-12-01`,
			spannedYears: true
		};
		const unfinished = { climb: climb({ crag: null, stars: 3 }), sessions: 2, tries: 5, lastTried: `${BASE.year}-11-01` };
		const text = renderAll(variant({ project, unfinished }));
		expect(text.project).toContain('1 session, 1 try');
		expect(text.project).toContain(`First burn 1 Dec ${BASE.year - 1}.`);
		expect(text.project).toContain('Κατσίκα');
		expect(text.unfinished).toContain('2 sessions, 5 tries. Last burn 1 Nov.');
		const untold = renderAll(variant({ project: { ...project, sessions: 15, tries: null }, unfinished: { ...unfinished, tries: null } }));
		expect(untold.project).toContain('15 sessions');
		expect(untold.project).not.toMatch(/tr(y|ies)/);
		expect(untold.unfinished).toContain('2 sessions. Last burn 1 Nov.');
		const atCrag = renderAll(
			variant({
				project: { ...project, climb: climb({ crag: 'Sunny Wall' }) },
				unfinished: { ...unfinished, climb: climb({ crag: 'Sunny Wall' }) }
			})
		);
		expect(atCrag.project).toContain('at Sunny Wall.');
		expect(atCrag.unfinished).toContain('at Sunny Wall.');
	});

	it('marks new crags and lists the rest of the rope crew', () => {
		const crag = { name: 'Sunny Wall', country: null, url: null, days: 3, ascents: 4, sends: 2, isNew: false };
		const text = renderAll(
			variant({
				topCrags: [crag, { ...crag, name: 'New Wall', isNew: true }, { ...crag, name: 'Old Wall' }],
				partners: [{ name: 'Mira', days: 4, ascents: 9 }]
			})
		);
		expect(text.crags).toContain('New Wallnew');
		expect(text.partners).toContain('Mira');
		expect(text.partners).not.toContain('2.');
	});

	it('words the tick headline for burners, first-go climbers, and everyone else', () => {
		const t = (kind: YearReview['ticks'][number]['kind'], count: number) => ({ kind, label: kind, count });
		const headline = (ticks: YearReview['ticks'], sends = 10) => renderAll(variant({ ticks, totals: { ...BASE.totals, sends } })).ticks;
		expect(headline([t('hangdog', 5)])).toContain('5 hang dogs.');
		expect(headline([t('attempt', 4)])).toContain('4 attempts.');
		expect(headline([t('onsight', 6), t('flash', 1)])).toContain('7 first-go sends.');
		expect(headline([t('redpoint', 6)])).toContain('6 redpoints.');
		expect(headline([t('redpoint', 1)], 0)).toContain('Your tick of choice.');
		expect(renderAll(variant({ totals: { ...BASE.totals, ascents: 1 } })).ticks).toContain('1log');
	});

	it('words the style mix for specialists, pairs, all-rounders, and mostly-one climbers', () => {
		const mix = (styleMix: StyleShare[]) => renderAll(variant({ styleMix })).styles;
		expect(mix([share('sport', 100)])).toMatch(/A sport climber through and through\..*Every log this year was sport\./);
		expect(mix([share('other', 100, { detail: 'aid' })])).toContain('Every log this year was aid.');
		expect(mix([share('sport', 85), share('trad', 15)])).toMatch(/A sport climber at heart\..*With a little trad on the side\./);
		expect(mix([share('sport', 50), share('trad', 30), share('boulder', 20)])).toContain('A true all-rounder.');
		expect(mix([share('sport', 60), share('trad', 40, { hardest: climb({ grade: '6c' }) })])).toContain('hardest 6c');
		expect(mix([share('sport', 70), share('trad', 20), share('other', 10)])).toContain('Mostly sport.');
	});

	it('shows rock DNA and classics on their own', () => {
		const dnaOnly = renderAll(variant({ dna: [{ category: 'Aspect', value: 'N', share: 0.6 }], classics: { count: 0, best: [] } }));
		expect(dnaOnly.dna).toContain('N-facing');
		const both = renderAll(
			variant({ dna: [{ category: 'Rock', value: 'Limestone', share: 1 }], classics: { count: 1, best: [climb({ route: 'Goat Roof' })] } })
		);
		expect(both.dna).toContain('1 classic ticked, including Goat Roof.');
		// Without rock tags, the classics carry the card: their count, and the best of them with grades.
		const best = [climb({ ascentId: 'x', route: 'Goat Roof', grade: '7b' }), climb({ ascentId: 'y', route: 'Kid Goat', grade: '6a' })];
		const classicsOnly = renderAll(variant({ dna: [], classics: { count: 2, best } }));
		expect(classicsOnly.dna).toBe('Your classics2classics ticked: three-star routes, and climbs you rated classic.Goat Roof7bKid Goat6a');
		expect(buildSlides(variant({ dna: [], classics: { count: 2, best } })).find((s) => s.id === 'dna')!.label).toBe('Classics');
	});

	it('shows ungraded sends with a placeholder grade, and a one-day calendar', () => {
		const ungraded = climb({ grade: null });
		const oneDay = [{ date: `${BASE.year}-01-01`, ascents: 1, sends: 0 }];
		const text = renderAll(
			variant({
				hardest: ungraded,
				hardestFirstGo: null,
				project: { climb: ungraded, sessions: 2, tries: 3, firstTried: `${BASE.year}-01-01`, spannedYears: false },
				calendar: oneDay
			})
		);
		expect(text.project).toContain('?');
		const calendar = buildSlides(variant({ calendar: oneDay })).find((s) => s.id === 'calendar')!;
		const { container } = render(<SlideFrame slide={calendar} active />);
		expect(container.querySelector('.year-cal')?.getAttribute('aria-label')).toBe(`1 climbing day in ${BASE.year}, 0 with a send`);
	});

	it('sizes a single huge El Capitan count as one sketch with a multiplier', () => {
		expect(renderAll(variant({ totals: { ...BASE.totals, metres: 20_000 } })).vertical).toContain('×22');
	});
});
