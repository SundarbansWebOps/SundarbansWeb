// The New Year's sound, made on the spot (no files): the greeting's tune and the fireworks over
// the river. It only ever starts from the member's own tap; the first showing, which opens by
// itself, is silent. Every sound is scheduled from the picture's own beats and pauses with it
// when the tab is left.
import { motionTimeout, onMotionChange } from '../motion.js';
import { sequence } from './sky.js';
import { BEATS as B } from './skywriter.js';

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/* "Auld Lang Syne" (traditional), [beat, note], in D. The first half is written with the words
   and lands on its high note with the name; the second falls with the golden snow and comes
   home as the lanterns light. */
const WRITTEN = [
  [0, 69],
  [1, 74],
  [2.5, 74],
  [3, 74],
  [4, 78],
  [5, 76],
  [6.5, 74],
  [7, 76],
  [8, 78],
  [9, 74],
  [10.5, 74],
  [11, 78],
  [12, 81],
  [13, 83],
];
const FALLING = [
  [0, 83],
  [1, 81],
  [2.5, 78],
  [3, 78],
  [4, 74],
  [5, 76],
  [6.5, 74],
  [7, 76],
  [8, 78],
  [9, 74],
  [10.5, 71],
  [11, 71],
  [12, 69],
  [13, 74],
];
const FALL_FROM = B.fall - 2.4;

