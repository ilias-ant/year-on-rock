import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { Logbook } from '../shared/types.ts';
import { ChalkDefs } from './components/chalk.tsx';
import { Setup } from './components/Setup.tsx';
import { openLogbook } from './data/sources.ts';
import { loadReview } from './lazy.ts';

const Review = lazy(loadReview);

const yearFromUrl = () => {
	if (typeof location === 'undefined') return undefined; // prerendering
	const y = Number(new URLSearchParams(location.search).get('year'));
	return Number.isInteger(y) && y > 1900 ? y : undefined;
};

/**
 * `hinted`: this browser held a logbook last time, so wait for it rather than show the landing page.
 * Otherwise the landing page (prerendered into index.html) stays up while storage is read.
 */
export function App({ hinted }: { hinted: boolean }) {
	// undefined while loading, null when this browser has no logbook yet.
	const [book, setBook] = useState<Logbook | null | undefined>(hinted ? undefined : null);
	const [year, setYear] = useState<number | undefined>(yearFromUrl);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			const next = await openLogbook();
			if (next?.ascents.length) await loadReview();
			setBook(next);
			setError(null);
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Could not open local storage.');
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const pickYear = (y: number) => {
		const url = new URL(location.href);
		url.searchParams.set('year', String(y));
		history.replaceState(null, '', url);
		setYear(y);
	};

	if (error) return <p className="error error--page">{error}</p>;
	if (book === undefined) return <div className="loading" aria-label="Loading" />;
	// Page-level chalk filters, for chalk text outside the slides.
	const setup = <Setup onChanged={load} />;
	return (
		<>
			<ChalkDefs />
			{book?.ascents.length ? (
				<Suspense fallback={<div className="loading" aria-label="Loading" />}>
					<Review book={book} year={year} onYear={pickYear} onChanged={load} fallback={setup} />
				</Suspense>
			) : (
				setup
			)}
		</>
	);
}
