/**
 * Generates the rope for the figure-eight follow-through drawn on the setup page.
 *
 * The single figure-eight is laid out as a 2-D path whose four self-crossings alternate
 * over/under (Gauss code 1 2 3 4 2 1 4 3, the figure-eight knot). The follow-through is that
 * path doubled: one strand offset to each side, joined by the tie-in loop at the bottom.
 * Every crossing of the doubled rope takes its over/under from the base path, then the over
 * strand is redrawn on top of the under one.
 *
 *   node scripts/figure-eight.mjs > src/web/components/figureEight.ts
 */
const W = 15; // rope diameter
const STEP = 1.5;

// Single figure-eight, standing part at the top (y down).
const BASE = [
  [0, -300],
  [0, -200],
  [2, -150],
  [1, -110],
  [-1, -60],
  [0, -20],
  [10, 25],
  [45, 48],
  [80, 30],
  [92, -15],
  [78, -52],
  [44, -70],
  [0, -76],
  [-40, -84],
  [-62, -110],
  [-50, -140],
  [-8, -150],
  [36, -145],
  [62, -120],
  [60, -88],
  [46, -50],
  [40, -8],
  [38, 34],
  [34, 80],
  [30, 120],
];
// The tie-in loop hangs below the knot: [along the tail, across it] from the tail's end.
const LOOP = [
  [16, 0],
  [48, 16],
  [96, 40],
  [140, 34],
  [156, 0],
  [140, -34],
  [96, -40],
  [48, -16],
  [16, 0],
];

function catmull(points, samples = 24) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)],
      p1 = points[i],
      p2 = points[i + 1],
      p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < samples; s++) {
      const t = s / samples,
        t2 = t * t,
        t3 = t2 * t;
      out.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * p1[k] +
              (-p0[k] + p2[k]) * t +
              (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
              (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3),
        ),
      );
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function resample(pts, step = STEP) {
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    let [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    let seg = Math.hypot(bx - ax, by - ay);
    while (carry + seg >= step) {
      const f = (step - carry) / seg;
      ax += (bx - ax) * f;
      ay += (by - ay) * f;
      out.push([ax, ay]);
      seg = Math.hypot(bx - ax, by - ay);
      carry = 0;
    }
    carry += seg;
  }
  return out;
}

function normals(pts) {
  return pts.map((_, i) => {
    const a = pts[Math.max(0, i - 3)],
      b = pts[Math.min(pts.length - 1, i + 3)];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  });
}

function crossings(pts, gap = 12) {
  const hits = [];
  for (let i = 0; i < pts.length - 1; i++) {
    for (let j = i + gap; j < pts.length - 1; j++) {
      const [p, q] = [pts[i], pts[i + 1]],
        [r, s] = [pts[j], pts[j + 1]];
      const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
      if (!d) continue;
      const u =
        ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
      const v =
        ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) hits.push([i + u, j + v]);
    }
  }
  return hits;
}

// Base path and its alternating crossings.
const base = resample(catmull(BASE));
const baseHits = crossings(base);
if (baseHits.length !== 4)
  throw new Error(`base path has ${baseHits.length} crossings, expected 4`);
const events = baseHits
  .flatMap(([a, b], k) => [
    { t: a, k },
    { t: b, k },
  ])
  .sort((x, y) => x.t - y.t);
// The first visit of each crossing alternates; the second visit is the opposite.
const firstVisit = new Map();
const zEvents = events.map((e, n) => {
  const z = n % 2 === 0 ? 1 : -1;
  if (!firstVisit.has(e.k)) firstVisit.set(e.k, z);
  else if (firstVisit.get(e.k) === z)
    throw new Error("crossings do not alternate");
  return { t: e.t, z };
});
function zBase(t) {
  if (t <= zEvents[0].t) return zEvents[0].z * (t / zEvents[0].t);
  for (let n = 1; n < zEvents.length; n++) {
    const a = zEvents[n - 1],
      b = zEvents[n];
    if (t <= b.t) return a.z + (b.z - a.z) * ((t - a.t) / (b.t - a.t));
  }
  return zEvents[zEvents.length - 1].z;
}

// Double it: strand A out along +normal, the loop, strand B back along -normal.
const h = (W + 1.5) / 2;
const n = normals(base);
const A = base.map((p, i) => [p[0] + n[i][0] * h, p[1] + n[i][1] * h]);
const B = base
  .map((p, i) => [p[0] - n[i][0] * h, p[1] - n[i][1] * h])
  .reverse();
const end = base[base.length - 1],
  before = base[base.length - 6];
const T = [end[0] - before[0], end[1] - before[1]].map(
  (v, _, a) => v / Math.hypot(...a),
);
const N = [-T[1], T[0]];
const loopPts = LOOP.map(([a, b], i) => {
  // Start and finish on the two strands so the loop leaves them smoothly.
  const side = i === 0 ? h : i === LOOP.length - 1 ? -h : b;
  return [end[0] + T[0] * a + N[0] * side, end[1] + T[1] * a + N[1] * side];
});
const loop = resample(catmull([A[A.length - 1], ...loopPts, B[0]], 32)).slice(
  1,
  -1,
);
const rope = [...A, ...loop, ...B];
const baseT = [
  ...A.map((_, i) => i),
  ...loop.map(() => null),
  ...B.map((_, i) => base.length - 1 - i),
];
const zOf = (idx) => {
  const t = baseT[Math.round(idx)];
  return t === null ? 0 : zBase(t);
};

const len = [0];
for (let i = 1; i < rope.length; i++)
  len.push(
    len[i - 1] +
      Math.hypot(rope[i][0] - rope[i - 1][0], rope[i][1] - rope[i - 1][1]),
  );

const r1 = (x) => Math.round(x * 10) / 10;
const toPath = (pts) =>
  "M" + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L");

// Over pieces, drawn lowest first so stacked crossings layer correctly.
const L = W * 1.6;
const pieces = crossings(rope, 8)
  .map(([a, b]) => (zOf(a) > zOf(b) ? [a, zOf(a)] : [b, zOf(b)]))
  .sort((x, y) => x[1] - y[1])
  .map(([t]) => {
    const i = Math.round(t);
    let lo = i,
      hi = i;
    while (lo > 0 && len[i] - len[lo] < L) lo--;
    while (hi < rope.length - 1 && len[hi] - len[i] < L) hi++;
    return { d: toPath(rope.slice(lo, hi + 1)), offset: r1(len[lo]) };
  });

// Boar's-hair bristles for the brush head, in its own frame: bed along x 0..74, hairs down +y.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const bristles = Array.from({ length: 170 }, () => {
  const x = 1 + rand() * 72,
    len = 15 + rand() * 6,
    lean = (rand() - 0.5) * 0.16;
  return `M${r1(x)} 0l${r1(len * lean)} ${r1(len)}`;
}).join("");

const xs = rope.map((p) => p[0]),
  ys = rope.map((p) => p[1]);
const pad = W;
const box = [
  Math.floor(Math.min(...xs) - pad),
  Math.floor(Math.min(...ys)),
  Math.ceil(Math.max(...xs) - Math.min(...xs) + 2 * pad),
  Math.ceil(Math.max(...ys) - Math.min(...ys) + pad),
];

process.stdout
  .write(`// Generated by scripts/figure-eight.mjs. Do not edit by hand.
export const ROPE_WIDTH = ${W};
export const VIEWBOX = '${box.join(" ")}';
export const ROPE = '${toPath(rope)}';
export const OVER: { d: string; offset: number }[] = ${JSON.stringify(pieces)};
export const BRISTLES = '${bristles}';
`);
