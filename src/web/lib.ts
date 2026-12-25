import { useEffect, useRef, useState } from 'react';
import type { DataSource } from '../shared/types.ts';
import { SHORT_MONTHS } from '../shared/yearReview.ts';

/** Where the logbook lives. The demo pretends to be theCrag, like the rest of the app. */
export const logbookSite = (source: DataSource | null) =>
	source === '8a' ? { name: '8a.nu', url: 'https://www.8a.nu' } : { name: 'theCrag', url: 'https://www.thecrag.com' };

export const fmt = (n: number) => Math.round(n).toLocaleString('en');

export const monthShort = (m: number) => SHORT_MONTHS[m];

/** `2026-05-20` → `20 May`; with the year → `20 May 2026`. */
export function day(iso: string, withYear = false): string {
	const [y, m, d] = iso.split('-').map(Number);
	return `${d} ${SHORT_MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`;
}

/** theCrag route names are often bilingual: `Goat Roof/Κατσίκα` → ['Goat Roof', 'Κατσίκα']. */
export function splitName(name: string): [string, string | null] {
	const parts = name.split('/').map((s) => s.trim()).filter(Boolean);
	return parts.length === 2 ? [parts[0], parts[1]] : [name, null];
}

/** The noun alone, singular or plural, for when the number is styled separately. */
export const noun = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);
export const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${noun(n, one, many)}`;

export const reducedMotion = () =>
	typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Animate 0 → target once `active` turns true. */
export function useCountUp(target: number, active: boolean, ms = 1050): number {
	const [value, setValue] = useState(active && reducedMotion() ? target : 0);
	useEffect(() => {
		if (!active) return;
		if (reducedMotion()) return setValue(target);
		let frame = 0;
		const start = performance.now();
		const tick = (now: number) => {
			const t = Math.min(1, (now - start) / ms);
			setValue(target * (1 - (1 - t) ** 4));
			if (t < 1) frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [target, active, ms]);
	return value;
}

/** True once the element has scrolled into view (stays true). */
export function useInView<T extends Element>(): [React.RefObject<T | null>, boolean] {
	const ref = useRef<T>(null);
	const [seen, setSeen] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el || seen) return;
		const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 });
		io.observe(el);
		return () => io.disconnect();
	}, [seen]);
	return [ref, seen];
}
