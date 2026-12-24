// Print textures for the certificate sheet, as vector paths in mm.

/** River lines: currents that run level, then part around slow bends, never crossing. */
function currents() {
  const bend = (x, y) =>
    7 * Math.sin(x / 34 + y / 46) +
    3.4 * Math.sin(x / 15 - y / 29) +
    2.2 * Math.sin(y / 11 + x / 60);
  let d = '';
  for (let y = -14; y <= 224; y += 2.7) {
    for (let x = 0; x <= 297; x += 3) {
      d += `${x ? 'L' : 'M'}${x} ${(y + bend(x, y)).toFixed(2)}`;
    }
  }
  return d;
}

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
