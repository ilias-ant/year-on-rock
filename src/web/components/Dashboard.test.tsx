// @vitest-environment happy-dom
import { observers, setReducedMotion } from '../../test/dom.ts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { demoLogbook } from '../../shared/demo.ts';
import type { Status } from '../../shared/types.ts';
import { computeYearReview } from '../../shared/yearReview.ts';
import { Dashboard } from './Dashboard.tsx';
import { ScrollNudge } from './ScrollNudge.tsx';

const { saveImage } = vi.hoisted(() => ({ saveImage: vi.fn(async () => {}) }));
vi.mock('./SaveImage.tsx', async (load) => ({ ...(await load<object>()), useSaveImage: () => ({ save: saveImage, sheet: null }) }));

const demo = demoLogbook();
const review = computeYearReview(demo.ascents, demo.profile, 2026);
const status: Status = { source: 'demo', syncedAt: '2026-12-01T10:00:00Z', ascentCount: 10, years: [2026, 2025], hasSavedKey: false };

function renderDashboard(over: { w?: typeof review; status?: Partial<Status> } = {}) {
	const onYear = vi.fn();
	const utils = render(<Dashboard w={over.w ?? review} status={{ ...status, ...over.status }} onYear={onYear} onChanged={() => {}} />);
	return { ...utils, onYear };
}

describe('Dashboard', () => {
	it('greets the climber, lists the facts, and switches years', () => {
		const { onYear } = renderDashboard();
		expect(screen.getByText(`${demo.profile!.name!.split(' ')[0]}, this was your`)).toBeTruthy();
		expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0);
		expect(screen.getByRole('button', { name: '2026' }).getAttribute('aria-pressed')).toBe('true');
		fireEvent.click(screen.getByRole('button', { name: '2025' }));
		expect(onYear).toHaveBeenCalledWith(2025);
		expect(document.querySelector('.foot')?.textContent).toContain('demo data');
		expect(document.querySelector('.hero__lede')?.textContent).toMatch(/^\d+ days on rock, \d+ logs and [\d,]+ metres of climbing\.$/);
	});

	it('offers every year in the logbook, not just the latest few', () => {
		const years = Array.from({ length: 12 }, (_, i) => 2026 - i);
		renderDashboard({ status: { years } });
		const nav = screen.getByRole('navigation', { name: 'Year' });
		expect([...nav.querySelectorAll('button')].map((b) => Number(b.textContent))).toEqual(years);
	});

	it('leaves metres out of the hero when the logbook has no heights', () => {
		renderDashboard({ w: { ...review, totals: { ...review.totals, days: 6, ascents: 7, metres: 0 } } });
		expect(document.querySelector('.hero__lede')?.textContent).toBe('6 days on rock and 7 logs.');
	});

	it('words the hero for a nameless climber with no facts and no sync time', () => {
		renderDashboard({ w: { ...review, climber: null, facts: [] }, status: { source: 'csv', syncedAt: null } });
		expect(screen.getByText('This was your')).toBeTruthy();
		expect(document.querySelector('.facts')).toBeNull();
		expect(screen.queryByText(/updated/)).toBeNull();
	});

	it('credits 8a.nu, in the footer and on the summary card, for an 8a.nu export', () => {
		renderDashboard({ status: { source: '8a' } });
		const foot = document.querySelector('.foot a')!;
		expect([foot.textContent, foot.getAttribute('href')]).toEqual(['8a.nu', 'https://www.8a.nu']);
		expect(screen.getAllByText('Logged on 8a.nu').length).toBeGreaterThan(0);
	});

	it('links the footer to the open-source code', () => {
		renderDashboard();
		const code = screen.getByRole('link', { name: 'Open source on GitHub' });
		expect(code.getAttribute('href')).toBe('https://github.com/ilias-ant/year-on-rock');
		expect(code.closest('.foot')!.textContent).toContain('Made with \u2665\uFE0E for climbers');
	});

	it('plays the story from the start or from a card, and closes it', () => {
		renderDashboard();
		fireEvent.click(screen.getByRole('button', { name: '▶ Play the story' }));
		expect(document.querySelector('.story .slide')?.getAttribute('data-slide')).toBe('intro');
		fireEvent.click(screen.getByRole('button', { name: 'Close story' }));
		expect(document.querySelector('.story')).toBeNull();
		fireEvent.click(screen.getByRole('button', { name: 'Open Days on rock in story mode' }));
		expect(document.querySelector('.story .slide')?.getAttribute('data-slide')).toBe('days');
	});

	it('plays each card once it scrolls into view, and saves cards as images', async () => {
		renderDashboard();
		act(() => observers.forEach((o) => o.enter()));
		expect(document.querySelectorAll('.tiles .slide.play').length).toBeGreaterThan(0);
		const save = screen.getByRole('button', { name: 'Save Days on rock as an image' });
		await act(async () => fireEvent.click(save));
		expect(saveImage).toHaveBeenCalledWith(expect.any(HTMLElement), 'year-on-rock-2026-days.png');
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save Your year on rock as an image' })));
		expect(saveImage).toHaveBeenLastCalledWith(expect.any(HTMLElement), 'year-on-rock-2026.png');
	});
});

describe('ScrollNudge', () => {
	function renderNudge(top: number | null) {
		const target = createRef<HTMLElement>();
		if (top != null) {
			const el = document.createElement('section');
			el.getBoundingClientRect = () => ({ top }) as DOMRect;
			el.scrollIntoView = vi.fn();
			el.focus = vi.fn();
			(target as { current: HTMLElement }).current = el;
		}
		render(<ScrollNudge target={target} count={14} />);
		return target;
	}
	const nudge = () => document.querySelector('.nudge')!;

	it('points below the fold until the first scroll', () => {
		renderNudge(5000);
		expect(nudge().className).not.toContain('is-done');
		const scrollY = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(100);
		act(() => void window.dispatchEvent(new Event('scroll')));
		expect(nudge().className).toContain('is-done');
		scrollY.mockRestore();
	});

	it('never shows when the cards are already in view, or there is nothing to point at', () => {
		renderNudge(100);
		expect(nudge().className).toContain('is-done');
	});

	it('scrolls to the cards and hands focus on, smoothly unless motion is reduced', () => {
		const target = renderNudge(5000);
		fireEvent.click(screen.getByRole('button', { name: /14 more cards below/ }));
		expect(target.current!.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
		expect(target.current!.focus).toHaveBeenCalledWith({ preventScroll: true });
		setReducedMotion(true);
		fireEvent.click(screen.getByRole('button', { name: /14 more cards below/ }));
		expect(target.current!.scrollIntoView).toHaveBeenLastCalledWith({ behavior: 'auto' });
	});

	it('copes with a missing target', () => {
		renderNudge(null);
		fireEvent.click(screen.getByRole('button', { name: /14 more cards below/ }));
		expect(nudge().className).toContain('is-done');
	});
});
