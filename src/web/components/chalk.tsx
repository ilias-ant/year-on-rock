/**
 * The "chalk on stone" material library: procedural rock surfaces, a chalk-grain filter and
 * hand-drawn marks (tallies, circles, underlines, handprints, climbing tape).
 *
 * Everything is SVG drawn in a fixed viewBox, so it scales with the slide and looks the same
 * as a tile, full screen, or an exported 1080×1920 frame.
 */
import type { CSSProperties, ReactNode } from 'react';

export type Rock = 'limestone' | 'tufa' | 'sandstone' | 'granite' | 'basalt' | 'gritstone';

interface RockSpec {
	color: string;
	/** Grain size: lower is coarser. */
	freq: number;
	relief: number;
	/** Granite and gritstone have crystals / pebbles. */
	speckle?: string;
}

export const ROCKS: Record<Rock, RockSpec> = {
	limestone: { color: '#6a6c70', freq: 0.011, relief: 2.6 },
	tufa: { color: '#4d5f6b', freq: 0.009, relief: 3.4 },
	sandstone: { color: '#8a4b33', freq: 0.016, relief: 1.8 },
	granite: { color: '#66605f', freq: 0.02, relief: 1.4, speckle: '#d8d2cc' },
	basalt: { color: '#303237', freq: 0.013, relief: 2.2 },
	gritstone: { color: '#5a4f42', freq: 0.03, relief: 1.6, speckle: '#2a241e' }
};

/** Shared filters, rendered once per slide so exports carry their own definitions. */
export function ChalkDefs() {
	return (
		<svg className="chalk-defs" aria-hidden="true" width="0" height="0">
			{/* Chalk grain: wobble the edges, then eat random holes out of the strokes. */}
			<filter id="chalk" x="-5%" y="-10%" width="110%" height="120%">
				<feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="4" result="wobble" />
				<feDisplacementMap in="SourceGraphic" in2="wobble" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="shaky" />
				<feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="9" result="grain" />
				<feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.7 1.85" result="holes" />
				<feComposite in="shaky" in2="holes" operator="in" />
			</filter>
			{/* A softer version for charts and hand-drawn marks. */}
			<filter id="chalk-soft" x="-5%" y="-10%" width="110%" height="120%">
				<feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="2" result="grain" />
				<feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 1.7" result="holes" />
				<feComposite in="SourceGraphic" in2="holes" operator="in" />
			</filter>
			{/* Powdery print: soft blurred edges, patchy coverage, like a chalked palm on rock. */}
			<filter id="chalk-print" x="-10%" y="-10%" width="120%" height="120%">
				<feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="soft" />
				<feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="11" result="patches" />
				<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="12" result="dust" />
				<feComposite in="patches" in2="dust" operator="arithmetic" k2="0.6" k3="0.6" result="mix" />
				<feColorMatrix in="mix" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 3.2 -2.1" result="coverage" />
				<feComposite in="soft" in2="coverage" operator="in" />
			</filter>
		</svg>
	);
}

/** A full-bleed rock face, lit from the top left. */
export function RockFace({ rock }: { rock: Rock }) {
	const r = ROCKS[rock];
	const id = `rock-${rock}`;
	return (
		<svg className="rock" viewBox="0 0 450 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
			<filter id={id} x="0" y="0" width="100%" height="100%">
				<feTurbulence type="fractalNoise" baseFrequency={r.freq} numOctaves="5" seed={rock.length * 7} result="noise" />
				<feDiffuseLighting in="noise" lightingColor="#fff" surfaceScale={r.relief} result="light">
					<feDistantLight azimuth="225" elevation="50" />
				</feDiffuseLighting>
				<feFlood floodColor={r.color} result="base" />
				<feBlend in="light" in2="base" mode="multiply" result="lit" />
				{/* Chalk residue: faint white haze where hands have been. */}
				<feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="3" seed={rock.length * 3} result="haze" />
				<feColorMatrix in="haze" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 -0.58" result="chalkHaze" />
				<feComposite in="chalkHaze" in2="lit" operator="over" result="hazed" />
				{r.speckle ? (
					<>
						<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="5" result="grit" />
						<feColorMatrix in="grit" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 9 -6" result="specks" />
						<feFlood floodColor={r.speckle} result="speckColor" />
						<feComposite in="speckColor" in2="specks" operator="in" result="speckLayer" />
						<feComposite in="speckLayer" in2="hazed" operator="over" />
					</>
				) : null}
			</filter>
			<rect width="450" height="800" filter={`url(#${id})`} />
		</svg>
	);
}

function rng(seed: number) {
	return () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
}

/** A slightly bent line, as if drawn by hand. */
function stroke(rand: () => number, x1: number, y1: number, x2: number, y2: number, wobble = 1.5) {
	const mx = (x1 + x2) / 2 + (rand() - 0.5) * wobble * 2;
	const my = (y1 + y2) / 2 + (rand() - 0.5) * wobble * 2;
	return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}

