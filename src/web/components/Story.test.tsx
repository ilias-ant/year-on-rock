// @vitest-environment happy-dom
import '../../test/dom.ts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SlideDef } from '../slides.tsx';
import { Story } from './Story.tsx';

const { saveImage } = vi.hoisted(() => ({ saveImage: vi.fn(async () => {}) }));
vi.mock('./SaveImage.tsx', async (load) => ({ ...(await load<object>()), useSaveImage: () => ({ save: saveImage, sheet: null }) }));

const slides: SlideDef[] = ['one', 'two', 'three'].map((id) => ({
	id,
	rock: 'basalt',
	chalk: 'yellow',
	label: `Slide ${id}`,
	render: () => <p>{`content ${id}`}</p>
}));

const onClose = vi.fn();
const current = () => document.querySelector('.story .slide')?.getAttribute('data-slide');
const key = (k: string) => act(() => void fireEvent.keyDown(window, { key: k }));
const frame = () => document.querySelector<HTMLElement>('.story__frame')!;

/** Tap the frame at x (of 300px wide), optionally holding it for `holdMs`. */
function tap(x: number, holdMs = 0, target: Element = frame()) {
	frame().getBoundingClientRect = () => ({ left: 0, width: 300 }) as DOMRect;
	act(() => void fireEvent.pointerDown(frame()));
	act(() => vi.advanceTimersByTime(holdMs));
	act(() => void fireEvent.pointerUp(target, { clientX: x }));
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
	onClose.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('Story', () => {
	it('autoplays to the next slide, locks page scroll, and stops on the last slide', () => {
		const { unmount } = render(<Story slides={slides} start={0} onClose={onClose} fileName="card.png" />);
		expect(document.body.style.overflow).toBe('hidden');
		expect(current()).toBe('one');
		act(() => vi.advanceTimersByTime(7100));
		expect(current()).toBe('two');
		act(() => vi.advanceTimersByTime(7100));
		expect(current()).toBe('three');
		expect(screen.getByText('Slide 3 of 3: Slide three')).toBeTruthy();
		act(() => vi.advanceTimersByTime(20_000));
		expect(current()).toBe('three');
		unmount();
		expect(document.body.style.overflow).toBe('');
	});

	it('pauses with the button or space, and moves with the arrow keys', () => {
		render(<Story slides={slides} start={0} onClose={onClose} fileName="card.png" />);
		fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
		act(() => vi.advanceTimersByTime(10_000));
		expect(current()).toBe('one');
		key(' ');
		expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
		key(' ');
		expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
		key('ArrowRight');
		expect(current()).toBe('two');
		key('ArrowLeft');
		key('ArrowLeft');
		expect(current()).toBe('one');
		key('x');
		key('Escape');
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('taps the left third to go back and elsewhere to go on; holding pauses until release', () => {
		render(<Story slides={slides} start={1} onClose={onClose} fileName="card.png" />);
		tap(50);
		expect(current()).toBe('one');
		tap(200);
		expect(current()).toBe('two');
		tap(200, 500);
		expect(current()).toBe('two');
		act(() => vi.advanceTimersByTime(10_000));
		expect(current()).toBe('three');
	});

	it('ignores taps on buttons and links inside the slide', () => {
		const withLink: SlideDef[] = [{ ...slides[0], render: () => <a href="#x">link</a> }, slides[1]];
		render(<Story slides={withLink} start={0} onClose={onClose} fileName="card.png" />);
		tap(200, 0, screen.getByText('link'));
		expect(current()).toBe('one');
	});

	it('offers save, replay, and close on the last slide', () => {
		render(<Story slides={slides} start={2} onClose={onClose} fileName="card.png" />);
		fireEvent.click(screen.getByRole('button', { name: 'Save image' }));
		expect(saveImage).toHaveBeenCalledWith(frame(), 'card.png');
		fireEvent.click(screen.getByRole('button', { name: 'Replay from the start' }));
		expect(current()).toBe('one');
		fireEvent.click(screen.getByRole('button', { name: 'Close story' }));
		expect(onClose).toHaveBeenCalled();
	});
});
