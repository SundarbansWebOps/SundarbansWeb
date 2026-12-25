// Print textures for the certificate sheet, as vector paths in mm.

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

// The Winner's frame and panel.

/** Engine-turned band, 6 mm deep, of woven gold and ink waves, for a run of `length` mm. */
function guilloche(length) {
  const n = Math.round(length / 5);
  const half = length / n / 2;
  const [top, foot] = [0.75, 5.25];
  const wave = (phase) => {
    let x = (phase - 1) * 2 * half;
    let d = `M${x.toFixed(2)} ${foot}`;
    for (let i = 0; i < (n + 1) * 2; i++, x += half) {
      const [a, b] = i % 2 ? [top, foot] : [foot, top];
      d += `C${(x + half * 0.364).toFixed(2)} ${a} ${(x + half * 0.636).toFixed(2)} ${b} ${(x + half).toFixed(2)} ${b}`;
    }
    return d;
  };
  return {
    length,
    gold: [0.08, 0.28, 0.48, 0.68, 0.88].map(wave).join(''),
    ink: [0, 0.26].map(wave).join(''),
  };
}

export const FRAME = { across: guilloche(270.2), down: guilloche(183) };

/** Map contours over the 81.6 x 183 mm panel: level lines of a smooth made-up terrain. */
function contours() {
  const cell = 1.2;
  const height = (x, y) =>
    Math.sin(x / 10 + 1.3 * Math.sin(y / 21)) +
    Math.sin(y / 12 + 1.1 * Math.sin(x / 17 + 2)) +
    0.6 * Math.sin((x + y) / 11 + 1);
  let d = '';
  for (let x = 0; x < 82; x += cell) {
    for (let y = 0; y < 183; y += cell) {
      const corners = [
        [x, y],
        [x + cell, y],
        [x + cell, y + cell],
        [x, y + cell],
      ].map(([px, py]) => [px, py, height(px, py)]);
      for (let level = -2.1; level < 2.6; level += 0.42) {
        const cuts = [];
        corners.forEach(([ax, ay, a], i) => {
          const [bx, by, b] = corners[(i + 1) % 4];
          if (a < level === b < level) return;
          const t = (level - a) / (b - a);
          cuts.push(`${(ax + t * (bx - ax)).toFixed(2)} ${(ay + t * (by - ay)).toFixed(2)}`);
        });
        for (let i = 0; i + 1 < cuts.length; i += 2) d += `M${cuts[i]}L${cuts[i + 1]}`;
      }
    }
  }
  return d;
}

export const CONTOURS = contours();

/** Dial marks inside the tiger's disc, radius 33.6 mm: one every 6 degrees, long at the quarters. */
export const TICKS = Array.from({ length: 60 }, (_, i) => {
  const [x, y] = [Math.sin((i * Math.PI) / 30), Math.cos((i * Math.PI) / 30)];
  const inner = i % 15 ? 32.7 : 30.9;
  return `M${(x * 33.6).toFixed(2)} ${(y * 33.6).toFixed(2)}L${(x * inner).toFixed(2)} ${(y * inner).toFixed(2)}`;
}).join('');

/** Fine lines across the two lower steps of the podium. */
export const GROOVES = [
  [0, 27.2, 121.6],
  [54.4, 81.6, 140.9],
]
  .map(([from, to, top]) => {
    let d = '';
    for (let y = top; y < 183; y += 1.4) d += `M${from} ${y.toFixed(1)}H${to}`;
    return d;
  })
  .join('');
