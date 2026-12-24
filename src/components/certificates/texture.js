// Print textures for the certificate sheet, as vector paths in mm. They come from a fixed seed,
// so every certificate gets the same paper and a reprint matches the original.

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tiny curled flecks scattered over the page, as in handmade paper. */
function fibres(count, seed) {
  const next = seeded(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const length = 0.5 + next() * 1.5;
    const angle = next() * Math.PI * 2;
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length;
    const curl = (next() - 0.5) * length * 0.9;
    const n = [
      next() * 297,
      next() * 210,
      dx / 2 - (dy / length) * curl,
      dy / 2 + (dx / length) * curl,
      dx,
      dy,
    ].map((v) => v.toFixed(2));
    d += `M${n[0]} ${n[1]}q${n[2]} ${n[3]} ${n[4]} ${n[5]}`;
  }
  return d;
}

/** River lines: currents that run level, then part around slow bends, never crossing. */
function currents() {
  const bend = (x, y) =>
    7 * Math.sin(x / 34 + y / 46) +
    3.4 * Math.sin(x / 15 - y / 29) +
    2.2 * Math.sin(y / 11 + x / 60);
  let d = '';
  for (let y = -14; y <= 224; y += 1.9) {
    for (let x = 0; x <= 297; x += 3) {
      d += `${x ? 'L' : 'M'}${x} ${(y + bend(x, y)).toFixed(2)}`;
    }
  }
  return d;
}

export const FIBRES = fibres(1500, 2021);
export const CURRENTS = currents();

// Repeats are written out as paths: browsers turn an SVG <pattern> into a bitmap in a PDF.

/** Jamdani: small woven sprigs in offset rows, filling a w × h cloth. */
export function weave(w, h) {
  let d = '';
  for (let row = 0, y = 2; y <= h - 1.5; row++, y += 3) {
    for (let x = row % 2 ? 4.5 : 1.5; x <= w - 1; x += 6) {
      d += `M${x} ${y - 0.95}l.42 .95l-.42 .95l-.42 -.95z`;
      d += `M${x - 1.15} ${y}l.5 -.3v.6zM${x + 1.15} ${y}l-.5 -.3v.6z`;
    }
  }
  return d;
}

/** Dhol lacing: zigzag rows 4 mm high, with a dot under each peak. */
export function lacing(w, rows) {
  let lines = '';
  let dots = '';
  for (let r = 0; r < rows; r++) {
    lines += `M0 ${r * 4 + 4}`;
    for (let x = 0; x < w; x += 4) {
      lines += `l2 -4l2 4`;
      dots += `M${x + 1.58} ${r * 4 + 2.7}a.42 .42 0 1 0 .84 0a.42 .42 0 1 0 -.84 0`;
    }
  }
  return { lines, dots };
}
