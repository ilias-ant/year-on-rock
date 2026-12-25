import { useId, useRef, useState } from 'react';
import type { DataSource, Status } from '../../shared/types.ts';
import { clearAll, importCsv, loadDemo, savedKey, syncFromTheCrag } from '../data/sources.ts';
import { loadReview } from '../lazy.ts';

/** Sync / import / demo / clear controls, shared by the setup screen and the dashboard. */
export function useDataActions(onChanged: () => void) {
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const run = async (label: string, fn: () => Promise<unknown>) => {
		setBusy(label);
		setError(null);
		// Fetch the dashboard while the logbook is read; a failed fetch retries when it's needed.
		loadReview().catch(() => {});
		try {
			await fn();
			onChanged();
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Something went wrong.');
		} finally {
			setBusy(null);
		}
	};
	return { busy, setBusy, error, setError, run };
}

export function CsvButton({
	onFile,
	className = 'btn btn--ghost',
	disabled,
	children
}: {
	onFile: (f: File) => void;
	className?: string;
	disabled?: boolean;
	children: React.ReactNode;
}) {
	const input = useRef<HTMLInputElement>(null);
	return (
		<>
			<button className={className} disabled={disabled} onClick={() => input.current?.click()}>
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

/** Paste a Logbook Read key and sync. The key goes to theCrag through the app's pass-through only. */
export function KeyForm({
	onChanged,
	compact = false,
	inline = false
}: {
	onChanged: () => void;
	compact?: boolean;
	/** Key and button on one row (landing page). */
	inline?: boolean;
}) {
	const { busy, setBusy, error, setError, run } = useDataActions(onChanged);
	const [key, setKey] = useState('');
	const [remember, setRemember] = useState(false);
	const id = useId();
	const sync = () => run('Syncing', () => syncFromTheCrag(key.trim(), remember, (done, total) => setBusy(`Syncing ${done} of ${total}`)));
	return (
		<form
			className={`key-form${compact ? ' key-form--compact' : ''}${inline ? ' key-form--inline' : ''}`}
			onSubmit={(e) => {
				e.preventDefault();
				if (key.trim()) void sync();
			}}
		>
			<label htmlFor={`${id}-key`} className="key-form__label">
				Logbook Read API key
			</label>
			<input
				id={`${id}-key`}
				className="key-form__input"
				type="password"
				autoComplete="off"
				spellCheck={false}
				value={key}
				onChange={(e) => {
					setKey(e.target.value);
					setError(null);
				}}
				aria-invalid={error != null}
				aria-describedby={error ? `${id}-error` : undefined}
				placeholder="Paste your key"
				disabled={!!busy}
			/>
			<label className="key-form__remember">
				<input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} disabled={!!busy} /> Remember on this
				device
			</label>
			<button className={`btn btn--light${compact ? ' btn--sm' : ''}`} type="submit" disabled={!!busy || !key.trim()}>
				{busy ? `${busy}…` : inline ? 'Sync' : 'Sync my logbook'}
			</button>
			{error && (
				<p id={`${id}-error`} className="error" role="alert">
					{error}
				</p>
			)}
		</form>
	);
}

const SOURCE_LABELS: Record<DataSource, string> = {
	api: 'theCrag API',
	csv: 'a theCrag CSV export',
	'8a': 'an 8a.nu CSV export',
	demo: 'demo data'
};

export function DataMenu({ status, onChanged }: { status: Status; onChanged: () => void }) {
	const { busy, setBusy, error, run } = useDataActions(onChanged);
	const [askKey, setAskKey] = useState(false);
	const key = status.hasSavedKey ? savedKey() : null;
	return (
		<details className="data-menu">
			<summary className="btn btn--ghost btn--sm">{busy ? `${busy}…` : 'Data'}</summary>
			<div className="data-menu__panel">
				<p className="data-menu__status">
					{status.ascentCount.toLocaleString('en')} ascents from{' '}
					{SOURCE_LABELS[status.source!]}, saved in this browser
				</p>
				<CsvButton className="btn btn--light btn--sm" disabled={!!busy} onFile={(f) => run('Importing', () => importCsv(f))}>
					Import CSV export
				</CsvButton>
				{key ? (
					<button
						className="btn btn--ghost btn--sm"
						disabled={!!busy}
						onClick={() => run('Syncing', () => syncFromTheCrag(key, true, (d, t) => setBusy(`Syncing ${d} of ${t}`)))}
					>
						Sync from theCrag
					</button>
				) : askKey ? (
					<KeyForm onChanged={onChanged} compact />
				) : (
					<button className="btn btn--ghost btn--sm" disabled={!!busy} onClick={() => setAskKey(true)}>
						Sync with an API key
					</button>
				)}
				<button className="btn btn--ghost btn--sm" disabled={!!busy} onClick={() => run('Loading', loadDemo)}>
					Load demo data
				</button>
				<button
					className="btn btn--danger btn--sm"
					disabled={!!busy}
					onClick={() => confirm('Remove your logbook (and any remembered API key) from this browser?') && run('Clearing', clearAll)}
				>
					Clear data
				</button>
				{error && (
					<p className="error" role="alert">
						{error}
					</p>
				)}
			</div>
		</details>
	);
}
