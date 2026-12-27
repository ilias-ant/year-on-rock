import { useMemo, useRef, useState, type RefObject } from 'react';
import type { Status } from '../../shared/types.ts';
import type { YearReview } from '../../shared/yearReview.ts';
import { fmt, logbookSite, plural, useInView } from '../lib.ts';
import { buildSlides, type SlideDef } from '../slides.tsx';
import { RockFace, Tape } from './chalk.tsx';
import { DataMenu } from './DataMenu.tsx';
import { ShareButton } from './ShareButton.tsx';
import { ScrollNudge } from './ScrollNudge.tsx';
import { SourceLink } from './SourceLink.tsx';
import { useSaveImage } from './SaveImage.tsx';
import { SlideFrame } from './SlideFrame.tsx';
import { Story } from './Story.tsx';

/** A small download arrow in a card's corner. It saves the card inside `target` as a 1080×1920 PNG (to Photos, on phones). */
function SaveButton({ target, fileName, label }: { target: RefObject<HTMLElement | null>; fileName: string; label: string }) {
	const [saving, setSaving] = useState(false);
	const { save: saveImage, sheet } = useSaveImage();
	const save = async () => {
		setSaving(true);
		await saveImage(target.current, fileName);
		setSaving(false);
	};
	return (
		<>
			<button className="save-btn" onClick={save} disabled={saving} aria-label={`Save ${label} as an image`} title="Save image">
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<path d="M8 2v8m-3.5-3.5L8 10l3.5-3.5M3 13.5h10" />
				</svg>
			</button>
			{sheet}
		</>
	);
}

function Tile({ slide, index, onOpen, fileName }: { slide: SlideDef; index: number; onOpen: (i: number) => void; fileName: string }) {
	const [ref, seen] = useInView<HTMLDivElement>();
	return (
		<div ref={ref} className="tile">
			<button className="tile__open" onClick={() => onOpen(index)} aria-label={`Open ${slide.label} in story mode`}>
				<SlideFrame slide={slide} active={seen} />
				<span className="tile__label">
					<Tape tilt={index % 2 ? 1.5 : -1.5}>
						{String(index + 1).padStart(2, '0')} · {slide.label}
					</Tape>
				</span>
			</button>
			{/* A sibling of the open button, not inside it: buttons can't nest. */}
			<SaveButton target={ref} fileName={fileName} label={slide.label} />
		</div>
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
	const site = logbookSite(status.source);
	const slides = useMemo(() => buildSlides(w, site.name), [w, site.name]);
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
				{/* Every year in the logbook; a long one scrolls sideways. */}
				<nav className="years" aria-label="Year">
					{status.years.map((y) => (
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
						{plural(w.totals.days, 'day')} on rock
						{w.totals.metres > 0 ? (
							<>
								, {plural(w.totals.ascents, 'log')} and {plural(w.totals.metres, 'metre')} of climbing.
							</>
						) : (
							<> and {plural(w.totals.ascents, 'log')}.</>
						)}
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
						<SaveButton target={summaryRef} fileName={fileName} label={slides[slides.length - 1].label} />
					</div>
				</div>
			</section>

			<section className="highlights" aria-label="Your highlights" ref={tilesRef} tabIndex={-1}>
				<h2 className="chalk-text section-title">Your cards</h2>
				<div className="tiles">
					{slides.slice(0, -1).map((s, i) => (
						<Tile key={`${w.year}-${s.id}`} slide={s} index={i} onOpen={setOpen} fileName={`year-on-rock-${w.year}-${s.id}.png`} />
					))}
				</div>
			</section>

			<footer className="foot">
				Data from your <a href={site.url}>{site.name}</a> logbook
				{status.syncedAt && <> · updated {new Date(status.syncedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</>}
				{status.source === 'demo' && <> · demo data</>}
				<SourceLink className="foot__source" />
			</footer>

			{/* Keyed so a fresh sync or import brings the nudge back. */}
			<ScrollNudge key={status.syncedAt} target={tilesRef} count={slides.length - 1} />

			{open != null && <Story slides={slides} start={open} onClose={() => setOpen(null)} fileName={fileName} />}
		</div>
	);
}
