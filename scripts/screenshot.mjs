// Screenshots of the running app: the dashboard plus every story slide.
// Usage: node scripts/screenshot.mjs [baseUrl] [outDir]
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:5180';
const out = process.argv[3] ?? 'screenshots';
await mkdir(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
// Reduced motion renders every slide's final frame, so shots don't catch mid-animation.
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.goto(base);
// A fresh browser has no logbook: load the invented demo climber.
await page.waitForSelector('.tiles, .setup');
if (await page.locator('.setup').count()) await page.getByRole('button', { name: 'Demo', exact: true }).click();
await page.waitForSelector('.tiles');
// Scroll every tile into view so their count-ups fire before the full-page shot.
for (const tile of await page.locator('.tile').all()) await tile.scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
// A sticky bar would be stamped mid-page in a full-page capture.
await page.addStyleTag({ content: '.topbar { position: static !important; }' });
await page.screenshot({ path: `${out}/dashboard.png`, fullPage: true });

// Same browser context, so the story page sees the logbook saved above.
const story = await page.context().browser().newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2, storageState: await page.context().storageState({ indexedDB: true }) }).then((c) => c.newPage());
await story.emulateMedia({ reducedMotion: 'reduce' });
await story.goto(base);
await story.getByRole('button', { name: /Play the story/ }).click();
const count = await story.locator('.story__bar').count();
await story.keyboard.press('Space'); // pause autoplay
// Shots are of the slide alone, without the player's progress bars and buttons.
await story.addStyleTag({ content: '.story__bars, .story__top { display: none !important; }' });
for (let i = 0; i < count; i++) {
	await story.waitForTimeout(250);
	const id = await story.locator('.story .slide').getAttribute('data-slide');
	await story.locator('.story .slide').screenshot({ path: `${out}/slide-${String(i + 1).padStart(2, '0')}-${id}.png` });
	await story.keyboard.press('ArrowRight');
}
await browser.close();
console.log(`saved ${count} slides + dashboard to ${out}/`);
