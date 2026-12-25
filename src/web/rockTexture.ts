/**
 * The procedural rock surfaces, as standalone SVG. scripts/rock-textures.mjs draws each one once
 * into a WebP in src/web/assets/rocks/, so browsers load a picture instead of running the filters.
 * Plain TypeScript (no JSX), so that script can import it.
 */
export type Rock = 'limestone' | 'tufa' | 'sandstone' | 'granite' | 'basalt' | 'basalt-soft' | 'gritstone';

interface RockSpec {
	color: string;
	/** Grain size: lower is coarser. */
	freq: number;
	relief: number;
	/** Granite and gritstone have crystals / pebbles. */
	speckle?: string;
	/** Strength of the chalk haze, 1 (default) for full. */
	haze?: number;
	/** Reuse another rock's noise seeds, so a variant keeps the same grain and smudges. */
	seedFrom?: Rock;
}

export const ROCKS: Record<Rock, RockSpec> = {
	limestone: { color: '#6a6c70', freq: 0.011, relief: 2.6 },
	tufa: { color: '#4d5f6b', freq: 0.009, relief: 3.4 },
	sandstone: { color: '#8a4b33', freq: 0.016, relief: 1.8 },
	granite: { color: '#66605f', freq: 0.02, relief: 1.4, speckle: '#d8d2cc' },
	basalt: { color: '#303237', freq: 0.013, relief: 2.2 },
	// The summary card: the same basalt with half the chalk haze, so the stats read cleanly.
	'basalt-soft': { color: '#303237', freq: 0.013, relief: 2.2, haze: 0.5, seedFrom: 'basalt' },
	gritstone: { color: '#5a4f42', freq: 0.03, relief: 1.6, speckle: '#2a241e' }
};

/** The rock face as standalone SVG: noise lit from the top left, a chalk haze, and crystals for some rocks. */
export function rockSvg(rock: Rock): string {
	const r = ROCKS[rock];
	const seed = (r.seedFrom ?? rock).length;
	const haze = r.haze ?? 1;
	const hazeAlpha = `${+(0.9 * haze).toFixed(3)} ${+(-0.58 * haze).toFixed(3)}`;
	const speckle = r.speckle
		? `<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="5" result="grit"/>
			<feColorMatrix in="grit" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 9 -6" result="specks"/>
			<feFlood flood-color="${r.speckle}" result="speckColor"/>
			<feComposite in="speckColor" in2="specks" operator="in" result="speckLayer"/>
			<feComposite in="speckLayer" in2="hazed" operator="over"/>`
		: '';
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 800" width="450" height="800">
		<filter id="f" x="0" y="0" width="100%" height="100%">
			<feTurbulence type="fractalNoise" baseFrequency="${r.freq}" numOctaves="5" seed="${seed * 7}" result="noise"/>
			<feDiffuseLighting in="noise" lighting-color="#fff" surfaceScale="${r.relief}" result="light"><feDistantLight azimuth="225" elevation="50"/></feDiffuseLighting>
			<feFlood flood-color="${r.color}" result="base"/>
			<feBlend in="light" in2="base" mode="multiply" result="lit"/>
			<feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="3" seed="${seed * 3}" result="haze"/>
			<feColorMatrix in="haze" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 ${hazeAlpha}" result="chalkHaze"/>
			<feComposite in="chalkHaze" in2="lit" operator="over" result="hazed"/>
			${speckle}
		</filter>
		<rect width="450" height="800" filter="url(#f)"/>
	</svg>`;
}
