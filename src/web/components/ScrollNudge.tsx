import { useEffect, useState, type RefObject } from 'react';
import { reducedMotion } from '../lib.ts';

/**
 * A strip of tape at the bottom of the window, pointing at what sits below the fold.
 * It leaves for good on the first scroll, and never shows when the target is already in plain view.
 */
export function ScrollNudge({ target, count }: { target: RefObject<HTMLElement | null>; count: number }) {
	const [done, setDone] = useState(false);

	useEffect(() => {
		if (done) return;
		const check = () => {
			const top = target.current?.getBoundingClientRect().top ?? 0;
			if (window.scrollY > 40 || top < window.innerHeight * 0.7) setDone(true);
		};
		check();
		window.addEventListener('scroll', check, { passive: true });
		window.addEventListener('resize', check);
		return () => {
			window.removeEventListener('scroll', check);
			window.removeEventListener('resize', check);
		};
	}, [done, target]);

	const go = () => {
		target.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
		// The button is about to go; hand keyboard and screen-reader users on to the section.
		target.current?.focus({ preventScroll: true });
	};

	return (
		<div className={`nudge ${done ? 'is-done' : ''}`}>
			<button className="btn btn--light nudge__btn" onClick={go}>
				{count} more cards below
				<svg className="nudge__arrow" viewBox="0 0 24 28" aria-hidden="true">
					<path d="M12.6 2.5C11.6 9 12.9 16 12 24.5M3.5 16.2c3.4 2.1 6.2 4.9 8.4 8.6 1.9-3.9 4.7-6.9 8.3-9.3" />
				</svg>
			</button>
		</div>
	);
}
