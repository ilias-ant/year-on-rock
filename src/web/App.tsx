import { useCallback, useEffect, useState } from 'react';
import type { Status } from '../shared/types.ts';
import type { YearReview } from '../shared/yearReview.ts';
import { ChalkDefs } from './components/chalk.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { Setup } from './components/Setup.tsx';
import { api } from './lib.ts';

const yearFromUrl = () => {
	const y = Number(new URLSearchParams(location.search).get('year'));
	return Number.isInteger(y) && y > 1900 ? y : undefined;
};

export function App() {
	const [status, setStatus] = useState<Status | null>(null);
	const [review, setReview] = useState<YearReview | null>(null);
	const [year, setYear] = useState<number | undefined>(yearFromUrl);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			const s = await api.status();
			setStatus(s);
			const y = year && s.years.includes(year) ? year : undefined;
			setReview(s.ascentCount ? await api.year(y) : null);
			setError(null);
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Could not reach the server.');
		}
	}, [year]);

	useEffect(() => {
		void load();
	}, [load]);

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
				<Setup status={status} onChanged={load} />
			</>
		);
	return (
		<>
			{defs}
			<Dashboard w={review} status={status} onYear={pickYear} onChanged={load} />
		</>
	);
}
