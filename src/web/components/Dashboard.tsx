import { useMemo, useRef, useState } from 'react';
import type { Status } from '../../shared/types.ts';
import type { Wrapped } from '../../shared/wrapped.ts';
import { fmt, useInView } from '../lib.ts';
import { buildSlides, type SlideDef } from '../slides.tsx';
import { DataMenu } from './DataMenu.tsx';
import { SlideFrame, saveSlideImage } from './SlideFrame.tsx';
import { Story } from './Story.tsx';

function Tile({ slide, index, onOpen }: { slide: SlideDef; index: number; onOpen: (i: number) => void }) {
	const [ref, seen] = useInView<HTMLButtonElement>();
	return (
		<button ref={ref} className="tile" onClick={() => onOpen(index)} aria-label={`Open ${slide.label} in story mode`}>
			<SlideFrame slide={slide} active={seen} />
			<span className="tile__label">
				<span>{String(index + 1).padStart(2, '0')}</span> {slide.label}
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
	w: Wrapped;
	status: Status;
	onYear: (y: number) => void;
	onChanged: () => void;
}) {
	const slides = useMemo(() => buildSlides(w), [w]);
	const [open, setOpen] = useState<number | null>(null);
	const summaryRef = useRef<HTMLDivElement>(null);
	const name = w.climber?.name?.split(/\s+/)[0];
	const fileName = `climbing-wrapped-${w.year}.png`;

	return (
		<div className="page">
			<header className="topbar">
				<a className="brand" href="/">
					<img src="/favicon.svg" alt="" width={28} height={28} />
					<span>Climbing <b>Wrapped</b></span>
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
					<p className="kicker">{name ? `${name}'s` : 'Your'} year on rock</p>
					<h1 className="hero__title">
						{w.year}, <span className="accent">wrapped.</span>
					</h1>
					<p className="hero__lede">
						{fmt(w.totals.days)} days, {fmt(w.totals.ascents)} logs and {fmt(w.totals.metres)} vertical metres. You are{' '}
						<b>{w.personality.title}</b>.
					</p>
					<div className="hero__actions">
						<button className="btn btn--primary" onClick={() => setOpen(0)}>
							▶ Play your story
						</button>
						<button className="btn btn--ghost" onClick={() => saveSlideImage(summaryRef.current, fileName)}>
							Save summary card
						</button>
					</div>
					{w.facts.length > 0 && (
						<ul className="facts">
							{w.facts.map((f) => (
								<li key={f}>{f}</li>
							))}
						</ul>
					)}
				</div>
				<div className="hero__card" ref={summaryRef}>
					<SlideFrame slide={slides[slides.length - 1]} active />
				</div>
			</section>

			<section aria-label="Your highlights">
				<h2 className="section-title">Every highlight</h2>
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

			{open != null && <Story slides={slides} start={open} onClose={() => setOpen(null)} fileName={fileName} />}
		</div>
	);
}
