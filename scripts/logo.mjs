// The README logo: the app's own tape label, rendered large on a transparent background.
// Usage: node scripts/logo.mjs [baseUrl] [outFile]   (with the app running, e.g. npm start)
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:5180';
const out = process.argv[3] ?? 'docs/logo.png';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 400 }, deviceScaleFactor: 2 });
await page.goto(base, { waitUntil: 'networkidle' });
// Keep the app's fonts and styles; swap the page for one big tape with a soft shadow.
await page.evaluate(async () => {
	document.documentElement.className = '';
	document.body.innerHTML = '<div id="logo"><span class="tape" style="--tilt: -2deg; font-size: 56px">Year on Rock</span></div>';
	const style = document.createElement('style');
	style.textContent = `
		html, body { background: transparent !important; margin: 0; }
		#logo { display: inline-block; padding: 14px 12px; filter: drop-shadow(0 3px 5px rgb(0 0 0 / 0.28)); }`;
	document.head.append(style);
	await document.fonts.ready;
});
await page.locator('#logo').screenshot({ path: out, omitBackground: true });
await browser.close();
console.log(`saved ${out}`);