/** Prison-wall tally marks: four strokes and a slash per five. */
export function Tally({ n, max = 60, className = '' }: { n: number; max?: number; className?: string }) {
	const count = Math.min(n, max);
	const groups = Math.ceil(count / 5);
	const perRow = 6;
	const rows = Math.ceil(groups / perRow);
	const rand = rng(n * 31 + 7);
	const paths: string[] = [];
	for (let g = 0; g < groups; g++) {
		const ox = (g % perRow) * 34 + 4;
		const oy = Math.floor(g / perRow) * 40 + 4;
		const inGroup = Math.min(5, count - g * 5);
		for (let i = 0; i < Math.min(4, inGroup); i++) {
			const x = ox + i * 6 + (rand() - 0.5) * 1.5;
			paths.push(stroke(rand, x, oy + rand() * 2, x + (rand() - 0.5) * 2, oy + 30 + rand() * 2));
		}
		if (inGroup === 5) paths.push(stroke(rand, ox - 3, oy + 24 + rand() * 3, ox + 23, oy + 5 + rand() * 3, 2));
	}
	return (
		<svg className={`tally ${className}`} viewBox={`0 0 ${perRow * 34} ${rows * 40}`} role="img" aria-label={`${n} tally marks`}>
			{paths.map((d, i) => (
				<path key={i} d={d} className="draw" pathLength={1} style={{ '--d': `${0.3 + i * 0.035}s` } as CSSProperties} />
			))}
		</svg>
	);
}

