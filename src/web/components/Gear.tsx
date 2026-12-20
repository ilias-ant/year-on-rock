/**
 * A figure-eight on a bight and a boar's-hair brush, both photos of real gear, laid on the rock.
 * The rope lies on its side: a knot hanging with its loop below reads as a noose.
 */
import brushPhoto from '../assets/brush.webp';
import ropePhoto from '../assets/rope.webp';

// Photo sizes, in px.
const ROPE = { w: 185, h: 720 };
const BRUSH = { w: 480, h: 153 };

export function RopeAndBrush({ className = '' }: { className?: string }) {
	return (
		<svg className={className} viewBox="-370 -260 740 590" aria-hidden="true">
			<defs>
				<filter id="gear-shadow" x="-20%" y="-20%" width="140%" height="140%">
					<feDropShadow dx="4" dy="8" stdDeviation="5" floodColor="#000" floodOpacity="0.55" />
				</filter>
				{/* The photo cuts one strand off at its bottom edge; fade that end out. */}
				<linearGradient id="gear-fade" x1="0" y1="200" x2="0" y2="360" gradientUnits="userSpaceOnUse">
					<stop offset="0" stopColor="#fff" />
					<stop offset="1" stopColor="#fff" stopOpacity="0" />
				</linearGradient>
				<mask id="gear-fade-mask" maskUnits="userSpaceOnUse" x={-ROPE.w / 2} y={-ROPE.h / 2} width={ROPE.w} height={ROPE.h}>
					<rect x={-ROPE.w / 2} y={-ROPE.h / 2} width={ROPE.w} height={ROPE.h - 160} fill="#fff" />
					<rect x={-ROPE.w / 2} y={200} width={100} height={160} fill="url(#gear-fade)" />
					<rect x={-ROPE.w / 2 + 100} y={200} width={ROPE.w - 100} height={160} fill="#fff" />
				</mask>
			</defs>
			<image href={brushPhoto} x="-330" y="170" width={BRUSH.w} height={BRUSH.h} filter="url(#gear-shadow)" />
			<g filter="url(#gear-shadow)">
				<g transform="rotate(62)">
					<image href={ropePhoto} x={-ROPE.w / 2} y={-ROPE.h / 2} width={ROPE.w} height={ROPE.h} mask="url(#gear-fade-mask)" />
				</g>
			</g>
		</svg>
	);
}
