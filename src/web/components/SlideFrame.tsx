import { toBlob } from 'html-to-image';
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

/**
 * Render the slide inside `container` to a PNG of exactly 1080×1920, Instagram's story size.
 * Drawn straight at that size: scaling by width alone left it a pixel or two short, from rounding.
 */
export async function slideBlob(container: HTMLElement | null): Promise<Blob | null> {
	const node = container?.querySelector<HTMLElement>('.slide');
	if (!node) return null;
	node.classList.add('is-capturing');
	try {
		return await toBlob(node, { canvasWidth: 1080, canvasHeight: 1920, pixelRatio: 1, cacheBust: true });
	} catch {
		return null;
	} finally {
		node.classList.remove('is-capturing');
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
