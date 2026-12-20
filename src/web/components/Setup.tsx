import type { Status } from '../../shared/types.ts';
import { api } from '../lib.ts';
import { Handprint, RockFace, Tape } from './chalk.tsx';
import { CsvButton, useDataActions } from './DataMenu.tsx';

export function Setup({ status, onChanged }: { status: Status; onChanged: () => void }) {
	const { busy, error, run } = useDataActions(onChanged);
	return (
		<main className="setup">
			<div className="page-rock" aria-hidden="true">
				<RockFace rock="basalt" />
			</div>
			<Handprint />
			<Tape tilt={-3}>Climbing Wrapped</Tape>
			<h1 className="chalk-text setup__title">
				Your year
				<br />
				<span className="accent">on rock.</span>
			</h1>
			<p className="setup__lede">
				Bring your theCrag logbook. We'll chalk up your days out, hardest sends, project of the year and climbing personality.
			</p>
			<div className="setup__options">
				<div className="option">
					<h2>Sync with theCrag</h2>
					{status.apiKeyConfigured ? (
						<>
							<p>Your supporter API key is set. We'll read your logbook once and keep a copy on this computer.</p>
							<button className="btn btn--primary" disabled={!!busy} onClick={() => run('Syncing', api.sync)}>
								{busy === 'Syncing' ? 'Syncing…' : 'Sync my logbook'}
							</button>
						</>
					) : (
						<p>
							Supporters can add <code>THECRAG_API_KEY</code> to <code>.env</code> and restart. See{' '}
							<a href="https://www.thecrag.com/en/article/logbookreadapi">theCrag's API article</a>.
						</p>
					)}
				</div>
				<div className="option">
					<h2>Upload a CSV export</h2>
					<p>Export your logbook as CSV from your theCrag profile, then drop it in here.</p>
					<CsvButton className="btn btn--light" onFile={(f) => run('Importing', () => api.csv(f))}>
						{busy === 'Importing' ? 'Importing…' : 'Choose CSV file'}
					</CsvButton>
				</div>
				<div className="option">
					<h2>Just looking?</h2>
					<p>Try it with an invented climber's year.</p>
					<button className="btn btn--ghost" disabled={!!busy} onClick={() => run('Loading', api.demo)}>
						Load demo data
					</button>
				</div>
			</div>
			{error && (
				<p className="error" role="alert">
					{error}
				</p>
			)}
		</main>
	);
}