/* The instruments, on any audio context (a live one, or an offline one to render to a file). */
export function orchestra(c) {
  const rand = sequence(7);
  const out = c.createGain();
  const floor = c.createBiquadFilter();
  const limit = c.createDynamicsCompressor();
  floor.type = 'highpass';
  floor.frequency.value = 38;
  limit.threshold.value = -12;
  limit.knee.value = 8;
  limit.ratio.value = 8;
  limit.attack.value = 0.003;
  limit.release.value = 0.25;
  out.connect(floor).connect(limit).connect(c.destination);

  /* The open river at night: a long dark tail, and the far bank answering. */
  const river = c.createConvolver();
  const tail = c.createBuffer(2, c.sampleRate * 2.8, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = tail.getChannelData(ch);
    const bank = [0.19 + ch * 0.03, 0.43 - ch * 0.04, 0.71];
    for (let i = 0, low = 0; i < d.length; i++) {
      const s = i / c.sampleRate;
      low += (rand() * 2 - 1 - low) * (0.05 + 0.5 * Math.exp(-s * 2.2));
      const echo = bank.reduce((sum, b) => sum + (s > b ? Math.exp(-(s - b) * 26) : 0), 0);
      d[i] = low * (Math.exp(-s * 2.6) + echo * 0.55 * Math.exp(-s)) * Math.min(1, s * 60);
    }
  }
  river.buffer = tail;
  const wet = c.createGain();
  wet.gain.value = 0.4;
  river.connect(wet).connect(out);

  const hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const fizz = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const h = hiss.getChannelData(0);
  const f = fizz.getChannelData(0);
  /* A sparkler: separate grains snapping, over a thin breath of burning. */
  for (let i = 0, pop = 0; i < h.length; i++) {
    h[i] = rand() * 2 - 1;
    if (rand() < 0.0022) pop = 0.25 + rand() ** 2 * 0.75;
    f[i] = h[i] * (pop + 0.035);
    pop *= 0.982;
  }

  function env(at, peak, attack, decay, { send = 0, pan = 0 } = {}) {
    const g = c.createGain();
    const p = c.createStereoPanner();
    p.pan.value = pan;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.setTargetAtTime(0, at + attack, decay / 5);
    g.connect(p).connect(out);
    if (send) {
      const w = c.createGain();
      w.gain.value = send;
      p.connect(w).connect(river);
    }
    return g;
  }
  function tone(at, from, to, peak, attack, decay, { type = 'sine', ...o } = {}) {
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + attack + decay * 0.6);
    osc.connect(env(at, peak, attack, decay, o));
    osc.start(at);
    osc.stop(at + attack + decay * 1.6);
  }
  function air(at, type, from, to, q, peak, attack, decay, { buffer = hiss, ...o } = {}) {
    const src = c.createBufferSource();
    const fl = c.createBiquadFilter();
    src.buffer = buffer;
    src.loop = true;
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(from, at);
    fl.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    src.connect(fl).connect(env(at, peak, attack, decay, o));
    src.start(at, rand());
    src.stop(at + attack + decay * 1.6);
  }

  /* A music-box tine: a clear note, a glassy partial that dies fast, and the pluck. `damped`:
     the same tine is about to be struck again. */
  function tine(at, midi, v, pan = 0, damped = false) {
    const p = hz(midi);
    tone(at, p, p, v, 0.003, damped ? 0.32 : 1.8, { send: 0.45, pan });
    tone(at, p * 1.002, p * 1.002, v * 0.35, 0.003, damped ? 0.28 : 1.3, { pan });
    tone(at, p * 3.01, p * 3.01, v * 0.15, 0.002, 0.45, { send: 0.3, pan });
    tone(at, p * 6.2, p * 6.2, v * 0.045, 0.001, 0.12, { pan });
  }
  /* A soft held chord under the tune. */
  function chord(at, notes, v, attack, hold, decay) {
    for (const [i, midi] of notes.entries()) {
      for (const cents of [-5, 5]) {
        const osc = c.createOscillator();
        const fl = c.createBiquadFilter();
        const g = c.createGain();
        const side = c.createStereoPanner();
        side.pan.value = Math.sign(cents) * 0.55;
        osc.type = 'triangle';
        osc.frequency.value = hz(midi);
        osc.detune.value = cents + i;
        fl.type = 'lowpass';
        fl.frequency.value = 1300;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(v, at + attack);
        g.gain.setTargetAtTime(0, at + attack + hold, decay / 4);
        osc.connect(fl).connect(g).connect(side).connect(out);
        side.connect(river);
        osc.start(at);
        osc.stop(at + attack + hold + decay * 1.5);
      }
    }
  }

  /* A shell bursting: the crack, the chest thump, and the rumble rolling off down the river.
     `v` is its loudness; small ones are far off, so duller. */
  function boom(at, v, pan = 0, far = false) {
    if (!far) {
      air(at, 'bandpass', 1750, 750, 0.65, v * 0.95, 0.004, 0.12, { pan, send: 0.6 });
    }
    /* The middle of it, the part a laptop or a phone can play. */
    air(at, 'bandpass', far ? 620 : 900, 300, 0.6, v * (far ? 1.1 : 2.05), 0.007, 0.62, {
      pan,
      send: 0.7,
    });
    tone(at, 330, 120, v * 0.4, 0.002, 0.24, { pan, type: 'triangle', send: 0.2 });
    tone(at, far ? 105 : 128, 41, v * (far ? 0.45 : 0.56), 0.004, far ? 0.4 : 0.55, { pan });
    air(at, 'lowpass', far ? 420 : 950, 130, 0.5, v * 0.7, 0.006, far ? 0.6 : 1.3, {
      pan,
      send: 0.9,
    });
  }
  /* A rocket on its way up. */
  function lift(at, dur, v, pan = 0) {
    air(at, 'bandpass', 700, 3000, 1.6, v * 0.72, dur * 0.48, dur * 1.28, { pan, send: 0.25 });
    tone(at, 640, 1750, v * 0.13, dur * 0.5, dur * 1.05, { pan, send: 0.4 });
  }
  /* Glitter: loose snaps, thinning out. */
  function crackle(at, dur, v, pan = 0) {
    for (let d = 0; d < dur; d += (0.012 + rand() * 0.05) * (1 + (2.2 * d) / dur)) {
      const p = 2600 + rand() * 3800;
      air(at + d, 'bandpass', p, p * 0.8, 1.4, v * (0.8 + rand() * 1.9), 0.0008, 0.024, {
        pan: Math.max(-1, Math.min(1, pan + (rand() - 0.5) * 0.7)),
        send: 0.12,
      });
    }
  }
  /* A sparkler or a fountain, burning from `at` for `dur`. */
  function burn(at, dur, v, pan = 0, to = v) {
    const src = c.createBufferSource();
    const fl = c.createBiquadFilter();
    const g = c.createGain();
    const p = c.createStereoPanner();
    src.buffer = fizz;
    src.loop = true;
    /* It burns down: lower and slower, so the grain never repeats itself. */
    src.playbackRate.setValueAtTime(0.98, at);
    src.playbackRate.linearRampToValueAtTime(0.8, at + dur);
    fl.type = 'bandpass';
    fl.frequency.value = 3000;
    fl.Q.value = 0.45;
    p.pan.value = pan;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + 0.25);
    g.gain.linearRampToValueAtTime(to, at + dur);
    g.gain.setTargetAtTime(0, at + dur, 0.2);
    src.connect(fl).connect(g).connect(p).connect(out);
    src.start(at);
    src.stop(at + dur + 1.5);
  }

  const play = (tune, at, beat, v) =>
    tune.forEach(([b, m], i) => {
      const [nb, nm] = tune[i + 1] ?? [];
      const again = nm === m && beat(nb) - beat(b) < 0.25;
      tine(at + beat(b), m, v * (m > 80 ? 0.85 : 1), (i % 2 ? 1 : -1) * 0.16, again);
    });

  return {
    out,
    boom,
    lift,
    crackle,
    burn,
    tine,
    chord,
    /* The whole greeting, from the moment the gift starts to open. */
    greeting(t, eve = false) {
      /* Something inside knocks to be let out, faster and faster. */
      [0.1, 0.38, 0.6, 0.77, 0.9, 1, 1.09, 1.17].forEach((d, i) => {
        const pan = i % 2 ? 0.22 : -0.22;
        const v = 0.15 + i * 0.016;
        tone(t + d, 235 + (i % 2) * 45, 130, v, 0.002, 0.11, { pan, send: 0.1 });
        tone(t + d, 760 + (i % 2) * 110, 560, v * 0.55, 0.001, 0.06, { pan, send: 0.1 });
      });
      /* The lid goes; one spark climbs, and bursts. */
      tone(t + B.pop, 465, 960, 0.24, 0.002, 0.085, { send: 0.3 });
      tone(t + B.pop, 150, 62, 0.34, 0.004, 0.32);
      lift(t + B.pop, B.burst - B.pop, 0.26, -0.3);
      boom(t + B.burst, 0.32);
      crackle(t + B.burst + 0.12, 0.7, 0.11);

      /* The sparks write; the tune is written with them, and a chord changes with each bar. */
      burn(t + B.write - 0.2, B.done - B.write, 0.24, 0, 0.36);
      const w = (B.done - B.write) / 13;
      play(WRITTEN, t + B.write, (b) => b * w, 0.12);
      [
        [1, [50, 57, 62, 66]],
        [5, [45, 57, 61, 67]],
        [9, [50, 57, 62, 66]],
      ].forEach(([b, notes]) => chord(t + B.write + b * w, notes, 0.02, 0.18, 2.6 * w, 0.8));
      /* The name is there. */
      chord(t + B.done, [43, 50, 59, 62, 67], 0.028, 0.1, 0.9, 1.6);
      [79, 86].forEach((m, i) => tine(t + B.done + 0.03 * (i + 1), m, 0.06, i ? 0.3 : -0.3));
      boom(t + B.done + 0.09, 0.13, 0, true);
      /* The fireworks round the words, off to the sides and far over the village. */
      [
        [0.25, 0.17, -0.7],
        [0.45, 0.1, -0.5],
        [0.7, 0.18, 0.7],
        [0.95, 0.09, 0.5],
        [1.35, 0.08, -0.8],
        [1.55, 0.15, -0.7],
        [1.8, 0.08, 0.2],
        [2.1, 0.16, 0.7],
        [2.35, 0.08, 0.8],
        [2.75, 0.08, -0.3],
        [2.8, 0.14, -0.7],
      ].forEach(([d, v, pan]) => {
        /* In advance only the far, quiet ones go up (skywriter.js). */
        if (eve && v > 0.12) return;
        /* The tune is coming back: the later ones leave it room. */
        const late = d > 1.5;
        boom(t + B.done + d + 0.09, late ? v * 0.6 : v, pan, v < 0.12);
        if (v > 0.12 && !late) crackle(t + B.done + d + 0.5, 0.6, v * 0.22, pan);
      });

      /* The letters fall as snow; the tune slows as it comes down. */
      const from = FALL_FROM;
      const span = B.relight - from;
      const slow = (b) => span * (0.86 * (b / 13) + 0.14 * (b / 13) ** 3);
      play(FALLING, t + from, slow, 0.105);
      [
        [1, [50, 57, 62, 66]],
        [5, [45, 57, 61, 67]],
        [9, [47, 54, 62, 66]],
        [11, [45, 57, 61, 64]],
      ].forEach(([b, notes]) => chord(t + from + slow(b), notes, 0.017, 0.2, 0.8, 0.9));
      /* Home: the lanterns light, one after another. */
      chord(t + B.relight, [38, 50, 57, 62, 66, 69], 0.024, 0.25, 1.1, 2);
      [86, 81, 90, 86, 93].forEach((m, i) =>
        tine(t + B.relight + 0.28 + i * 0.23, m, 0.045 - i * 0.005, -0.6 + i * 0.3)
      );
    },
  };
}
/* How long the greeting needs to ring out, in seconds. */
export const LENGTH = B.relight + 4.5;

/* A live orchestra. Call inside the tap; null if there is no audio. `now()` is the time to
   schedule from; stop() fades everything out. It sleeps while nothing is playing. */
export function openSound(volume = 1) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const c = new Ctx();
  const band = orchestra(c);
  band.out.gain.value = volume;
  let stopped = false;
  let sleep = () => {};
  let until = 0;
  const wake = () => c.resume().catch(() => {});
  const rest = () => c.suspend().catch(() => {});
  let asleep = false;
  const unpause = onMotionChange((on) => (on && !asleep ? wake() : rest()));
  return {
    ...band,
    /* `busy`: seconds until what is scheduled next has rung out. The sleep waits on the motion
       clock, which stops with the sound while the tab is away. */
    now(busy = 8) {
      sleep();
      asleep = false;
      wake();
      until = Math.max(until, c.currentTime + busy);
      sleep = motionTimeout(() => ((asleep = true), rest()), (until - c.currentTime) * 1000);
      return c.currentTime + 0.03;
    },
    stop() {
      if (stopped) return;
      stopped = true;
      unpause();
      sleep();
      band.out.gain.setTargetAtTime(0, c.currentTime, 0.14);
      setTimeout(() => c.close().catch(() => {}), 900);
    },
  };
}
