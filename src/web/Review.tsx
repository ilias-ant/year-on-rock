/** The dashboard side of the app, split from the landing page: charts, cards, and the image exporter. */
import { useMemo, type ReactNode } from 'react';
import type { Logbook, Status } from '../shared/types.ts';
import { availableYears, computeYearReview, defaultYear } from '../shared/yearReview.ts';
import { Dashboard } from './components/Dashboard.tsx';
import { savedKey } from './data/sources.ts';

const statusOf = (book: Logbook): Status => ({
	source: book.source,
	syncedAt: book.syncedAt,
	ascentCount: book.ascents.length,
	years: availableYears(book.ascents),
	hasSavedKey: savedKey() != null
});

export default function Review({
	book,
	year,
	onYear,
	onChanged,
	fallback
}: {
	book: Logbook;
	year: number | undefined;
	onYear: (y: number) => void;
	onChanged: () => void;
	fallback: ReactNode;
}) {
	const status = useMemo(() => statusOf(book), [book]);
	const review = useMemo(() => {
		const y = year && status.years.includes(year) ? year : defaultYear(book.ascents);
		return y == null ? null : computeYearReview(book.ascents, book.profile, y);
	}, [book, status, year]);
	// Every ascent undated: nothing to review, so offer the data controls again.
	if (!review) return fallback;
	return <Dashboard w={review} status={status} onYear={onYear} onChanged={onChanged} />;
}
