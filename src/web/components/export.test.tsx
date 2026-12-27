// @vitest-environment happy-dom
import '../../test/dom.ts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { toCanvas } from 'html-to-image';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShareButton } from './ShareButton.tsx';
import { useSaveImage } from './SaveImage.tsx';
import { slideBlob } from './SlideFrame.tsx';

vi.mock('html-to-image', () => ({ toCanvas: vi.fn() }));
const toCanvasMock = vi.mocked(toCanvas);
const PNG = new Blob(['png'], { type: 'image/png' });
const ctx = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
/** What the final canvas encodes to. */
const canvasBlob = vi.fn<() => Blob | null>();

/** A container holding a fake slide; one image by default. */
function slideContainer(inner = '<img src="data:," alt="">') {
	const container = document.createElement('div');
	container.innerHTML = `<div class="slide">${inner}</div>`;
	document.body.append(container);
	return container;
}

beforeEach(() => {
	toCanvasMock.mockReset().mockImplementation(async () => document.createElement('canvas'));
	ctx.fillRect.mockReset();
	ctx.drawImage.mockReset();
	canvasBlob.mockReset().mockReturnValue(PNG);
	HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx) as never;
	HTMLCanvasElement.prototype.toBlob = function (callback: BlobCallback) {
		callback(canvasBlob());
	};
	HTMLImageElement.prototype.decode = vi.fn(async () => {});
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	document.body.innerHTML = '';
});

describe('slideBlob', () => {
	it('renders an off-screen copy at story size, then removes it', async () => {
		const container = slideContainer();
		expect(await slideBlob(container)).toBe(PNG);
		const [node, options] = toCanvasMock.mock.calls[0];
		expect(node.classList.contains('is-capturing')).toBe(true);
		expect(options).toEqual({ canvasWidth: 1080, canvasHeight: 1920, pixelRatio: 1 });
		expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 1080, 1920);
		expect(document.querySelectorAll('.slide')).toHaveLength(1);
	});

	it('saves the final number of a count still running on the page', async () => {
		const container = slideContainer('<b data-final="275 logs">12 logs</b>');
		await slideBlob(container);
		const [node] = toCanvasMock.mock.calls[0];
		expect(node.querySelector('b')!.textContent).toBe('275 logs');
		expect(container.querySelector('b')!.textContent).toBe('12 logs');
	});

	it('draws the rock straight onto the canvas, under the card and cropped to fill it', async () => {
		const container = slideContainer('<img class="rock" src="data:," alt=""><p>Sends</p>');
		const rock = container.querySelector('.rock')!;
		Object.defineProperties(rock, { naturalWidth: { value: 1000 }, naturalHeight: { value: 1000 } });
		await slideBlob(container);
		const [node] = toCanvasMock.mock.calls[0];
		expect(node.querySelector('.rock')).toBeNull();
		expect(node.style.background).toBe('transparent');
		const card = await toCanvasMock.mock.results[0].value;
		expect(ctx.drawImage.mock.calls).toEqual([
			[rock, -420, 0, 1920, 1920],
			[card, 0, 0]
		]);
	});

	it('keeps the chalk grain the same size on the card when laying it out wider', async () => {
		const container = slideContainer(
			'<svg><filter><feTurbulence baseFrequency="0.6 0.3"></feTurbulence><feTurbulence></feTurbulence>' +
				'<feDisplacementMap scale="1.5"></feDisplacementMap><feGaussianBlur stdDeviation="2"></feGaussianBlur></filter></svg>'
		);
		Object.defineProperty(container.querySelector('.slide'), 'offsetWidth', { value: 540 });
		await slideBlob(container);
		const [node] = toCanvasMock.mock.calls[0];
		const attrs = (tag: string, attr: string) => [...node.querySelectorAll(tag)].map((el) => el.getAttribute(attr));
		expect(attrs('feTurbulence', 'baseFrequency')).toEqual(['0.3 0.15', '']);
		expect(attrs('feDisplacementMap', 'scale')).toEqual(['3']);
		expect(attrs('feGaussianBlur', 'stdDeviation')).toEqual(['4']);
		// The card on the page keeps its own filters.
		expect(container.querySelector('feTurbulence')!.getAttribute('baseFrequency')).toBe('0.6 0.3');
	});

	it('gives nothing without a slide, and nothing when rendering fails', async () => {
		expect(await slideBlob(null)).toBeNull();
		expect(await slideBlob(document.createElement('div'))).toBeNull();
		HTMLImageElement.prototype.decode = vi.fn(async () => Promise.reject(new Error('broken image')));
		toCanvasMock.mockRejectedValueOnce(new Error('canvas tainted'));
		expect(await slideBlob(slideContainer())).toBeNull();
		expect(document.querySelectorAll('[aria-hidden="true"]')).toHaveLength(0);
	});
});

