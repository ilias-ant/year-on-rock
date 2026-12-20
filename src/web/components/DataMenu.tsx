import { useRef, useState } from 'react';
import type { Status } from '../../shared/types.ts';
import { api } from '../lib.ts';

/** Sync / import / demo / clear controls, shared by the setup screen and the dashboard. */
export function useDataActions(onChanged: () => void) {
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const run = async (label: string, fn: () => Promise<unknown>) => {
		setBusy(label);
		setError(null);
		try {
			await fn();
			onChanged();
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Something went wrong.');
		} finally {
			setBusy(null);
		}
	};
	return { busy, error, run };
}

export function CsvButton({ onFile, className = 'btn btn--ghost', children }: { onFile: (f: File) => void; className?: string; children: React.ReactNode }) {
	const input = useRef<HTMLInputElement>(null);
	return (
		<>
			<button className={className} onClick={() => input.current?.click()}>
				{children}
			</button>
			<input
				ref={input}
				type="file"
				accept=".csv,text/csv"
				hidden
				onChange={(e) => {
					const f = e.target.files?.[0];
					if (f) onFile(f);
					e.target.value = '';
				}}
			/>
		</>
	);
}

export function DataMenu({ status, onChanged }: { status: Status; onChanged: () => void }) {
	const { busy, error, run } = useDataActions(onChanged);
	return (
		<details className="data-menu">
			<summary className="btn btn--ghost btn--sm">{busy ? `${busy}…` : 'Data'}</summary>
			<div className="data-menu__panel">
				<p className="data-menu__status">
					{status.ascentCount.toLocaleString('en')} ascents from{' '}
					{status.source === 'api' ? 'theCrag API' : status.source === 'csv' ? 'a CSV export' : 'demo data'}
				</p>
				{status.apiKeyConfigured && (
					<button className="btn btn--light btn--sm" disabled={!!busy} onClick={() => run('Syncing', api.sync)}>
						Sync from theCrag
					</button>
				)}
				<CsvButton className="btn btn--ghost btn--sm" onFile={(f) => run('Importing', () => api.csv(f))}>
					Import CSV export
				</CsvButton>
				<button className="btn btn--ghost btn--sm" disabled={!!busy} onClick={() => run('Loading', api.demo)}>
					Load demo data
				</button>
				<button
					className="btn btn--danger btn--sm"
					disabled={!!busy}
					onClick={() => confirm('Remove the cached logbook from this computer?') && run('Clearing', api.clear)}
				>
					Clear data
				</button>
				{error && <p className="error" role="alert">{error}</p>}
			</div>
		</details>
	);
}
