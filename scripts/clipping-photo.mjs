/**
 * Build the landing photo, src/web/assets/clipping.webp, from the original: “Reach” by S. F. Pitman,
 * CC BY-NC-SA 2.0 (https://www.flickr.com/photos/sfpitman/2410899837/), downloaded at full size.
 * Crops the bolt, quickdraw, hand, and forearm, grades it dark and cool like the page's stone with
 * the rope left orange, and softens the edges. Then run scripts/clipping-sizes.mjs.
 *
 *   node scripts/clipping-photo.mjs ~/Downloads/2410899837_8361d504e3_o.jpg
 */
import { createRequire } from 'node:module';

const sharp = createRequire(import.meta.url)('sharp'); // via wrangler's miniflare
const [src] = process.argv.slice(2);
if (!src) throw new Error('Usage: node scripts/clipping-photo.mjs <original.jpg>');

// In the 2000×3008 original.
const BOX = { left: 315, top: 555, width: 1470, height: 2100 };
const W = 700;
const H = Math.round((BOX.height * W) / BOX.width);
const rgb = await sharp(src).extract(BOX).resize(W, H).removeAlpha().raw().toBuffer();

let seed = 1234567;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const ss = (x) => {
	const t = Math.min(1, Math.max(0, x));
	return t * t * (3 - 2 * t);
};
// A wobbly curve in [-1, 1]: a few sines with random frequency and phase.
const wobble = (n, lo, hi) => {
	const w = Array.from({ length: n }, () => [lo + rand() * (hi - lo), rand() * 6.283, 0.5 + rand()]);
	const sum = w.reduce((a, x) => a + x[2], 0);
	return (t) => w.reduce((a, [f, p, k]) => a + k * Math.sin(t * f * 6.283 + p), 0) / sum;
};
// Lightly smoothed noise, so the edge reads as a rough print rather than pixel noise.
const noise = Float32Array.from({ length: W * H }, () => rand() - 0.5);
const grain = new Float32Array(W * H);
for (let y = 1; y < H - 1; y++)
	for (let x = 1; x < W - 1; x++) {
		const i = y * W + x;
		grain[i] = (noise[i] * 2 + noise[i - 1] + noise[i + 1] + noise[i - W] + noise[i + W]) / 6;
	}

// Slightly rough edges with a short fade on every side.
const sides = [wobble(4, 3, 9), wobble(4, 3, 9), wobble(4, 3, 9), wobble(4, 3, 9)];
const alpha = (x, y) => {
	const u = x / W;
	const v = y / H;
	const g = grain[y * W + x];
	const side = (d, k) => ss((d - 0.02 - 0.006 * sides[k](k % 2 ? v : u) + g * 0.02) / 0.03);
	return side(u, 0) * side(1 - u, 1) * side(v, 2) * side(1 - v, 3);
};

const clamp = (x) => Math.max(0, Math.min(255, Math.round(x)));
const buf = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++)
	for (let x = 0; x < W; x++) {
		const i = y * W + x;
		const [r, g, b] = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
		// The rope, the only strongly saturated orange, keeps its colour; everything else is muted and darkened.
		const max = Math.max(r, g, b);
		const sat = max ? (max - Math.min(r, g, b)) / max : 0;
		const orange = r > g && g > b ? ss((sat - 0.7) / 0.15) * ss((r - b - 100) / 50) : 0;
		const lum = 0.3 * r + 0.59 * g + 0.11 * b;
		const keep = 0.35 + 0.65 * orange;
		const dark = 0.7 + 0.25 * orange;
		const c = (q) => clamp((lum + (q - lum) * keep) * dark);
		buf.set([c(r), c(g), c(b), Math.round(255 * alpha(x, y))], i * 4);
	}
const info = await sharp(buf, { raw: { width: W, height: H, channels: 4 } })
	.webp({ quality: 82, alphaQuality: 90 })
	.toFile('src/web/assets/clipping.webp');
console.log(`src/web/assets/clipping.webp ${W}x${H} ${(info.size / 1024).toFixed(1)} KB`);
