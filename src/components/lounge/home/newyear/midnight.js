// "Lantern Tide" — A major, 6/8. Positions count eighth notes from the
// start of the writing. Drop a third, spring up a fifth, then sing it
// one step higher. After the crest the answer turns back downriver.
import { BEATS as B } from './skywriter.js';

// [position, MIDI pitch, strength]. Shorten the ends of the phrases
// to leave a breath before the next one.
const MELODY = [
  [0, 73, 0.71],
  [2, 69, 0.58],
  [3, 76, 0.83],
  [4.5, 73, 0.61],
  [5, 71, 0.62],

  [6, 74, 0.84],
  [8, 71, 0.69],
  [9, 78, 0.94],
  [10.5, 76, 0.68],
  [11, 74, 0.72],

  [12, 73, 0.88],
  [13.5, 76, 0.76],
  [14, 78, 0.87],
  [15, 76, 0.95],
  [16.5, 78, 0.83],
  [17, 80, 0.96],

  [18, 81, 1.15],
  [23, 78, 0.86],
  [24, 76, 0.95],
  [26, 73, 0.78],
  [27, 69, 0.79],

  [30, 74, 0.84],
  [32, 71, 0.71],
  [33, 78, 0.82],
  [34.5, 76, 0.59],
  [35, 74, 0.62],

  [36, 73, 0.77],
  [38, 69, 0.58],
  [39, 71, 0.68],
  [41, 68, 0.6],
  [42, 69, 0.76],
];

// [position, bowed chord, swell, answering santoor notes]. The bottom
// player is doubled an octave down. The mallets climb under the held A,
// then answer from lower down when the hook returns.
const HARMONY = [
  [0, [45, 52, 59, 64], 0.012, [57, 61, 64]], // Aadd9
  [6, [47, 54, 57, 62], 0.016, [59, 62, 66]], // Bm7
  [12, [49, 52, 57, 64], 0.019, [57, 61, 64]], // A/C#
  [15, [52, 56, 59, 62], 0.022, [56, 62, 64]], // E7
  [18, [50, 57, 61, 66, 76], 0.029, [57, 64, 66, 73, 69]], // Dmaj9
  [24, [42, 52, 57, 61], 0.017, [54, 61, 64]], // F#m7
  [30, [47, 54, 57, 62], 0.016, [54, 57, 62]], // Bm7
  [36, [52, 57, 61, 64], 0.014, [57, 61, 64]], // A/E
  [39, [52, 56, 59, 62], 0.014, [56, 59, 62]], // E7
  [42, [45, 52, 57, 61, 64, 71], 0.026, [57, 64, 73, 78, 76, 81]], // Aadd9
];

export function midnight(t, eve, { flute, mallet, chord, rand }) {
  const rise = (B.done - B.write) / 18;
  // Ease out of tempo under the falling snow, arriving exactly at relight.
  function time(b) {
    if (b < 18) return t + B.write + b * rise;
    const x = (b - 18) / 24;
    return t + B.done + (B.relight - B.done) * (0.91 * x + 0.09 * x ** 3);
  }

  MELODY.forEach(([b, m, v], i) => {
    const at = time(b) + (b % 3 ? (rand() - 0.38) * 0.026 : 0);
    const next = MELODY[i + 1]?.[0] ?? 47;
    const breath = next % 6 === 0 && next !== 18 ? 0.072 : 0;
    flute(at, m, time(next) - at - breath, v * 0.23);
    if (b % 3 === 0) mallet(at, m, v * 0.17, -0.28);
  });

  HARMONY.forEach(([b, notes, v, line], i) => {
    const at = time(b);
    const next = HARMONY[i + 1]?.[0];
    const level = eve && (b === 18 || b === 42) ? v * 0.74 : v;
    const attack = b === 18 ? 0.09 : 0.24;
    const hold = next ? time(next) - at - attack - 0.12 : 1.12;
    chord(at, notes, level, attack, hold, next ? 0.84 : 2.1);

    // Struck strings fill the long notes, opening into a wide, slow roll
    // as the lanterns come back on.
    line.forEach((m, j) => {
      const start = next ? time(b + j) : at + j * 0.31;
      const pan = next ? 0.24 + 0.15 * j : -0.65 + j * 0.26;
      const touch = (0.096 - j * 0.009) * (0.9 + 0.2 * rand());
      mallet(start + 0.022 * rand(), m, touch, pan);
    });
  });
}
