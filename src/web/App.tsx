import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Logbook } from '../shared/types.ts';
import { computeYearReview, defaultYear } from '../shared/yearReview.ts';
import { ChalkDefs } from './components/chalk.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { Setup } from './components/Setup.tsx';
import { loadLogbook, statusOf } from './data/sources.ts';

const yearFromUrl = () => {
	const y = Number(new URLSearchParams(location.search).get('year'));
	return Number.isInteger(y) && y > 1900 ? y : undefined;
};

export function App() {
	// undefined while loading, null when this browser has no logbook yet.
	const [book, setBook] = useState<Logbook | null | undefined>(undefined);
	const [year, setYear] = useState<number | undefined>(yearFromUrl);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			setBook(await loadLogbook());
			setError(null);
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Could not open local storage.');
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const status = useMemo(() => (book === undefined ? null : statusOf(book)), [book]);
	const review = useMemo(() => {
		if (!book?.ascents.length || !status) return null;
		const y = year && status.years.includes(year) ? year : defaultYear(book.ascents);
		return y == null ? null : computeYearReview(book.ascents, book.profile, y);
	}, [book, status, year]);

	const pickYear = (y: number) => {
		const url = new URL(location.href);
		url.searchParams.set('year', String(y));
		history.replaceState(null, '', url);
		setYear(y);
	};

	// Page-level chalk filters, for chalk text outside the slides.
	const defs = <ChalkDefs />;
	if (error) return <p className="error error--page">{error}</p>;
	if (!status) return <div className="loading" aria-label="Loading" />;
	if (!review)
		return (
			<>
				{defs}
				<Setup onChanged={load} />
			</>
		);
	return (
		<>
			{defs}
			<Dashboard w={review} status={status} onYear={pickYear} onChanged={load} />
		</>
	);
}
