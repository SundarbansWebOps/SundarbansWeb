// The sound of the New Year show, made on the spot (no files). Only ever started by a tap on
// the gift: the first showing opens by itself and stays silent. Every sound is scheduled from
// the show's own beats, and pauses with it when the tab is left.
import { onMotionChange } from '../motion.js';
import { BEATS as B } from './skywriter.js';

/* Call inside the tap. play() starts it; stop() fades it out. null if there is no audio. */
export function openChime() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const c = new Ctx();
  const out = c.createGain();
  const limit = c.createDynamicsCompressor();
  out.gain.value = 0.5;
  out.connect(limit).connect(c.destination);
  /* A soft echo off the far bank. */
  const echo = c.createDelay(1);
  const back = c.createGain();
  const wet = c.createGain();
  echo.delayTime.value = 0.31;
  back.gain.value = 0.36;
  wet.gain.value = 0.3;
  echo.connect(back).connect(echo);
  echo.connect(wet).connect(out);

  const unpause = onMotionChange((on) => (on ? c.resume() : c.suspend()).catch(() => {}));
  let stopped = false;

  const hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const crackle = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const h = hiss.getChannelData(0);
  const k = crackle.getChannelData(0);
  for (let i = 0, pop = 0; i < h.length; i++) {
    h[i] = Math.random() * 2 - 1;
    if (Math.random() < 0.0016) pop = 0.3 + Math.random() * 0.7;
    k[i] = h[i] * pop;
    pop *= 0.986;
  }

  function env(at, peak, attack, decay) {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(out);
    return g;
  }
  function tone(at, f, to, peak, attack, decay, send = false) {
    const o = c.createOscillator();
    const g = env(at, peak, attack, decay);
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    o.connect(g);
    if (send) g.connect(echo);
    o.start(at);
    o.stop(at + attack + decay + 0.05);
  }
  function air(at, buffer, type, f, to, peak, attack, decay) {
    const n = c.createBufferSource();
    const q = c.createBiquadFilter();
    n.buffer = buffer;
    n.loop = true;
    q.type = type;
    q.frequency.setValueAtTime(f, at);
    q.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    n.connect(q).connect(env(at, peak, attack, decay));
    n.start(at, Math.random());
    n.stop(at + attack + decay + 0.05);
  }
  /* A small bell. */
  const bell = (at, f, v) => {
    tone(at, f, f, v, 0.004, 1.5, true);
    tone(at, f * 2.76, f * 2.76, v * 0.28, 0.003, 0.6, true);
    tone(at, f * 5.4, f * 5.4, v * 0.1, 0.002, 0.25);
  };
  const boom = (at, v) => {
    tone(at, 92, 38, v, 0.006, 0.75);
    air(at, hiss, 'lowpass', 900, 130, v * 0.55, 0.004, 1.1);
    air(at + 0.12, crackle, 'highpass', 2600, 3800, v * 0.5, 0.1, 1);
  };

  return {
    play() {
      const t = c.currentTime + 0.05;
      /* The gift rattles, faster and faster. */
      [0.1, 0.38, 0.6, 0.77, 0.9, 1, 1.09, 1.17].forEach((d, i) =>
        tone(t + d, 210 + (i % 2) * 50, 120, 0.12 + i * 0.02, 0.002, 0.07)
      );
      tone(t + B.pop, 170, 55, 0.6, 0.004, 0.3);
      air(t + B.pop, hiss, 'bandpass', 900, 4200, 0.22, 0.05, B.burst - B.pop);
      tone(t + B.pop + 0.1, 520, 1500, 0.035, 0.3, B.burst - B.pop - 0.4);
      boom(t + B.burst, 0.75);
      /* The sparkler fizzes for as long as it writes. */
      const n = c.createBufferSource();
      const q = c.createBiquadFilter();
      const g = c.createGain();
      n.buffer = crackle;
      n.loop = true;
      q.type = 'highpass';
      q.frequency.value = 2400;
      g.gain.setValueAtTime(0.0001, t + B.write - 0.3);
      g.gain.exponentialRampToValueAtTime(0.32, t + B.write + 0.2);
      g.gain.setValueAtTime(0.32, t + B.name);
      g.gain.linearRampToValueAtTime(0.5, t + B.done - 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + B.done + 1);
      n.connect(q).connect(g).connect(out);
      n.start(t + B.write - 0.3);
      n.stop(t + B.done + 1.1);
      /* A music-box line climbs under the writing and lands with the name. */
      [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 987.77].forEach((f, i) =>
        bell(t + B.write + (i * (B.done - B.write)) / 8, f, 0.09 + i * 0.006)
      );
      [523.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(t + B.done + i * 0.05, f, 0.16));
      [0.25, 0.7, 0.95, 1.55, 2.1, 2.8].forEach((d, i) => boom(t + B.done + d, i % 2 ? 0.2 : 0.3));
      /* Golden snow: high, sparse, further and further apart. */
      const high = [2093, 1760, 1568, 1318.5, 1174.7, 1046.5, 880];
      for (let i = 0; i < 15; i++)
        bell(t + B.fall + 0.2 + i * 0.27 + i * i * 0.006, high[(i * 3) % 7], 0.05 - i * 0.002);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      unpause();
      out.gain.setTargetAtTime(0, c.currentTime, 0.18);
      setTimeout(() => c.close().catch(() => {}), 1200);
    },
  };
}
