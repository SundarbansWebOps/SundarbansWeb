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
