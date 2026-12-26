/**
 * Smaller copies of the landing photo for its srcset, so phones don't download the 700px original.
 * Run after rebuilding src/web/assets/clipping.webp (scripts/clipping-photo.mjs): node scripts/clipping-sizes.mjs
 */
import { createRequire } from 'node:module';

const sharp = createRequire(import.meta.url)('sharp'); // via wrangler's miniflare
const SRC = 'src/web/assets/clipping.webp';
const WIDTHS = [180, 280, 400, 540];

for (const w of WIDTHS) {
	const out = `src/web/assets/clipping-${w}.webp`;
	const info = await sharp(SRC).resize(w).webp({ quality: 78, alphaQuality: 80, effort: 6, smartSubsample: true }).toFile(out);
	console.log(out, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(1)} KB`);
}
