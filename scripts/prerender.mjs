/**
 * Post-build: write the landing page into dist/index.html so it paints without waiting for JS.
 *  - renders the app's first (landing) screen from the SSR build in .prerender/
 *  - inlines the stylesheet, removing a render-blocking request
 *  - preloads the fonts the first screen uses, with the slogan's handwriting cut to just its letters
 *  - allows the head script by hash in the CSP, so script-src stays free of 'unsafe-inline'
 */
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import subsetFont from 'subset-font';

const DIST = 'dist';
const SSR = '.prerender';
// The first screen's fonts: headline and body text (latin subsets). The slogan's font is made below.
const PRELOAD = [/\/anton-latin-400-normal-[\w-]+\.woff2$/, /\/barlow-condensed-latin-500-normal-[\w-]+\.woff2$/];
const CAVEAT = /\/caveat-latin-wght-normal-[\w-]+\.woff2$/;
const SLOGAN_WEIGHT = 600; // .hand in styles.css
// Skips the landing page for a returning visitor until the app has read their logbook.
const HEAD_SCRIPT =
	"try{localStorage.getItem('year-on-rock:has-logbook')==='1'&&document.documentElement.classList.add('has-logbook')}catch(e){}";

const { render } = await import(pathToFileURL(`${SSR}/prerender.js`).href);
let html = readFileSync(`${DIST}/index.html`, 'utf8');

const css = html.match(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/);
if (!css) throw new Error('No stylesheet link in dist/index.html');
const styles = readFileSync(DIST + css[1], 'utf8');
const fonts = [...styles.matchAll(/url\((\/assets\/[^)]+\.woff2)\)/g)].map((m) => m[1]);
const preloads = PRELOAD.map((re) => {
	const href = fonts.find((f) => re.test(f));
	if (!href) throw new Error(`No font matches ${re}`);
	return `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`;
});
rmSync(DIST + css[1]);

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
const cutHref = `/assets/caveat-slogan-${createHash('sha256').update(cut).digest('base64url').slice(0, 8)}.woff2`;
writeFileSync(DIST + cutHref, cut);
preloads.push(`<link rel="preload" href="${cutHref}" as="font" type="font/woff2" crossorigin>`);
const sloganFace = `@font-face{font-family:"Caveat Slogan";font-style:normal;font-display:swap;font-weight:${SLOGAN_WEIGHT};src:url(${cutHref})format("woff2")}`;

html = html
	.replace(css[0], `<style>${sloganFace}${styles.replaceAll('</style', '<\\/style')}</style>`)
	.replace(
		'</title>',
		`</title>\n\t\t<script>${HEAD_SCRIPT}</script>\n\t\t${preloads.join('\n\t\t')}\n\t\t${hoisted.replaceAll('/>', '>').replaceAll('><', '>\n\t\t<')}`
	)
	.replace('<div id="root"></div>', `<div id="root">${app}</div>`);
writeFileSync(`${DIST}/index.html`, html);

const hash = `'sha256-${createHash('sha256').update(HEAD_SCRIPT).digest('base64')}'`;
const headers = readFileSync(`${DIST}/_headers`, 'utf8');
if (!headers.includes("script-src 'self';")) throw new Error('CSP script-src not found in _headers');
writeFileSync(`${DIST}/_headers`, headers.replace("script-src 'self';", `script-src 'self' ${hash};`));

rmSync(SSR, { recursive: true, force: true });
console.log(
	`prerendered index.html: ${(html.length / 1024).toFixed(1)} KB, fonts preloaded: ${preloads.length}, slogan font: ${(cut.length / 1024).toFixed(1)} KB`
);
