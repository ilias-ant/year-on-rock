/**
 * Post-build: write the landing page into dist/index.html so it paints without waiting for JS.
 *  - renders the app's first (landing) screen from the SSR build in .prerender/
 *  - inlines the stylesheet, removing a render-blocking request
 *  - layers small ASCII-only cuts over the text fonts (the full files load only for accented text),
 *    cuts the slogan's handwriting to just its letters, and preloads what the first screen uses
 *  - loads the app bundle from a head script once the page has loaded: the landing page needs no JS
 *    to show, so fonts and images get the connection first. The script is allowed by hash in the CSP,
 *    so script-src stays free of 'unsafe-inline'.
 */
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import subsetFont from 'subset-font';

const DIST = 'dist';
const SSR = '.prerender';
/**
 * Text fonts that get an ASCII cut, ~35% smaller than fontsource's latin files. `preload` marks the
 * first screen's: headline and body text first; bold labels and button lettering at low priority, so
 * they don't compete with the headline. Until any of them land, metric-matched fallbacks in styles.css
 * keep the layout still.
 */
const CUTS = [
	{ family: 'Anton', weight: 400, file: /\/anton-latin-400-normal-[\w-]+\.woff2$/, preload: 'high' },
	{ family: 'Barlow Condensed', weight: 500, file: /\/barlow-condensed-latin-500-normal-[\w-]+\.woff2$/, preload: 'high' },
	{ family: 'Barlow Condensed', weight: 600, file: /\/barlow-condensed-latin-600-normal-[\w-]+\.woff2$/ },
	{ family: 'Barlow Condensed', weight: 700, file: /\/barlow-condensed-latin-700-normal-[\w-]+\.woff2$/, preload: 'low' },
	{ family: 'Permanent Marker', weight: 400, file: /\/permanent-marker-latin-400-normal-[\w-]+\.woff2$/, preload: 'low' }
];
// Printable ASCII plus the typographic punctuation the copy uses.
const ASCII = [[0x20, 0x7e], [0xb7], [0xd7], [0x2013, 0x2014], [0x2018, 0x2019], [0x201c, 0x201d], [0x2026]];
const ASCII_TEXT = ASCII.map(([a, b = a]) => String.fromCodePoint(...Array.from({ length: b - a + 1 }, (_, i) => a + i))).join('');
const ASCII_RANGE = ASCII.map(([a, b]) => `U+${a.toString(16)}${b ? `-${b.toString(16)}` : ''}`).join(',');
const CAVEAT = /\/caveat-latin-wght-normal-[\w-]+\.woff2$/;
const SLOGAN_WEIGHT = 600; // .hand in styles.css
/**
 * The page's only inline script. A returning visitor's browser holds a logbook, so the landing page is
 * hidden and the bundle loads as soon as the document is parsed. Everyone else sees the prerendered
 * page first; the bundle follows once its fonts and images are in.
 */
const headScript = (src) =>
	'(function(){var h=false;try{h=localStorage.getItem("year-on-rock:has-logbook")==="1"}catch(e){}' +
	'var d=document;if(h)d.documentElement.classList.add("has-logbook");' +
	`function go(){var s=d.createElement("script");s.type="module";s.src=${JSON.stringify(src)};d.head.appendChild(s)}` +
	'if(h)d.addEventListener("DOMContentLoaded",go);else addEventListener("load",go)})()';

const { render } = await import(pathToFileURL(`${SSR}/prerender.js`).href);
let html = readFileSync(`${DIST}/index.html`, 'utf8');

const css = html.match(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/);
if (!css) throw new Error('No stylesheet link in dist/index.html');
const styles = readFileSync(DIST + css[1], 'utf8');
const fonts = [...styles.matchAll(/url\((\/assets\/[^)]+\.woff2)\)/g)].map((m) => m[1]);
rmSync(DIST + css[1]);

const fontLink = (href, priority) =>
	`<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin${priority === 'low' ? ' fetchpriority="low"' : ''}>`;
/** Write a font into dist/assets under a content hash, like Vite's own assets. */
const emit = (name, data) => {
	const href = `/assets/${name}-${createHash('sha256').update(data).digest('base64url').slice(0, 8)}.woff2`;
	writeFileSync(DIST + href, data);
	return href;
};

