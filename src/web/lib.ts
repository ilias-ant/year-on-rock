import { useEffect, useRef, useState } from 'react';
import type { Status } from '../shared/types.ts';
import type { YearReview } from '../shared/yearReview.ts';

const HEADERS = { 'x-requested-with': 'year-on-rock' };

async function call<T>(path: string, init?: RequestInit): Promise<T> {
	const res = await fetch(path, { ...init, headers: { ...HEADERS, ...init?.headers } });
	const body = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error((body as { error?: string }).error ?? `Request failed (${res.status}).`);
	return body as T;
}

export const api = {
	status: () => call<Status>('/api/status'),
	year: (year?: number) => call<YearReview>(`/api/year${year ? `?year=${year}` : ''}`),
	sync: () => call<Status>('/api/sync', { method: 'POST' }),
	demo: () => call<Status>('/api/demo', { method: 'POST' }),
	clear: () => call<Status>('/api/data', { method: 'DELETE' }),
	csv: (file: File) =>
		file.text().then((text) =>
			call<Status>('/api/import/csv', { method: 'POST', body: text, headers: { 'content-type': 'text/csv' } })
		)
};

export const fmt = (n: number) => Math.round(n).toLocaleString('en');

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthShort = (m: number) => MONTH_SHORT[m];

/** `2026-05-20` → `20 May`; with the year → `20 May 2026`. */
export function day(iso: string, withYear = false): string {
	const [y, m, d] = iso.split('-').map(Number);
	return `${d} ${MONTH_SHORT[m - 1]}${withYear ? ` ${y}` : ''}`;
}

/** theCrag route names are often bilingual: `Kiklopes/Κύκλωπες` → ['Kiklopes', 'Κύκλωπες']. */
export function splitName(name: string): [string, string | null] {
	const parts = name.split('/').map((s) => s.trim()).filter(Boolean);
	return parts.length === 2 ? [parts[0], parts[1]] : [name, null];
}

/** The noun alone, singular or plural, for when the number is styled separately. */
export const noun = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);
export const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${noun(n, one, many)}`;

const reducedMotion = () =>
	typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Animate 0 → target once `active` turns true. */
export function useCountUp(target: number, active: boolean, ms = 1400): number {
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
