import { toCanvas } from 'html-to-image';
import type { CSSProperties } from 'react';
import { CHALK, type SlideDef } from '../slides.tsx';
import { ChalkDefs, RockFace } from './chalk.tsx';

export function SlideFrame({ slide, active }: { slide: SlideDef; active: boolean }) {
	return (
		<div
			className={`slide rock-${slide.rock}${active ? ' play' : ''}`}
			data-slide={slide.id}
			style={{ '--accent': CHALK[slide.chalk] } as CSSProperties}
		>
			<RockFace rock={slide.rock} />
			<ChalkDefs />
			<div className="slide__inner">{slide.render(active)}</div>
		</div>
	);
}

const STORY_WIDTH = 1080;
const STORY_HEIGHT = 1920;

/**
 * Keep the chalk filters' grain the same size relative to the card when it's laid out `scale` times
 * wider: their noise and displacement are measured in CSS pixels, not in the card's units.
 */
function scaleFilters(root: HTMLElement, scale: number) {
	const times = (el: Element, attr: string, by: number) =>
		el.setAttribute(
			attr,
			(el.getAttribute(attr) ?? '').replace(/[\d.]+/g, (n) => String(Number(n) * by))
		);
	root.querySelectorAll('feTurbulence').forEach((el) => times(el, 'baseFrequency', 1 / scale));
	root.querySelectorAll('feDisplacementMap').forEach((el) => times(el, 'scale', scale));
	root.querySelectorAll('feGaussianBlur').forEach((el) => times(el, 'stdDeviation', scale));
}

/** Draw `img` over the whole canvas, cropped to fill it, like object-fit: cover. */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
	const scale = Math.max(STORY_WIDTH / img.naturalWidth, STORY_HEIGHT / img.naturalHeight);
	const w = img.naturalWidth * scale;
	const h = img.naturalHeight * scale;
	ctx.drawImage(img, (STORY_WIDTH - w) / 2, (STORY_HEIGHT - h) / 2, w, h);
}

/**
 * Render the slide inside `container` to a PNG of exactly 1080×1920, Instagram's story size.
 * - The copy is laid out at that full width (everything on a card is sized in its own width),
 *   because Safari applies CSS filters at layout size: a phone-sized copy scaled up left the chalk
 *   text blurry.
 * - The rock is drawn straight onto the canvas, under the rest of the card. Inside html-to-image's
 *   SVG, Safari often drew the frame before the rock photo had decoded, leaving a plain background.
 */
export async function slideBlob(container: HTMLElement | null): Promise<Blob | null> {
	const node = container?.querySelector<HTMLElement>('.slide');
	if (!node) return null;
	// Capture an off-screen copy showing the final frame. Toggling the capture class on the card
	// itself restarted its entrance animations, so it visibly flickered and replayed.
	const stage = document.createElement('div');
	stage.setAttribute('aria-hidden', 'true');
	stage.style.cssText = `position: fixed; left: -10000px; top: 0; width: ${STORY_WIDTH}px; pointer-events: none;`;
	const copy = node.cloneNode(true) as HTMLElement;
	copy.classList.add('is-capturing');
	copy.querySelector('.rock')?.remove();
	copy.style.background = 'transparent';
	if (node.offsetWidth) scaleFilters(copy, STORY_WIDTH / node.offsetWidth);
	stage.append(copy);
	document.body.append(stage);
	try {
		const rock = node.querySelector<HTMLImageElement>('.rock');
		await Promise.all([rock, ...copy.querySelectorAll('img')].map((img) => img?.decode().catch(() => {})));
		const card = await toCanvas(copy, { canvasWidth: STORY_WIDTH, canvasHeight: STORY_HEIGHT, pixelRatio: 1 });
		const canvas = document.createElement('canvas');
		canvas.width = STORY_WIDTH;
		canvas.height = STORY_HEIGHT;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = getComputedStyle(node).backgroundColor;
		ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
		if (rock?.naturalWidth) drawCover(ctx, rock);
		ctx.drawImage(card, 0, 0);
		return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
	} catch {
		return null;
	} finally {
		stage.remove();
	}
}

/** Download the slide inside `container` as a PNG. */
export async function saveSlideImage(container: HTMLElement | null, fileName: string) {
	const blob = await slideBlob(container);
	if (!blob) return;
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = fileName;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
