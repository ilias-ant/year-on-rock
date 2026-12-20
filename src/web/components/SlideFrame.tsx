import { toPng } from 'html-to-image';
import type { SlideDef } from '../slides.tsx';

export function SlideFrame({ slide, active }: { slide: SlideDef; active: boolean }) {
	return (
		<div className={`slide theme-${slide.theme}${active ? ' play' : ''}`} data-slide={slide.id}>
			<div className="slide__inner">{slide.render(active)}</div>
		</div>
	);
}

/** Render the slide inside `container` to a 1080×1920 PNG and download it. */
export async function saveSlideImage(container: HTMLElement | null, fileName: string) {
	const node = container?.querySelector<HTMLElement>('.slide');
	if (!node) return;
	node.classList.add('is-capturing');
	try {
		const url = await toPng(node, { pixelRatio: 1080 / node.offsetWidth, cacheBust: true });
		const a = document.createElement('a');
		a.href = url;
		a.download = fileName;
		a.click();
	} finally {
		node.classList.remove('is-capturing');
	}
}
