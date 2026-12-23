import { useMemo, useRef, useState } from 'react';
import type { Status } from '../../shared/types.ts';
import type { YearReview } from '../../shared/yearReview.ts';
import { fmt, plural, useInView } from '../lib.ts';
import { buildSlides, type SlideDef } from '../slides.tsx';
import { RockFace, Tape } from './chalk.tsx';
import { DataMenu } from './DataMenu.tsx';
import { ShareButton } from './ShareButton.tsx';
import { ScrollNudge } from './ScrollNudge.tsx';
import { SlideFrame, saveSlideImage } from './SlideFrame.tsx';
import { Story } from './Story.tsx';

function Tile({ slide, index, onOpen }: { slide: SlideDef; index: number; onOpen: (i: number) => void }) {
	const [ref, seen] = useInView<HTMLButtonElement>();
	return (
		<button ref={ref} className="tile" onClick={() => onOpen(index)} aria-label={`Open ${slide.label} in story mode`}>
			<SlideFrame slide={slide} active={seen} />
			<span className="tile__label">
				<Tape tilt={index % 2 ? 1.5 : -1.5}>
					{String(index + 1).padStart(2, '0')} · {slide.label}
				</Tape>
			</span>
		</button>
	);
}

export function Dashboard({
	w,
	status,
	onYear,
	onChanged
}: {
	w: YearReview;
	status: Status;
	onYear: (y: number) => void;
	onChanged: () => void;
}) {
	const slides = useMemo(() => buildSlides(w), [w]);
	const [open, setOpen] = useState<number | null>(null);
	const summaryRef = useRef<HTMLDivElement>(null);
	const tilesRef = useRef<HTMLElement>(null);
	const name = w.climber?.name?.split(/\s+/)[0];
	const fileName = `year-on-rock-${w.year}.png`;

	return (
		<div className="page">
			<div className="page-rock" aria-hidden="true">
				<RockFace rock="basalt" />
			</div>
			<header className="topbar">
				<a className="brand" href="/">
					<Tape tilt={-2}>Year on Rock</Tape>
				</a>
				<nav className="years" aria-label="Year">
					{status.years.slice(0, 6).map((y) => (
						<button key={y} className={y === w.year ? 'is-active' : ''} aria-pressed={y === w.year} onClick={() => onYear(y)}>
							{y}
						</button>
					))}
				</nav>
				<DataMenu status={status} onChanged={onChanged} />
			</header>

			<section className="hero">
				<div className="hero__copy">
					<p className="hand hero__hand">{name ? `${name}, this was your` : 'This was your'}</p>
					<h1 className="chalk-text hero__title">{w.year}</h1>
					<p className="hero__lede">
						{plural(w.totals.days, 'day')} on rock, {plural(w.totals.ascents, 'log')} and {plural(w.totals.metres, 'metre')} of
						climbing.
					</p>
					<div className="hero__actions">
						<button className="btn btn--primary" onClick={() => setOpen(0)}>
							▶ Play the story
						</button>
						<ShareButton frame={summaryRef} fileName={fileName} className="btn btn--ghost" watch={slides} />
					</div>
					{w.facts.length > 0 && (
						<ul className="facts">
							{w.facts.map((f) => (
								<li key={f}>{f}</li>
							))}
						</ul>
					)}
				</div>
				<div className="hero__side">
					<div className="hero__card" ref={summaryRef}>
						<SlideFrame slide={slides[slides.length - 1]} active />
					</div>
					<button className="btn btn--ghost btn--sm hero__save" onClick={() => saveSlideImage(summaryRef.current, fileName)}>
						Save this card
					</button>
				</div>
			</section>

			<section className="highlights" aria-label="Your highlights" ref={tilesRef} tabIndex={-1}>
				<h2 className="chalk-text section-title">Your cards</h2>
				<div className="tiles">
					{slides.slice(0, -1).map((s, i) => (
						<Tile key={`${w.year}-${s.id}`} slide={s} index={i} onOpen={setOpen} />
					))}
				</div>
			</section>

			<footer className="foot">
				Data from your <a href="https://www.thecrag.com">theCrag</a> logbook
				{status.syncedAt && <> · updated {new Date(status.syncedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</>}
				{status.source === 'demo' && <> · demo data</>}
			</footer>

			{/* Keyed so a fresh sync or import brings the nudge back. */}
			<ScrollNudge key={status.syncedAt} target={tilesRef} count={slides.length - 1} />

			{open != null && <Story slides={slides} start={open} onClose={() => setOpen(null)} fileName={fileName} />}
		</div>
	);
}
