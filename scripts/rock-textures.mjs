// Draw each procedural rock once and save it as a WebP, so browsers load a small picture instead
// of running heavy SVG noise filters on every visit. Re-run after changing src/web/rockTexture.ts:
//   node scripts/rock-textures.mjs
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { ROCKS, rockSvg } from '../src/web/rockTexture.ts';

const sharp = createRequire(import.meta.url)('sharp');
const out = new URL('../src/web/assets/rocks/', import.meta.url);
await mkdir(out, { recursive: true });

// Granite's crystals are fine detail that WebP can't squeeze; at 45 it looks the same and is a third smaller.
const QUALITY = { granite: 45 };

// 900×1600 keeps the grain sharp on phones and in the 1080×1920 export.
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 1600 } });
for (const rock of Object.keys(ROCKS)) {
	const svg = `data:image/svg+xml,${encodeURIComponent(rockSvg(rock))}`;
	await page.setContent(`<body style="margin:0"><img src="${svg}" style="display:block;width:900px;height:1600px">`);
	await page.locator('img').evaluate((img) => img.decode());
	const png = await page.screenshot({ type: 'png' });
	const file = new URL(`${rock}.webp`, out);
	const info = await sharp(png)
		.webp({ quality: QUALITY[rock] ?? 72, effort: 6 })
		.toFile(file.pathname);
	console.log(`${rock}.webp`, `${Math.round(info.size / 1024)} KB`);
}
await browser.close();
