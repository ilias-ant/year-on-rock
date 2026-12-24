/**
 * The link-preview image (public/og.png, 1200x630): the landing headline without the photo, whose
 * licence is non-commercial. Needs the built app running: npm run build && npm start, then
 * node scripts/og-image.mjs
 */
import { chromium } from 'playwright';
const [out = 'public/og.png', url = 'http://localhost:5180/'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await p.goto(url, { waitUntil: 'networkidle' });
await p.addStyleTag({
	content: `
	.setup__art, .setup__options, .setup__lede { display: none !important; }
	.setup { min-height: 630px; display: grid; place-items: center; }
	.setup__inner { padding: 0 !important; margin: 0 auto; }
	.setup__hero { display: block !important; text-align: center; }
	.setup__intro { display: flex; flex-direction: column; align-items: center; }
	.setup__title { font-size: 8.4rem !important; line-height: 0.92 !important; }
	.setup__slogan { font-size: 2.7rem !important; margin: 1.2rem 0 1.4rem !important; }
	.setup__facts { justify-content: center; font-size: 1.35rem; }
`
});
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(300);
await p.screenshot({ path: out, type: 'png' });
await b.close();
