// Turns a line of text into the path a pen takes to write it (script-glyphs.js), so a spark can
// follow it (skywriter.js). All sizes are in ems, y pointing down, baseline at 0.
import { GLYPHS, SPACE } from './script-glyphs.js';

const EM = 1000;
const SMOOTH = 5; /* points drawn between two of the font's points */

const glyphs = new Map();
function glyph(ch) {
  if (!glyphs.has(ch)) {
    const [advance, ...strokes] = GLYPHS[ch].split('|');
    glyphs.set(ch, {
      advance: +advance,
      strokes: strokes.map((s) => {
        const n = s.split(' ').map(Number);
        return Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2], n[i * 2 + 1]]);
      }),
    });
  }
  return glyphs.get(ch);
}

/* Accents are dropped (José -> Jose); curly quotes become the plain mark. */
const plain = (text) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[‘’]/g, "'").replace(/[‐-―]/g, '-');

export const canWrite = (text) => [...plain(text)].every((c) => c === ' ' || c in GLYPHS);

/* Centripetal Catmull-Rom through the font's points: its polylines become curves, and the
   uneven spacing never makes a loop or an overshoot. */
function smooth(p) {
  if (p.length < 3) return p;
  const out = [p[0]];
  const gap = (a, b) => Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
  for (let i = 0; i < p.length - 1; i++) {
    const b = p[i];
    const c = p[i + 1];
    const a = p[i - 1] ?? [2 * b[0] - c[0], 2 * b[1] - c[1]];
    const d = p[i + 2] ?? [2 * c[0] - b[0], 2 * c[1] - b[1]];
    const t1 = gap(a, b);
    const t2 = t1 + gap(b, c);
    const t3 = t2 + gap(c, d);
    for (let k = 1; k <= SMOOTH; k++) {
      const t = t1 + ((t2 - t1) * k) / SMOOTH;
      out.push(
        [0, 1].map((n) => {
          const a1 = ((t1 - t) * a[n] + t * b[n]) / t1;
          const a2 = ((t2 - t) * b[n] + (t - t1) * c[n]) / (t2 - t1);
          const a3 = ((t3 - t) * c[n] + (t - t2) * d[n]) / (t3 - t2);
          const b1 = ((t2 - t) * a1 + t * a2) / t2;
          const b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
          return ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1);
        })
      );
    }
  }
  return out;
}

/* { strokes: [[[x, y], …], …], left, right, top, bottom } */
export function writeText(text) {
  const strokes = [];
  let pen = 0;
  for (const ch of plain(text)) {
    if (ch === ' ') {
      pen += SPACE;
      continue;
    }
    const g = glyph(ch);
    for (const s of g.strokes) strokes.push(smooth(s).map(([x, y]) => [(x + pen) / EM, -y / EM]));
    pen += g.advance;
  }
  return withBounds(strokes);
}

/* A name in another script has no pen path here: set it in the device's own font and thin the
   letters down to their centre lines, so the same spark can write them. */
export function traceText(text) {
  const px = 130;
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true });
  const font = `400 ${px}px "Noto Sans", sans-serif`;
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + px;
  c.height = px * 2;
  g.font = font;
  g.fillText(text, px / 2, px * 1.35);
  const w = c.width;
  const { data } = g.getImageData(0, 0, w, c.height);
  const ink = new Uint8Array(w * c.height);
  for (let i = 0; i < ink.length; i++) ink[i] = data[i * 4 + 3] > 110 ? 1 : 0;
  thin(ink, w);
  const strokes = follow(ink, w).map((s) =>
    settle(s).map((i) => [(i[0] - px / 2) / px, (i[1] - px * 1.35) / px])
  );
  return withBounds(strokes);
}

/* The eight pixels round one, clockwise from above. */
const around = (w) => [-w, 1 - w, 1, w + 1, w, w - 1, -1, -w - 1];

/* Zhang-Suen thinning: peels the ink from its edges until one pixel is left. */
function thin(ink, w) {
  const ring = around(w);
  let live = [];
  ink.forEach((v, i) => v && live.push(i));
  for (let peeled = true; peeled;) {
    peeled = false;
    for (const [a, b] of [
      [2, 4],
      [0, 6],
    ]) {
      const gone = live.filter((i) => {
        const n = ring.map((d) => ink[i + d]);
        const count = n.reduce((sum, v) => sum + v, 0);
        const edges = n.filter((v, k) => !v && n[(k + 1) % 8]).length;
        return (
          count > 1 &&
          count < 7 &&
          edges === 1 &&
          !(n[a] && n[b] && (n[0] || n[4]) && (n[2] || n[6]))
        );
      });
      for (const i of gone) ink[i] = 0;
      if (gone.length) peeled = true;
      live = live.filter((i) => ink[i]);
    }
  }
}

/* The centre lines as pen strokes, left to right: from each loose end, straight on wherever
   lines cross; what is left after that are branches and loops. */
function follow(ink, w) {
  const ring = around(w);
  const at = (i) => [i % w, Math.floor(i / w)];
  const next = (i) => ring.map((d) => i + d).filter((k) => ink[k] === 1);
  const byX = (a, b) => (a % w) - (b % w);
  const live = [];
  ink.forEach((v, i) => v && live.push(i));
  live.sort(byX);
  const strokes = [];
  const walk = (start) => {
    const joint = ring.map((d) => start + d).find((k) => ink[k] === 2);
    const path = joint ? [joint, start] : [start];
    ink[start] = 2;
    for (let i = start; ;) {
      const [x, y] = at(i);
      const [px, py] = at(path.at(-7) ?? path[0]);
      const ahead = (k) => {
        const [kx, ky] = at(k);
        return ((kx - x) * (x - px) + (ky - y) * (y - py)) / Math.hypot(kx - x, ky - y);
      };
      const [to] = next(i).sort((a, b) => ahead(b) - ahead(a));
      if (to === undefined) break;
      ink[to] = 2;
      path.push((i = to));
    }
    /* A few pixels off the side of a line are a burr, not a stroke; alone, they are a dot. */
    if (path.length > 9) strokes.push(path.map(at));
    else if (!joint) strokes.push([at(start), at(start).map((v, k) => v + (k ? 3 : 1))]);
  };
  for (const i of live) if (ink[i] === 1 && next(i).length === 1) walk(i);
  for (const i of live) if (ink[i] === 1) walk(i);
  return strokes.sort((a, b) => a[0][0] - b[0][0]);
}

/* Pixel steps become a line: each point is the mean of its neighbours; the ends stay put. */
function settle(path) {
  if (path.length < 5) return path;
  const out = [];
  for (let i = 0; i < path.length + 2; i += 3) {
    const c = Math.min(i, path.length - 1);
    const r = Math.min(5, c, path.length - 1 - c);
    const near = path.slice(c - r, c + r + 1);
    out.push([0, 1].map((k) => near.reduce((sum, p) => sum + p[k], 0) / near.length));
  }
  return out;
}

function withBounds(strokes) {
  const xs = strokes.flatMap((s) => s.map((p) => p[0]));
  const ys = strokes.flatMap((s) => s.map((p) => p[1]));
  return {
    strokes,
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}
