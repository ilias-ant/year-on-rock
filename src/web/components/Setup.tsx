import { useLayoutEffect } from 'react';
import { importCsv, loadDemo } from '../data/sources.ts';
import { RockFace } from './chalk.tsx';
import { ClippingPhoto, PhotoCredit } from './Gear.tsx';
import { CsvButton, KeyForm, useDataActions } from './DataMenu.tsx';
import { SourceLink } from './SourceLink.tsx';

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
							or{' '}
							<a href="https://www.8a.nu/" target="_blank" rel="noopener noreferrer">
								8a.nu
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
						<h2>Upload a CSV export</h2>
						<p>
							Export your logbook as CSV from{' '}
							<a href="https://www.thecrag.com/en/article/exportlogbook" target="_blank" rel="noopener noreferrer">
								theCrag
							</a>{' '}
							or{' '}
							<a href="https://www.8a.nu/faq" target="_blank" rel="noopener noreferrer">
								8a.nu
							</a>{' '}
							and choose the file. It never leaves your browser.
						</p>
						<CsvButton className="btn btn--light" disabled={!!busy} onFile={(f) => run('Importing', () => importCsv(f))}>
							{busy === 'Importing' ? 'Importing…' : 'Choose CSV file'}
						</CsvButton>
					</div>
					<div className="option">
						<h2>Sync with theCrag</h2>
						<p>
							Supporters can paste a{' '}
							<a href="https://www.thecrag.com/en/article/logbookreadapi" target="_blank" rel="noopener noreferrer">
								Logbook Read API key
							</a>
							. It only ever goes to theCrag.
						</p>
						<KeyForm onChanged={onChanged} inline />
					</div>
					<div className="option">
						<h2>Just looking?</h2>
						<p>Try it with a made-up climber's year.</p>
						<button className="btn btn--light" disabled={!!busy} onClick={() => run('Loading', loadDemo)}>
							Demo
						</button>
					</div>
				</div>
				{error && (
					<p className="error" role="alert">
						{error}
					</p>
				)}
				<footer className="setup__foot">
					<SourceLink className="setup__credit" />
					<PhotoCredit />
				</footer>
			</div>
		</main>
	);
}
