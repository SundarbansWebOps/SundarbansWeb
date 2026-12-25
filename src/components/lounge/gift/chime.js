// The sound of the welcome gift, made on the spot (no files). It starts only from the tap that
// opens the gift, plays to BEATS, and pauses with the page (onMotionChange).
import { onMotionChange } from '../home/motion.js';
import { BEATS, KNOCKS } from './beats.js';

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const s = (ms) => ms / 1000;

/* Schedules the whole piece on any audio context (a live one, or an offline one to render it to
   a file), starting at `t`. D major throughout. Returns the master gain. */
export function score(c, t) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const out = c.createGain();
  const floor = c.createBiquadFilter();
  const limit = c.createDynamicsCompressor();
  out.gain.value = 1.12;
  floor.type = 'highpass';
  floor.frequency.value = 45;
  limit.threshold.value = -10;
  limit.ratio.value = 6;
  limit.attack.value = 0.004;
  limit.release.value = 0.22;
  out.connect(floor).connect(limit).connect(c.destination);

  /* A small warm room: decaying noise, darker as it fades. */
  const room = c.createConvolver();
  const tail = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = tail.getChannelData(ch);
    for (let i = 0, low = 0; i < d.length; i++) {
      const k = i / d.length;
      low += (rand() * 2 - 1 - low) * (0.55 - 0.45 * k);
      d[i] = low * (1 - k) ** 3.2;
    }
  }
  room.buffer = tail;
  const wet = c.createGain();
  wet.gain.value = 0.32;
  room.connect(wet).connect(out);

  const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const n = noise.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = rand() * 2 - 1;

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
      p.connect(w).connect(room);
    }
    return g;
  }
  function tone(at, f, to, peak, attack, decay, { type = 'sine', ...o } = {}) {
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    if (to !== f) osc.frequency.exponentialRampToValueAtTime(to, at + attack + decay * 0.6);
    osc.connect(env(at, peak, attack, decay, o));
    osc.start(at);
    osc.stop(at + attack + decay * 1.6);
  }
  function air(at, type, f, to, q, peak, attack, decay, o) {
    const src = c.createBufferSource();
    const fl = c.createBiquadFilter();
    src.buffer = noise;
    src.loop = true;
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f, at);
    fl.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    src.connect(fl).connect(env(at, peak, attack, decay, o));
    src.start(at, rand());
    src.stop(at + attack + decay * 1.6);
  }
  /* A music-box tine: a clear note, a glassy partial that dies fast, and the pluck. */
  function tine(at, midi, v, pan = 0) {
    const f = hz(midi);
    tone(at, f, f, v, 0.003, 1.7, { send: 0.5, pan });
    tone(at, f * 1.002, f * 1.002, v * 0.35, 0.003, 1.3, { pan });
    tone(at, f * 3.01, f * 3.01, v * 0.16, 0.002, 0.45, { send: 0.3, pan });
    tone(at, f * 6.2, f * 6.2, v * 0.05, 0.001, 0.12, { pan });
  }
  /* A soft held chord, opening and closing like light. */
  function glow(at, notes, v, attack, hold, decay) {
    const fl = c.createBiquadFilter();
    const g = c.createGain();
    fl.type = 'lowpass';
    fl.frequency.setValueAtTime(320, at);
    fl.frequency.linearRampToValueAtTime(1900, at + attack);
    fl.frequency.setTargetAtTime(500, at + attack + hold, decay / 3);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + attack);
    g.gain.setTargetAtTime(0, at + attack + hold, decay / 4);
    fl.connect(g).connect(out);
    g.connect(room);
    for (const [i, midi] of notes.entries()) {
      for (const cents of [-5, 5]) {
        const osc = c.createOscillator();
        const side = c.createStereoPanner();
        side.pan.value = Math.sign(cents) * 0.6;
        osc.type = 'triangle';
        osc.frequency.value = hz(midi);
        osc.detune.value = cents + i;
        osc.connect(side).connect(fl);
        osc.start(at);
        osc.stop(at + attack + hold + decay * 1.5);
      }
    }
  }
  /* Paper: noise that flutters instead of hissing. */
  function paper(at, dur, v, f, pan) {
    for (let d = 0; d < dur; d += 0.018 + rand() * 0.035) {
      const swell = Math.sin((Math.PI * (d + 0.03)) / (dur + 0.06));
      const p = pan + (rand() - 0.5) * 0.3;
      const hue = f * (0.75 + rand() * 0.6);
      air(at + d, 'bandpass', hue, hue * 0.9, 0.9, v * swell * (0.5 + rand() * 0.5), 0.006, 0.06, {
        pan: p,
      });
    }
  }

  const B = Object.fromEntries(
    Object.entries(BEATS).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => t + s(x)) : t + s(v)])
  );

  /* Something inside knocks to be let out; a small bell in there rings along. */
  KNOCKS.forEach((ms, i) => {
    const at = t + s(ms);
    const pan = i % 2 ? 0.22 : -0.22;
    const v = 0.2 + i * 0.019;
    tone(at, 235 + (i % 2) * 45, 130, v, 0.002, 0.11, { pan, send: 0.15 });
    /* The wooden part of the knock, the part a phone speaker can play. */
    tone(at, 760 + (i % 2) * 110, 560, v * 0.6, 0.001, 0.06, { pan, send: 0.15 });
    air(at, 'bandpass', 1500, 800, 1.2, v * 1.3, 0.001, 0.045, { pan, send: 0.1 });
    if (i % 2) tine(at + 0.02, 86 + (i % 3) * 2, 0.018 + i * 0.003, -pan);
  });
  air(t + 0.35, 'bandpass', 380, 2600, 0.8, 0.05, 0.75, 0.12, { send: 0.4 });

  /* The lid: a cork, a soft thump, and light. */
  tone(B.pop, 465, 960, 0.3, 0.002, 0.085, { send: 0.3 });
  tone(B.pop + 0.008, 1130, 740, 0.145, 0.0015, 0.052, { send: 0.16 });
  tone(B.pop, 150, 62, 0.365, 0.004, 0.32);
  air(B.pop, 'bandpass', 1500, 4200, 0.7, 0.12, 0.012, 0.5, { send: 0.5 });
  glow(B.pop, [50, 57, 62, 66, 69], 0.046, 0.55, 0.75, 2.2);
  /* The sparks slow down as they climb, to ring with the envelope at the top of its flight. */
  [
    [0.06, 74],
    [0.12, 76],
    [0.18, 78],
    [0.25, 81],
    [0.33, 83],
    [0.43, 86],
    [0.56, 88],
    [0.73, 90],
    [0.93, 93],
  ].forEach(([d, m], i) => tine(B.pop + d, m, 0.085 - i * 0.005, -0.5 + i * 0.125));

  /* The letter climbs out. */
  air(B.rise, 'bandpass', 550, 1850, 1.15, 0.115, 0.72, 0.23, { send: 0.4 });

  /* The seal's heart: lub-dub, with enough middle in it for a phone speaker. */
  for (const at of B.heart) {
    for (const [d, f, v] of [
      [0, 88, 0.32],
      [0.2, 74, 0.235],
    ]) {
      tone(at + d, f, f * 0.6, v, 0.012, 0.24);
      tone(at + d, f * 6, f * 4.8, v * 0.55, 0.009, 0.13, { send: 0.1 });
    }
  }

  /* The seal gives, the paper opens, the letter slides out. */
  tone(B.unseal, 900, 500, 0.16, 0.001, 0.04, { send: 0.2 });
  air(B.unseal, 'bandpass', 2100, 900, 1.1, 0.25, 0.001, 0.036, { send: 0.1 });
  tone(B.unseal + 0.012, 520, 330, 0.12, 0.002, 0.055, { send: 0.1 });
  tine(B.unseal + 0.048, 81, 0.07, -0.15);
  tine(B.unseal + 0.12, 86, 0.08, 0.15);
  paper(B.flap, 0.3, 0.34, 2100, -0.1);
  air(B.slide, 'bandpass', 1150, 2200, 1.1, 0.165, 0.065, 0.85, { send: 0.15 });
  paper(B.slide, 0.78, 0.23, 2150, 0.1);

  /* A small tune carries the letter over and lands with the name. */
  glow(B.slide + 0.3, [55, 59, 62, 66], 0.036, 0.6, 0.28, 0.68);
  [
    [0.0, 74],
    [0.2, 78],
    [0.4, 81],
    [0.7, 83],
    [0.9, 81],
    [1.1, 78],
  ].forEach(([d, m], i) => tine(B.slide + 0.15 + d, m, 0.1 + i * 0.004, (i % 2 ? 1 : -1) * 0.18));
  /* Home: the tune's D comes first and loudest, the rest of the chord under it. */
  glow(B.read, [50, 57, 62, 66, 69, 74], 0.042, 0.14, 0.3, 1.35);
  [
    [74, 0.145],
    [62, 0.09],
    [78, 0.074],
    [81, 0.078],
    [86, 0.094],
  ].forEach(([m, v], i) => tine(B.read + i * 0.022, m, v, -0.12 + i * 0.06));
  /* The snap of the lid breaking free. Last, so the random paper above keeps its sound. */
  air(B.pop, 'bandpass', 2700, 1400, 0.85, 0.32, 0.0008, 0.046, { send: 0.1 });
  return out;
}
/* How long the last note needs, in seconds. */
export const LENGTH = s(BEATS.read) + 5;

/* Call inside the tap. Returns stop(), which fades it out; null if there is no audio. */
export function playChime() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const c = new Ctx();
  const out = score(c, c.currentTime + 0.03);
  const pause = onMotionChange((on) => (on ? c.resume() : c.suspend()).catch(() => {}));
  c.resume().catch(() => {});
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    pause();
    clearTimeout(end);
    out.gain.setTargetAtTime(0, c.currentTime, 0.12);
    setTimeout(() => c.close().catch(() => {}), 700);
  };
  /* Long enough that a pause in another tab does not cut the ending. */
  const end = setTimeout(stop, 120000);
  return stop;
}
