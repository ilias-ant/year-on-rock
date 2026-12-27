import { useCallback, useEffect, useRef, useState } from 'react';
import type { SlideDef } from '../slides.tsx';
import { ShareButton } from './ShareButton.tsx';
import { useSaveImage } from './SaveImage.tsx';
import { SlideFrame } from './SlideFrame.tsx';

const DURATION = 7000;

/** Full-screen, Instagram-story style player. Tap right/left, arrows, space to pause, Esc to close. */
export function Story({ slides, start, onClose, fileName }: { slides: SlideDef[]; start: number; onClose: () => void; fileName: string }) {
	const [index, setIndex] = useState(start);
	const [paused, setPaused] = useState(false);
	const [progress, setProgress] = useState(0);
	const frameRef = useRef<HTMLDivElement>(null);
	const { save: saveImage, sheet } = useSaveImage();
	const holdTimer = useRef<number | undefined>(undefined);
	const held = useRef(false);
	const last = index === slides.length - 1;

	const go = useCallback(
		(delta: number) => {
			setProgress(0);
			setIndex((i) => Math.min(slides.length - 1, Math.max(0, i + delta)));
		},
		[slides.length]
	);

	useEffect(() => {
		if (paused || last) return;
		let frame = 0;
		let prev = performance.now();
		const tick = (now: number) => {
			const dt = now - prev;
			prev = now;
			setProgress((p) => {
				const next = p + dt / DURATION;
				if (next >= 1) {
					go(1);
					return 0;
				}
				return next;
			});
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [paused, last, index, go]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onClose();
			else if (e.key === 'ArrowRight') go(1);
			else if (e.key === 'ArrowLeft') go(-1);
			else if (e.key === ' ') {
				e.preventDefault();
				setPaused((p) => !p);
			}
		};
		window.addEventListener('keydown', onKey);
		document.body.style.overflow = 'hidden';
		return () => {
			window.removeEventListener('keydown', onKey);
			document.body.style.overflow = '';
		};
	}, [go, onClose]);

	// Press and hold pauses; a quick tap navigates by which half was tapped.
	const onPointerDown = () => {
		held.current = false;
		holdTimer.current = window.setTimeout(() => {
			held.current = true;
			setPaused(true);
		}, 220);
	};
	const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
		window.clearTimeout(holdTimer.current);
		if (held.current) {
			setPaused(false);
			return;
		}
		if ((e.target as HTMLElement).closest('button, a')) return;
		const rect = e.currentTarget.getBoundingClientRect();
		go(e.clientX - rect.left < rect.width / 3 ? -1 : 1);
	};

	const slide = slides[index];
	return (
		<div className="story" role="dialog" aria-modal="true" aria-label="Your climbing year, story mode">
			<div className="story__stage">
				<div className="story__bars" aria-hidden="true">
					{slides.map((s, i) => (
						<span key={s.id} className="story__bar">
							<span style={{ width: `${i < index ? 100 : i === index ? (last ? 100 : progress * 100) : 0}%` }} />
						</span>
					))}
				</div>
				<div className="story__top">
					{last ? (
						<>
							<ShareButton frame={frameRef} fileName={fileName} className="btn btn--light btn--sm" />
							<button className="btn btn--light btn--sm" onClick={() => saveImage(frameRef.current, fileName)}>
								Save image
							</button>
							<button className="icon-btn" onClick={() => go(-(slides.length - 1))} aria-label="Replay from the start">
								↺
							</button>
						</>
					) : (
						<button className="icon-btn" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play' : 'Pause'}>
							{paused ? '▶' : '❚❚'}
						</button>
					)}
					<button className="icon-btn" onClick={onClose} aria-label="Close story">
						✕
					</button>
				</div>
				<div className="story__frame" ref={frameRef} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
					<SlideFrame key={slide.id} slide={slide} active />
				</div>
				<p className="sr-only" aria-live="polite">
					Slide {index + 1} of {slides.length}: {slide.label}
				</p>
			</div>
			{sheet}
		</div>
	);
}
