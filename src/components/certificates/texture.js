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

// The Participation panel's borders fill 68 x 20 mm between two rules at y = -1 and y = 21.

/** Dhol lacing: zigzag rows 4 mm high, with a dot under each peak. */
function lacing(w, rows) {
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

/** Circuit board: traces that step sideways and end in solder pads, mirrored every 17 mm. */
function circuit(w) {
  let lines = '';
  let dots = '';
  const pad = (x, y) => (dots += `M${x - 0.7} ${y}a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0 -1.4 0`);
  for (let left = 0; left < w; left += 17) {
    for (const [edge, s] of [
      [left, 1],
      [left + 17, -1],
    ]) {
      const x = (mm) => +(edge + s * mm).toFixed(2);
      lines += `M${x(1.4)} -1V6L${x(3.8)} 8.4V16.4M${x(4.2)} -1V3.4L${x(6.6)} 5.8V11`;
      lines += `M${x(1.4)} 21V12M${x(6.6)} 21V15.6`;
      pad(x(3.8), 16.4);
      pad(x(6.6), 11);
      pad(x(1.4), 12);
      pad(x(6.6), 15.6);
    }
  }
  return { lines, dots };
}

/** Pixel hills: two stepped lines repeating every 17 mm, with a D-pad under each peak. */
function pixels(w) {
  const step = 17 / 8;
  let lines = '';
  let dots = '';
  for (const base of [9.4, 12]) {
    lines += `M0 ${base}`;
    for (let left = 0; left < w; left += 17) {
      for (const rise of [-2, -2, -2, 0, 2, 2, 2, 0]) lines += `h${step}${rise ? `v${rise}` : ''}`;
    }
  }
  for (let left = 0; left < w; left += 17) {
    const x = left + 3.5 * step;
    dots += `M${x - 0.8} 11.4h1.6v1.7h1.7v1.6h-1.7v1.7h-1.6v-1.7h-1.7v-1.6h1.7z`;
    for (let i = 0; i < 8; i += 2) dots += `M${left + (i + 0.5) * step} 18h${step}v1.2h-${step}z`;
  }
  return { lines, dots };
}

export const LACING = lacing(68, 5);
export const CIRCUIT = circuit(68);
export const PIXELS = pixels(68);

// The trophy Winner's frame: a 5.5 mm band around the sheet, one run per side between corner blocks.

/** Pixel braid: two stepped lines that cross, with a square in each eye. */
function pixelBraid(length) {
  const n = Math.round(length / 8);
  const step = length / n / 8;
  const wave = [0.6, 1.8, 1.8, 0.6, -0.6, -1.8, -1.8, -0.6];
  const at = (v) => +v.toFixed(3);
  let lines = '';
  let dots = '';
  for (const side of [1, -1]) {
    lines += `M0 ${2.75 + side * wave[0]}`;
    for (let i = 0; i < n * 8; i++)
      lines += `V${at(2.75 + side * wave[i % 8])}H${at((i + 1) * step)}`;
  }
  for (let i = 0; i < n * 2; i++) dots += `M${at((i * 4 + 2) * step - 0.5)} 2.25h1v1h-1z`;
  return { lines, dots };
}

export const PIXEL_FRAME = {
  across: pixelBraid(272),
  down: pixelBraid(185),
  corner: 'M2.15 1h1.2v1.15h1.15v1.2h-1.15v1.15h-1.2v-1.15h-1.15v-1.2h1.15z', // a D-pad
};
