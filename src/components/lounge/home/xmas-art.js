// Shapes the Christmas pieces share (ChristmasLayer, XmasTrim, LiveTicket's holly). Paths are in
// their own small units; each caller places them with an SVG transform.

/* A holly leaf from the stem (0,0) along +x, 24 long, with its spines. */
export const LEAF =
  'M0 0Q3-5 6-4L8-8L10-4Q13-6 15-4L18-8L19-3Q22-2 24 0Q22 2 19 3L18 8L15 4Q13 6 10 4L8 8L6 4Q3 5 0 0Z';

/* A ribbon bow centred on its knot, about 32 wide. */
export const BOW =
  'M0 0C-9-8-16-4-13 2C-10 7-3 4 0 0ZM0 0C9-8 16-4 13 2C10 7 3 4 0 0ZM-1 1L-6 12L-2 10ZM1 1L6 12L2 10Z';

/* The same fixed sequence as HomeWorld's sky: every visit is dressed the same way. */
export function seq(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* Pine garland along a polyline: a tuft of needles every `step` units, pushed `out` units to
   the left of the direction of travel, berries now and then. Returns flat lists to v-for. */
export function garland(points, { step = 20, out = 0, seed = 5, size = 1 } = {}) {
  const r = seq(seed);
  const needles = [];
  const berries = [];
  let k = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const a = Math.atan2(by - ay, bx - ax);
    const nx = Math.sin(a) * out;
    const ny = -Math.cos(a) * out;
    for (let d = 0; d < len; d += step, k++) {
      const x = ax + ((bx - ax) * d) / len + nx;
      const y = ay + ((by - ay) * d) / len + ny;
      const deg = (a * 180) / Math.PI;
      for (const turn of [-38, 38, 90 + (r() - 0.5) * 60]) {
        needles.push({
          x: +x.toFixed(1),
          y: +y.toFixed(1),
          r: +(deg + turn + (r() - 0.5) * 24).toFixed(0),
          s: +(size * (0.8 + r() * 0.4)).toFixed(2),
          c: Math.floor(r() * 3),
        });
      }
      if (k % 3 === 1)
        berries.push({ x: +(x + (r() - 0.5) * 6).toFixed(1), y: +(y + 2).toFixed(1) });
    }
  }
  return { needles, berries };
}

/* Points along a quadratic swag from a to b, sagging by `sag`. */
export function swag([ax, ay], [bx, by], sag, n = 8) {
  const cx = (ax + bx) / 2;
  const cy = (ay + by) / 2 + sag * 2;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by];
  });
}
