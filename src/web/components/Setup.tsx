import { useLayoutEffect } from 'react';
import { importCsv, loadDemo } from '../data/sources.ts';
import { RockFace, Tape } from './chalk.tsx';
import { ClippingPhoto } from './Gear.tsx';
import { CsvButton, KeyForm, useDataActions } from './DataMenu.tsx';

export function Setup({ onChanged }: { onChanged: () => void }) {
	const { busy, error, run } = useDataActions(onChanged);
	// On phones the cards sit below the fold; without this the dashboard would open already scrolled down.
	useLayoutEffect(() => () => window.scrollTo(0, 0), []);
	return (
		<main className="setup">
			<div className="page-rock" aria-hidden="true">
				<RockFace rock="basalt" />
			</div>
			<div className="setup__inner">
				<div className="setup__hero">
					<div className="setup__intro">
						<Tape tilt={-3}>Year on Rock</Tape>
						<h1 className="chalk-text setup__title">
							Your year
							<br />
							<span className="accent">on rock.</span>
						</h1>
						<p className="hand setup__slogan">Like Spotify Wrapped, but for your climbing year.</p>
						<p className="setup__lede">
							Turn your{' '}
							<a href="https://www.thecrag.com/" target="_blank" rel="noopener noreferrer">
								theCrag
							</a>{' '}
							logbook into a story you can share.
						</p>
						<ul className="setup__facts">
							<li>Free</li>
							<li>No sign-up</li>
							<li>Your logbook stays in your browser</li>
						</ul>
					</div>
					<ClippingPhoto className="setup__art" />
				</div>
				<div className="setup__options">
					<div className="option">
						<h2>Sync with theCrag</h2>
						<p>
							Supporters can paste a{' '}
							<a href="https://www.thecrag.com/en/article/logbookreadapi" target="_blank" rel="noopener noreferrer">
								Logbook Read API key
							</a>
							. It stays in this browser, and notes are never kept.
						</p>
						<KeyForm onChanged={onChanged} inline />
					</div>
					<div className="option">
						<h2>Upload a CSV export</h2>
						<p>
							<a href="https://www.thecrag.com/en/article/exportlogbook" target="_blank" rel="noopener noreferrer">
								Export your logbook as CSV
							</a>{' '}
							from theCrag and choose the file. It never leaves your browser.
						</p>
						<CsvButton className="btn btn--light" disabled={!!busy} onFile={(f) => run('Importing', () => importCsv(f))}>
							{busy === 'Importing' ? 'Importing…' : 'Choose CSV file'}
						</CsvButton>
					</div>
					<div className="option">
						<h2>Just looking?</h2>
						<p>Try it with an invented climber's year.</p>
						<button className="btn btn--ghost" disabled={!!busy} onClick={() => run('Loading', loadDemo)}>
							Load demo data
						</button>
					</div>
				</div>
				{error && (
					<p className="error" role="alert">
						{error}
					</p>
				)}
			</div>
		</main>
	);
}
