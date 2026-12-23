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
	// Capture an off-screen copy showing the final frame. Toggling the capture class on the card
	// itself restarted its entrance animations, so it visibly flickered and replayed.
	const stage = document.createElement('div');
	stage.setAttribute('aria-hidden', 'true');
	stage.style.cssText = `position: fixed; left: -10000px; top: 0; width: ${node.offsetWidth}px; pointer-events: none;`;
	const copy = node.cloneNode(true) as HTMLElement;
	copy.classList.add('is-capturing');
	stage.append(copy);
	document.body.append(stage);
	try {
		await Promise.all([...copy.querySelectorAll('img')].map((img) => img.decode().catch(() => {})));
		return await toBlob(copy, { canvasWidth: 1080, canvasHeight: 1920, pixelRatio: 1 });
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
