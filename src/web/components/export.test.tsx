// @vitest-environment happy-dom
import '../../test/dom.ts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { toBlob } from 'html-to-image';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShareButton } from './ShareButton.tsx';
import { saveSlideImage, slideBlob } from './SlideFrame.tsx';

vi.mock('html-to-image', () => ({ toBlob: vi.fn() }));
const toBlobMock = vi.mocked(toBlob);
const PNG = new Blob(['png'], { type: 'image/png' });

/** A container holding a fake slide with one image. */
function slideContainer() {
	const container = document.createElement('div');
	container.innerHTML = '<div class="slide"><img src="data:," alt=""></div>';
	document.body.append(container);
	return container;
}

beforeEach(() => {
	toBlobMock.mockReset().mockResolvedValue(PNG);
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
		const [node, options] = toBlobMock.mock.calls[0];
		expect(node.classList.contains('is-capturing')).toBe(true);
		expect(options).toEqual({ canvasWidth: 1080, canvasHeight: 1920, pixelRatio: 1 });
		expect(document.querySelectorAll('.slide')).toHaveLength(1);
	});

	it('gives nothing without a slide, and nothing when rendering fails', async () => {
		expect(await slideBlob(null)).toBeNull();
		expect(await slideBlob(document.createElement('div'))).toBeNull();
		HTMLImageElement.prototype.decode = vi.fn(async () => Promise.reject(new Error('broken image')));
		toBlobMock.mockRejectedValueOnce(new Error('canvas tainted'));
		expect(await slideBlob(slideContainer())).toBeNull();
		expect(document.querySelectorAll('[aria-hidden="true"]')).toHaveLength(0);
	});
});

describe('saveSlideImage', () => {
	it('downloads the PNG under the given name and frees the URL later', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout'] });
		const createObjectURL = vi.fn(() => 'blob:card');
		const revokeObjectURL = vi.fn();
		vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
			expect(this.download).toBe('card.png');
			expect(this.href).toBe('blob:card');
		});
		await saveSlideImage(slideContainer(), 'card.png');
		expect(click).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(60_000);
		expect(revokeObjectURL).toHaveBeenCalledWith('blob:card');
	});

	it('does nothing when there is no image', async () => {
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
		await saveSlideImage(null, 'card.png');
		expect(click).not.toHaveBeenCalled();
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
		expect(toBlobMock).toHaveBeenCalledTimes(1);
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(toBlobMock).toHaveBeenCalledTimes(1);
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
		toBlobMock.mockResolvedValueOnce(null);
		renderButton();
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(share).not.toHaveBeenCalled();
		await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share' })));
		expect(share).toHaveBeenCalledTimes(1);
	});
});
