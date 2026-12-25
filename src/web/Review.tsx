/** The dashboard side of the app, split from the landing page: charts, cards, and the image exporter. */
import { useMemo } from 'react';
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

/** Only rendered for a logbook with ascents, and every ascent has a date, so there is always a year. */
export default function Review({
	book,
	year,
	onYear,
	onChanged
}: {
	book: Logbook;
	year: number | undefined;
	onYear: (y: number) => void;
	onChanged: () => void;
}) {
	const status = useMemo(() => statusOf(book), [book]);
	const review = useMemo(() => {
		const y = year && status.years.includes(year) ? year : defaultYear(book.ascents)!;
		return computeYearReview(book.ascents, book.profile, y);
	}, [book, status, year]);
	return <Dashboard w={review} status={status} onYear={onYear} onChanged={onChanged} />;
}
