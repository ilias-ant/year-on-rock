// @vitest-environment happy-dom
import { observers, setReducedMotion } from '../test/dom.ts';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { day, fmt, monthShort, noun, plural, reducedMotion, splitName, useCountUp, useInView } from './lib.ts';

afterEach(() => vi.useRealTimers());

describe('formatting', () => {
	it('formats numbers, days, months, and plurals', () => {
		expect(fmt(1485.6)).toBe('1,486');
		expect(monthShort(0)).toBe('Jan');
		expect(day('2026-05-20')).toBe('20 May');
		expect(day('2026-05-20', true)).toBe('20 May 2026');
		expect(noun(1, 'try', 'tries')).toBe('try');
		expect(noun(2, 'try', 'tries')).toBe('tries');
		expect(plural(1, 'day')).toBe('1 day');
		expect(plural(1200, 'day')).toBe('1,200 days');
	});

	it('splits bilingual route names, leaving other slashes alone', () => {
		expect(splitName('Goat Roof/Κατσίκα')).toEqual(['Goat Roof', 'Κατσίκα']);
		expect(splitName('Plain')).toEqual(['Plain', null]);
		expect(splitName('A/B/C')).toEqual(['A/B/C', null]);
	});

	it('reads the reduced-motion preference, and says no without a window', () => {
		setReducedMotion(true);
		expect(reducedMotion()).toBe(true);
		vi.stubGlobal('window', undefined);
		expect(reducedMotion()).toBe(false);
		vi.unstubAllGlobals();
	});
});

function Counter({ target, active }: { target: number; active: boolean }) {
	return <output>{Math.round(useCountUp(target, active, 100))}</output>;
}

describe('useCountUp', () => {
	it('stays at zero until active, then counts up to the target', () => {
		vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
		const { rerender, unmount } = render(<Counter target={50} active={false} />);
		expect(screen.getByRole('status').textContent).toBe('0');
		rerender(<Counter target={50} active />);
		act(() => vi.advanceTimersByTime(50));
		const mid = Number(screen.getByRole('status').textContent);
		expect(mid).toBeGreaterThan(0);
		expect(mid).toBeLessThan(50);
		act(() => vi.advanceTimersByTime(200));
		expect(screen.getByRole('status').textContent).toBe('50');
		unmount();
	});

	it('jumps straight to the target with reduced motion', () => {
		setReducedMotion(true);
		const { rerender } = render(<Counter target={7} active />);
		expect(screen.getByRole('status').textContent).toBe('7');
		rerender(<Counter target={9} active />);
		expect(screen.getByRole('status').textContent).toBe('9');
	});
});

function Seen() {
	const [ref, seen] = useInView<HTMLDivElement>();
	return <div ref={ref}>{seen ? 'seen' : 'hidden'}</div>;
}

describe('useInView', () => {
	it('turns true once the element scrolls into view, then stops watching', () => {
		render(<Seen />);
		expect(screen.getByText('hidden')).toBeTruthy();
		act(() => observers[0].enter());
		expect(screen.getByText('seen')).toBeTruthy();
		expect(observers[0].disconnected).toBe(true);
	});
});
