// The New Year's sound, synthesized locally (no recordings): the greeting's tune and the fireworks over
// the river. It only ever starts from the member's own tap; the first showing, which opens by
// itself, is silent. Every sound is scheduled from the picture's own beats and pauses with it
// when the tab is left.
import { motionTimeout, onMotionChange } from '../motion.js';
import { sequence } from './sky.js';
import { BEATS as B } from './skywriter.js';
import { midnight } from './midnight.js';
import { river, timbres } from './timbres.js';

const TUNE = { newYear: 'new', advance: 'auld' };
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
  let rand = sequence(7);
  const sounds = timbres();
  const out = c.createGain();
  const floor = c.createBiquadFilter();
  floor.type = 'highpass';
  floor.frequency.value = 36;
  floor.Q.value = -3;
  // A little makeup gain, then a soft knee to leave headroom even when
  // a member taps several shells in quick succession.
  const limit = c.createWaveShaper();
  limit.curve = Float32Array.from({ length: 2049 }, (_, i) => {
    const x = (i / 1024 - 1) * 1.07;
    return Math.abs(x) < 0.58
      ? x
      : Math.sign(x) * (0.58 + 0.18 * Math.tanh((Math.abs(x) - 0.58) / 0.18));
  });
  out.connect(floor).connect(limit).connect(c.destination);

  const space = c.createConvolver();
  space.normalize = false;
  space.buffer = river(c);
  const bank = c.createBiquadFilter();
  bank.frequency.value = 2300;
  bank.Q.value = -4;
  space.connect(bank).connect(out);

  const sends = new Map();
  function voice(at, level, pan, send, attack = 0, hold = 0, release = 0) {
    const g = c.createGain();
    const side = c.createStereoPanner();
    side.pan.value = pan;
    g.gain.setValueAtTime(attack ? 0 : level, at);
    if (attack) g.gain.linearRampToValueAtTime(level, at + attack);
    if (release) g.gain.setTargetAtTime(0, at + attack + hold, release / 5);
    g.connect(side).connect(out);
    if (!sends.has(send)) {
      const wet = c.createGain();
      wet.gain.value = send;
      wet.connect(space);
      sends.set(send, wet);
    }
    side.connect(sends.get(send));
    return g;
  }

  function strike(at, buffer, rate, dest, cutoff = 0) {
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    if (cutoff) {
      const filter = c.createBiquadFilter();
      filter.frequency.value = cutoff;
      filter.Q.value = -3;
      src.connect(filter).connect(dest);
    } else src.connect(dest);
    src.start(at);
  }

  function loop(buffer, at, dur, rate, dest, offset = 0) {
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.setValueAtTime(rate, at);
    src.connect(dest);
    src.start(at, offset);
    src.stop(at + dur);
    return src;
  }

  function air(at, dur, hz, level, pan, attack, release) {
    const fl = c.createBiquadFilter();
    fl.type = 'bandpass';
    fl.frequency.value = hz;
    fl.Q.value = 0.8;
    fl.connect(voice(at, level, pan, 0.2, attack, dur - attack, release));
    loop(sounds.air, at, dur + release * 1.5, 1, fl, rand());
  }

  /* Dampen the wires under a repeated note. Gentle doubling below gives the high
     melody some weight. Let the key position place it across the soundboard. */
  function tine(at, midi, v, pan = 0, damped = false) {
    const rate = (hz(midi) / hz(74)) * (0.999 + 0.002 * rand());
    const g = voice(at, v * 2.3, pan, 0.39, 0, 0.12, damped ? 0.1 : 0);
    strike(at, sounds.piano, rate, g, 2300 + v * 9000);
  }

  /* Two small groups bow the same notes from opposite sides. Each player comes
     in a little differently and has their own shallow vibrato and slow drift. */
  const wave = c.createPeriodicWave(
    new Float32Array(10),
    Float32Array.of(0, 1, 0.51, 0.32, 0.18, 0.09, 0.085, 0.045, 0.021, 0.015)
  );
  function chord(at, notes, v, attack, hold, decay) {
    const dur = attack + hold + decay * 1.3;
    for (const side of [-1, 1]) {
      const g = voice(at, v * 2, side * 0.56, 0.48, attack);
      g.gain.linearRampToValueAtTime(v * 2.48, at + attack + hold * (0.48 + 0.14 * side));
      g.gain.linearRampToValueAtTime(v * 2.1, at + attack + hold);
      g.gain.setTargetAtTime(0, at + attack + hold, decay / 5);
      for (const midi of notes) {
        const osc = c.createOscillator();
        osc.setPeriodicWave(wave);
        osc.frequency.value = hz(midi);
        const speed = 4.4 + rand();
        const phase = rand() * Math.PI * 2;
        const drift = Float32Array.from(
          { length: Math.ceil(dur * 40) },
          (_, i) =>
            side * 4 +
            3 * Math.sin(phase + i * 0.09) +
            5 * Math.sin(phase + (i * Math.PI * speed) / 20)
        );
        osc.detune.setValueCurveAtTime(drift, at, dur);
        osc.connect(g);
        osc.start(at + rand() * 0.025);
        osc.stop(at + dur);
      }
    }
    const bass = c.createOscillator();
    bass.setPeriodicWave(wave);
    bass.frequency.value = hz(notes[0] > 40 ? notes[0] - 12 : notes[0]);
    bass.connect(voice(at, v * 4.5, 0, 0.18, attack * 0.5, hold, decay));
    bass.start(at);
    bass.stop(at + dur);
  }

  function boom(at, v, pan = 0, far = false) {
    // At a distance the air takes out the crack, and the reflections nearly
    // catch up with the direct sound in level. The flash leads the report.
    const t = at + (far ? 0.115 : 0);
    const g = voice(t, v * (far ? 0.89 : 1.45), pan, far ? 0.82 : 0.48);
    const shell = sounds.shells[Math.floor(rand() * sounds.shells.length)];
    strike(t, shell, 0.88 + rand() * 0.28, g, far ? 610 : 0);
  }

  function lift(at, dur, v, pan = 0) {
    strike(at, sounds.mortar, 0.91 + rand() * 0.18, voice(at, v * 0.87, pan, 0.36));
    air(at + 0.035, dur * 0.29, 640, v * 1.12, pan, 0.085, dur * 0.84);
    air(at + 0.07, dur * 0.48, 1860, v * 0.34, pan, dur * 0.32, dur * 0.62);
  }

  function crackle(at, dur, v, pan = 0) {
    for (const side of [-1, 1]) {
      const g = voice(
        at,
        v * 1.65,
        Math.max(-1, Math.min(1, pan + side * 0.24)),
        0.26,
        0.009,
        dur * 0.23,
        dur
      );
      loop(sounds.stars, at, dur * 1.5, 0.74 + rand() * 0.35, g, rand() * 2);
    }
  }

  function burn(at, dur, v, pan = 0, to = v) {
    const g = voice(at, v * 0.38, pan, 0.16, 0.18);
    g.gain.linearRampToValueAtTime(to * 0.38, at + dur);
    g.gain.setTargetAtTime(0, at + dur, 0.12);
    const fl = c.createBiquadFilter();
    fl.type = 'highpass';
    fl.frequency.value = 2200;
    fl.connect(g);
    const src = loop(sounds.stars, at, dur + 0.85, 1.6, fl);
    src.playbackRate.linearRampToValueAtTime(1.15, at + dur);
    air(at, dur, 3200, v * 0.13, pan, 0.16, 0.6);
  }

  function night(at) {
    for (const side of [-1, 1]) {
      air(at, B.relight + 1, 410, 0.035, side * 0.77, 0.35, 3.1);
      const g = voice(at, 0.036, side * 0.85, 0.22, 0.5, B.relight, 3.8);
      loop(sounds.water, at, LENGTH, 0.88 + side * 0.15, g, rand() * 3);
    }
  }

  const play = (tune, at, beat, v) =>
    tune.forEach(([b, m], i) => {
      const [nb, nm] = tune[i + 1] ?? [];
      const again = nm === m && beat(nb) - beat(b) < 0.25;
      const anchor = i === 0 || nb === undefined || b % 4 === 1;
      const touch = anchor ? 1.08 : b % 1 ? 0.74 : 0.93;
      const time = at + beat(b) + (anchor ? 0 : (rand() - 0.4) * 0.026);
      tine(time, m, v * touch * (0.94 + 0.12 * rand()), (m - 76) * 0.022, again);
    });

  function mallet(at, midi, v, pan) {
    strike(at, sounds.santoor, hz(midi) / 440, voice(at, v, pan, 0.44));
  }

  /* A bamboo flute. The tongue and the rush of air lead the pitch. Let the
     vibrato develop only on held notes, then ease the breath off the end. */
  function flute(at, midi, dur, v) {
    const pitch = hz(midi);
    const attack = Math.min(0.055, dur * 0.26);
    const g = voice(at, v, -0.07, 0.36, attack);
    g.gain.linearRampToValueAtTime(v * 0.83, at + dur * 0.42);
    g.gain.linearRampToValueAtTime(v * 0.94, at + dur * 0.72);
    const release = Math.min(0.2, dur * 0.22);
    g.gain.setTargetAtTime(0, at + dur - release, release / 3);
    const osc = c.createOscillator();
    osc.setPeriodicWave(fluteWave);
    osc.frequency.value = pitch;
    const speed = 4.7 + rand() * 0.6;
    const bend = Float32Array.from({ length: Math.ceil((dur + 0.2) * 80) }, (_, i) => {
      const s = i / 80;
      return -16 * Math.exp(-s * 48) + Math.min(10, s * 22) * Math.sin(s * 2 * Math.PI * speed);
    });
    osc.detune.setValueCurveAtTime(bend, at, dur + 0.2);
    osc.connect(g);
    osc.start(at);
    osc.stop(at + dur + 0.2);
    air(at, dur * 0.9, pitch * 3.2, v * 0.21, -0.07, 0.018, 0.14);
  }
  const fluteWave = c.createPeriodicWave(
    new Float32Array(7),
    Float32Array.of(0, 1, 0.23, 0.115, 0.05, 0.024, 0.012)
  );

  function auld(t, eve) {
    const w = (B.done - B.write) / 13;
    play(WRITTEN, t + B.write, (b) => b * w, 0.12);
    [
      [1, [50, 57, 62, 66]],
      [5, [45, 57, 61, 67]],
      [9, [50, 57, 62, 66]],
    ].forEach(([b, notes]) => chord(t + B.write + b * w, notes, 0.02, 0.18, 2.6 * w, 0.8));
    /* The name is there. */
    chord(t + B.done, [43, 50, 59, 62, 67], eve ? 0.021 : 0.031, 0.1, 0.9, 1.6);
    [79, 86].forEach((m, i) => tine(t + B.done + 0.03 * (i + 1), m, 0.06, i ? 0.3 : -0.3));
    fireworks(t, eve);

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
    chord(t + B.relight, [38, 50, 57, 62, 66, 69], eve ? 0.023 : 0.028, 0.25, 1.1, 2);
    [86, 81, 90, 86, 93].forEach((m, i) =>
      tine(t + B.relight + 0.28 + i * 0.23, m, 0.045 - i * 0.005, -0.6 + i * 0.3)
    );
  }

  function fireworks(t, eve) {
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
      boom(t + B.done + d + 0.09, late ? v * 0.69 : v * 1.15, pan, v < 0.12);
      if (v > 0.12 && !late) crackle(t + B.done + d + 0.5, 0.74, v * 0.39, pan);
    });
  }

  return {
    out,
    boom,
    lift,
    crackle,
    burn,
    tine,
    chord,
    /* The whole greeting, from the moment the gift starts to open. */
    greeting(t, eve = false, tune = eve ? TUNE.advance : TUNE.newYear) {
      night(t);
      /* Something inside knocks to be let out, faster and faster. */
      [0.1, 0.38, 0.6, 0.77, 0.9, 1, 1.09, 1.17].forEach((d, i) => {
        const pan = i % 2 ? 0.22 : -0.22;
        const v = 0.15 + i * 0.016;
        strike(t + d, sounds.knock, 0.9 + rand() * 0.21, voice(t + d, v, pan, 0.17));
      });
      /* Paper tears, the lid tumbles free and the shell leaves the mortar. */
      air(t + B.pop - 0.065, 0.08, 2500, 0.18, -0.08, 0.045, 0.18);
      const lid = t + B.pop + 0.16;
      strike(lid, sounds.knock, 0.74, voice(lid, 0.17, 0.32, 0.26));
      strike(lid + 0.082, sounds.knock, 0.87, voice(lid + 0.082, 0.08, 0.38, 0.26));
      lift(t + B.pop, B.burst - B.pop, 0.26, -0.3);
      boom(t + B.burst, 0.32);
      crackle(t + B.burst + 0.12, 0.7, 0.11);

      /* The sparks write, and the tune is written with them. */
      burn(t + B.write - 0.2, B.done - B.write, 0.24, 0, 0.36);
      if (tune === 'new') {
        midnight(t, eve, { flute, mallet, chord, rand });
        // The original score has drawn 164 numbers from sequence(7) here.
        // Resume at its first salute to keep shell choices and pitches identical.
        rand = sequence(907853743);
        fireworks(t, eve);
      } else {
        auld(t, eve);
      }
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