/** A rough double loop drawn around whatever it wraps. */
export function Circled({ children, seed = 1 }: { children: ReactNode; seed?: number }) {
	const rand = rng(seed * 97 + 13);
	const loop = () => {
		// A hand-drawn loop: a wobbly ellipse that overshoots its start, smoothed through midpoints.
		const pts = Array.from({ length: 26 }, (_, i) => {
			const a = (i / 24) * Math.PI * 2.12 - 0.5;
			const r = 1 + (rand() - 0.5) * 0.06;
			return [50 + Math.cos(a) * 48 * r, 50 + Math.sin(a) * 44 * r];
		});
		let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
		for (let i = 1; i < pts.length - 1; i++) {
			const mx = (pts[i][0] + pts[i + 1][0]) / 2;
			const my = (pts[i][1] + pts[i + 1][1]) / 2;
			d += ` Q${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
		}
		return d;
	};
	return (
		<span className="circled">
			{children}
			<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
				<path d={loop()} className="draw" pathLength={1} style={{ '--d': '0.7s' } as CSSProperties} />
			</svg>
		</span>
	);
}

/** A scribbled chalk underline. */
export function Underline({ seed = 1 }: { seed?: number }) {
	const rand = rng(seed * 53 + 3);
	const y = () => 6 + (rand() - 0.5) * 4;
	return (
		<svg className="underline" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
			<path d={`M2,${y()} C30,${y()} 60,${y()} 98,${y()} M8,${y() + 2} C40,${y() + 2} 70,${y()} 94,${y() + 1}`} className="draw" pathLength={1} style={{ '--d': '0.6s' } as CSSProperties} />
		</svg>
	);
}

/** A chalky handprint, the way it's left on a boulder after a dyno. */
export function Handprint({ className = '', flip = false }: { className?: string; flip?: boolean }) {
	return (
		<svg className={`handprint ${className}`} viewBox="0 0 100 120" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
			<g>
				<ellipse cx="52" cy="78" rx="30" ry="32" />
				<rect x="22" y="22" width="13" height="44" rx="6.5" transform="rotate(-12 28 44)" />
				<rect x="37" y="8" width="13" height="52" rx="6.5" transform="rotate(-4 43 34)" />
				<rect x="53" y="6" width="13" height="54" rx="6.5" transform="rotate(3 59 33)" />
				<rect x="68" y="16" width="12" height="46" rx="6" transform="rotate(10 74 39)" />
				<rect x="72" y="58" width="12" height="36" rx="6" transform="rotate(-48 78 76)" />
			</g>
		</svg>
	);
}

/** A sport chalk bag on its waist belt, with a boar's-hair brush in the holder, sketched in chalk. */
export function ChalkBag({ className = '' }: { className?: string }) {
	const bristles = Array.from({ length: 18 }, (_, i) => 65 + i * 3);
	return (
		<svg className={`chalk-bag ${className}`} viewBox="0 0 260 300" aria-hidden="true">
			{/* Chalk dust settled under the bag. */}
			<g className="chalk-bag__dust">
				<ellipse cx="132" cy="276" rx="92" ry="12" />
				<circle cx="44" cy="266" r="6" />
				<circle cx="222" cy="270" r="4" />
				<circle cx="206" cy="284" r="3" />
			</g>
			<g className="chalk-bag__lines">
				{/* Waist belt behind the bag, with a buckle on one side. */}
				<path className="chalk-bag__fill" d="M14 118 C50 108 90 106 130 106 C170 106 212 108 246 118 L246 132 C212 122 170 120 130 120 C90 120 50 122 14 132 Z" />
				<path d="M14 118 C50 108 90 106 130 106 C170 106 212 108 246 118 M14 132 C50 122 90 120 130 120 C170 120 212 122 246 132" />
				<rect x="214" y="108" width="24" height="26" rx="4" transform="rotate(8 226 121)" className="chalk-bag__fill" />
				<path d="M220 115 l12 2 M219 127 l12 2" className="chalk-bag__stitch" />
				{/* Body flares a little towards the base, with a coloured band. */}
				<path className="chalk-bag__fill" d="M74 92 C70 150 66 205 66 250 C66 272 198 272 198 250 C198 205 194 150 190 92 Z" />
				<path className="chalk-bag__band" d="M70 160 C70 176 194 176 194 160 L195 186 C195 203 69 203 69 186 Z" />
				<path d="M74 92 C70 150 66 205 66 250 C66 272 198 272 198 250 C198 205 194 150 190 92" />
				<path d="M132 114 V266" className="chalk-bag__stitch" />
				{/* Fleece collar and the open rim, chalk heaped inside. */}
				<path className="chalk-bag__fill" d="M72 62 V88 C72 108 192 108 192 88 V62 Z" />
				<path d="M72 62 V88 C72 108 192 108 192 88 V62" />
				<path className="chalk-bag__fleece" d="M82 84 q4 -5 8 0 q4 5 8 0 M108 91 q4 -5 8 0 q4 5 8 0 M138 91 q4 -5 8 0 q4 5 8 0 M164 84 q4 -5 8 0 q4 5 8 0 M94 74 q4 -4 8 0 M152 76 q4 -4 8 0" />
				<ellipse cx="132" cy="62" rx="60" ry="15" className="chalk-bag__mouth" />
				<path className="chalk-bag__chalk" d="M84 64 C96 50 114 56 124 52 C138 47 154 56 168 53 C176 52 180 58 178 64 C162 72 102 73 84 64 Z" />
				{/* Drawcord through the collar, cinched by a cord lock. */}
				<path d="M150 102 C154 108 156 114 157 120" />
				<rect x="150" y="118" width="14" height="20" rx="6" className="chalk-bag__fill" />
				<path d="M154 138 C152 146 150 150 148 156 M160 138 C162 146 164 150 166 156" />
				<circle cx="147" cy="159" r="3.5" />
				<circle cx="167" cy="159" r="3.5" />
				{/* Boar's-hair brush, slid into the holder on the side. */}
				<g transform="translate(62 214) rotate(-100)">
					<rect x="0" y="-4" width="70" height="8" rx="4" className="chalk-bag__fill" />
					<circle cx="8" cy="0" r="2" />
					<rect x="60" y="-12" width="60" height="18" rx="5" className="chalk-bag__fill" />
					<path className="chalk-bag__bristles" d={bristles.map((x) => `M${x} 8 v${13 + (x % 2)}`).join(' ')} />
				</g>
				<rect x="50" y="158" width="20" height="26" rx="4" className="chalk-bag__fill" />
				<path d="M53 165 h14 M53 177 h14" className="chalk-bag__stitch" />
			</g>
		</svg>
	);
}

/** A few climbing holds outlined in chalk, like a route-setter's sketch. */
export function Holds({ className = '' }: { className?: string }) {
	return (
		<svg className={`holds ${className}`} viewBox="0 0 120 120" aria-hidden="true">
			<path d="M20 30c8-10 24-8 26 3s-10 15-20 13-12-8-6-16z" />
			<path d="M70 18c10-4 22 2 20 12s-16 10-22 4-6-13 2-16z" />
			<path d="M38 70c6-12 26-14 30-2s-6 20-18 18-16-6-12-16z" />
			<path d="M88 76c9-2 16 6 12 13s-14 7-17 1 0-12 5-14z" />
			<circle cx="31" cy="36" r="2.5" />
			<circle cx="80" cy="26" r="2.5" />
			<circle cx="52" cy="77" r="2.5" />
		</svg>
	);
}

/** A strip of climbing tape with marker writing. Colour follows gym convention when given. */
export function Tape({
	children,
	color = '#f1ede4',
	tilt = -2,
	className = '',
	style
}: {
	children: ReactNode;
	color?: string;
	tilt?: number;
	className?: string;
	style?: CSSProperties;
}) {
	return (
		<span className={`tape ${className}`} style={{ ...style, '--tape': color, '--tilt': `${tilt}deg` } as CSSProperties}>
			{children}
		</span>
	);
}