// Faces declared later win for the characters they cover, so these go after fontsource's rules.
const preloads = [];
const lowPreloads = [];
let cutFaces = '';
for (const { family, weight, file, preload } of CUTS) {
	const src = fonts.find((f) => file.test(f));
	if (!src) throw new Error(`No font matches ${file}`);
	const href = emit(
		src.slice(8).replace(/-[\w-]{8}\.woff2$/, '-ascii'),
		await subsetFont(readFileSync(DIST + src), ASCII_TEXT, { targetFormat: 'woff2' })
	);
	cutFaces += `@font-face{font-family:"${family}";font-style:normal;font-display:swap;font-weight:${weight};src:url(${href})format("woff2");unicode-range:${ASCII_RANGE}}`;
	if (preload === 'high') preloads.push(fontLink(href));
	if (preload === 'low') lowPreloads.push(fontLink(href, 'low'));
}

// React emits image preloads ahead of the markup; they belong in the head.
let app = render();
if (!app.includes('setup__title')) throw new Error('Prerender did not produce the landing page');
const hoisted = app.match(/^(?:<link [^>]*\/>)*/)[0];
app = app.slice(hoisted.length);

// The slogan is fixed copy: a font with only its letters is ~13 KB instead of Caveat's 75 KB, and the
// full font then loads only where other handwriting appears. Made from the rendered text, so it can't drift.
const slogan = app.match(/<p class="[^"]*setup__slogan[^"]*">([^<]+)<\/p>/)?.[1];
if (!slogan) throw new Error('No slogan in the prerendered page');
const sloganText = slogan
	.replace(/&#x27;|&#39;/g, "'")
	.replace(/&quot;/g, '"')
	.replace(/&lt;/g, '<')
	.replace(/&gt;/g, '>')
	.replace(/&amp;/g, '&');
const caveat = fonts.find((f) => CAVEAT.test(f));
if (!caveat) throw new Error(`No font matches ${CAVEAT}`);
const cut = await subsetFont(readFileSync(DIST + caveat), sloganText, { targetFormat: 'woff2', variationAxes: { wght: SLOGAN_WEIGHT } });
const cutHref = emit('caveat-slogan', cut);
preloads.push(fontLink(cutHref));
// styles.css declares the slogan face with the whole of Caveat (for dev); point it at the cut instead.
const sloganFace = /@font-face\{font-family:"?Caveat Slogan"?;[^}]*\}/;
if (!sloganFace.test(styles)) throw new Error('No "Caveat Slogan" @font-face in the stylesheet');
const css2 = styles.replace(sloganFace, (rule) => rule.replace(/url\([^)]*\)/, `url(${cutHref})`));

const entry = html.match(/\s*<script type="module" crossorigin src="(\/assets\/[^"]+\.js)"><\/script>/);
if (!entry) throw new Error('No entry script in dist/index.html');
const HEAD_SCRIPT = headScript(entry[1]);

html = html
	.replace(entry[0], '')
	.replace(css[0], `<style>${(css2 + cutFaces).replaceAll('</style', '<\\/style')}</style>`)
	.replace(
		'</title>',
		`</title>\n\t\t<script>${HEAD_SCRIPT}</script>\n\t\t${preloads.join('\n\t\t')}\n\t\t${hoisted.replaceAll('/>', '>').replaceAll('><', '>\n\t\t<')}\n\t\t${lowPreloads.join('\n\t\t')}`
	)
	.replace('<div id="root"></div>', `<div id="root">${app}</div>`);
writeFileSync(`${DIST}/index.html`, html);

const hash = `'sha256-${createHash('sha256').update(HEAD_SCRIPT).digest('base64')}'`;
const headers = readFileSync(`${DIST}/_headers`, 'utf8');
if (!headers.includes("script-src 'self';")) throw new Error('CSP script-src not found in _headers');
writeFileSync(`${DIST}/_headers`, headers.replace("script-src 'self';", `script-src 'self' ${hash};`));

rmSync(SSR, { recursive: true, force: true });
console.log(
	`prerendered index.html: ${(html.length / 1024).toFixed(1)} KB, fonts preloaded: ${preloads.length + lowPreloads.length}, slogan font: ${(cut.length / 1024).toFixed(1)} KB`
);