describe('useSaveImage', () => {
	const share = vi.fn();
	const createObjectURL = vi.fn(() => 'blob:card');
	const revokeObjectURL = vi.fn();
	let click: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		share.mockReset().mockResolvedValue(undefined);
		createObjectURL.mockClear();
		revokeObjectURL.mockClear();
		vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
		click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
	});
	afterEach(() => click.mockRestore());

	/** A phone (share sheet, touch screen), or a desktop that can share files but has a mouse. */
	const device = (kind: 'phone' | 'desktop-share' | 'desktop') => {
		vi.stubGlobal('navigator', { ...navigator, canShare: kind === 'desktop' ? undefined : () => true, share });
		window.matchMedia = ((query: string) => ({ matches: kind === 'phone' && query === '(pointer: coarse)' })) as typeof window.matchMedia;
	};

	function Saver({ container }: { container: HTMLElement | null }) {
		const { save, sheet } = useSaveImage();
		return (
			<>
				<button onClick={() => save(container, 'card.png')}>Save</button>
				{sheet}
			</>
		);
	}
	const save = () => act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));

	it('downloads the PNG on desktops, under the given name, and frees the URL later', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout'] });
		click.mockImplementation(function (this: HTMLAnchorElement) {
			expect(this.download).toBe('card.png');
			expect(this.href).toBe('blob:card');
		});
		for (const kind of ['desktop', 'desktop-share'] as const) {
			device(kind);
			const { unmount } = render(<Saver container={slideContainer()} />);
			await save();
			unmount();
		}
		expect(click).toHaveBeenCalledTimes(2);
		expect(share).not.toHaveBeenCalled();
		vi.advanceTimersByTime(60_000);
		expect(revokeObjectURL).toHaveBeenCalledWith('blob:card');
	});

	it('does nothing when there is no image', async () => {
		device('phone');
		render(<Saver container={null} />);
		await save();
		expect(click).not.toHaveBeenCalled();
		expect(share).not.toHaveBeenCalled();
	});

	it('hands the PNG to the share sheet on phones, so Save Image puts it in Photos', async () => {
		device('phone');
		render(<Saver container={slideContainer()} />);
		await save();
		const file: File = share.mock.calls[0][0].files[0];
		expect([file.name, file.type]).toEqual(['card.png', 'image/png']);
		expect(click).not.toHaveBeenCalled();
		// A closed share sheet needs nothing more.
		share.mockRejectedValueOnce(new DOMException('closed', 'AbortError'));
		await save();
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('shows the finished card when the tap expired: hold it to save, or share it now', async () => {
		device('phone');
		share.mockRejectedValueOnce(new DOMException('too slow', 'NotAllowedError'));
		const { unmount } = render(<Saver container={slideContainer()} />);
		await save();
		const sheet = screen.getByRole('dialog', { name: 'Save your card' });
		expect(screen.getByRole('img', { name: 'Your card, ready to save' }).getAttribute('src')).toBe('blob:card');
		expect(sheet.textContent).toContain('Press and hold the card to save it to your photos.');
		// Still too slow: the sheet stays.
		share.mockRejectedValueOnce(new DOMException('too slow', 'NotAllowedError'));
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(screen.getByRole('dialog')).toBeTruthy();
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(share).toHaveBeenCalledTimes(3);
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(revokeObjectURL).toHaveBeenCalledWith('blob:card');
		unmount();
	});

	it('closes the finished card with Close or Escape, without closing the story under it', async () => {
		device('phone');
		const storyKeys = vi.fn();
		window.addEventListener('keydown', storyKeys);
		render(<Saver container={slideContainer()} />);
		for (const close of [
			() => fireEvent.click(screen.getByRole('button', { name: 'Close' })),
			() => fireEvent.keyDown(window, { key: 'Escape' })
		]) {
			share.mockRejectedValueOnce(new DOMException('too slow', 'NotAllowedError'));
			await save();
			fireEvent.keyDown(window, { key: 'Enter' });
			expect(screen.getByRole('dialog')).toBeTruthy();
			act(close);
			expect(screen.queryByRole('dialog')).toBeNull();
		}
		expect(storyKeys.mock.calls.map(([e]) => e.key)).toEqual(['Enter', 'Enter']);
		window.removeEventListener('keydown', storyKeys);
	});
});

describe('ShareButton', () => {
	const share = vi.fn();
	const setNavigator = (canShare: unknown) => {
		vi.stubGlobal('navigator', { ...navigator, canShare, share });
	};

	function renderButton() {
		const frame = createRef<HTMLElement>();
		const container = slideContainer();
		(frame as { current: HTMLElement }).current = container;
		return render(<ShareButton frame={frame} fileName="card.png" className="btn" watch={1} />);
	}

	it('hides where the browser cannot share files', () => {
		setNavigator(undefined);
		expect(renderButton().container.textContent).toBe('');
		setNavigator(() => {
			throw new Error('no files');
		});
		expect(renderButton().container.textContent).toBe('');
	});

	it('renders the image ahead of time and shares it as a PNG file', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout'] });
		share.mockReset().mockResolvedValue(undefined);
		setNavigator(() => true);
		renderButton();
		await act(async () => vi.advanceTimersByTime(2500));
		expect(toCanvasMock).toHaveBeenCalledTimes(1);
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(toCanvasMock).toHaveBeenCalledTimes(1);
		const file: File = share.mock.calls[0][0].files[0];
		expect([file.name, file.type]).toEqual(['card.png', 'image/png']);
	});

	it('asks for a second tap when the first one expired, and ignores a closed share sheet', async () => {
		share.mockReset().mockRejectedValueOnce(new DOMException('too slow', 'NotAllowedError'));
		setNavigator(() => true);
		renderButton();
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(screen.getByRole('button').textContent).toBe('Tap again to share');
		share.mockRejectedValueOnce(new DOMException('closed', 'AbortError'));
		await act(async () => fireEvent.click(screen.getByRole('button')));
		expect(screen.getByRole('button').textContent).toBe('Share');
		share.mockResolvedValueOnce(undefined);
		await act(async () => fireEvent.click(screen.getByRole('button')));
		expect(share).toHaveBeenCalledTimes(3);
	});

	it('retries the render on the next tap when it failed', async () => {
		share.mockReset().mockResolvedValue(undefined);
		setNavigator(() => true);
		canvasBlob.mockReturnValueOnce(null);
		renderButton();
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(share).not.toHaveBeenCalled();
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(share).toHaveBeenCalledTimes(1);
	});
});
