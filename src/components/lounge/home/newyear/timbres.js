// Small, reusable Web Audio buffers. Render the individual impacts and string partials once,
// so a whole shower of sparks or a piano note costs just one source during the show.
const RATE = 24000;
const TAU = 2 * Math.PI;
let seed = 47;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

/* A breath of filtered noise. The two poles take the edge off the treble. Compensate for
   the energy lost as the bandwidth narrows so we can also make chest-deep rumbles. */
function breath(data, at, hz, level, decay, rise = 0.001) {
  const start = Math.round(at * RATE);
  const end = Math.min(data.length, start + Math.ceil(decay * RATE * 6));
  const k = 1 - Math.exp((-TAU * hz) / RATE);
  const fade = Math.exp(-1 / (decay * RATE));
  let amp = level * Math.sqrt(12 / k);
  let low = 0;
  let body = 0;
  for (let i = start; i < end; i++) {
    low += k * (random() * 2 - 1 - low);
    body += k * (low - body);
    data[i] += body * amp * Math.min(1, (i - start) / (rise * RATE));
    amp *= fade;
  }
}

/* A fixed resonance, with its own decay time. */
function ring(data, hz, level, decay, attack = 0.003) {
  const fade = Math.exp(-1 / (decay * RATE));
  const step = (TAU * hz) / RATE;
  const a = 2 * Math.cos(step) * fade;
  const b = fade * fade;
  let prev = -level * Math.sin(step);
  let y = 0;
  const end = Math.min(data.length, decay * RATE * 7);
  for (let i = 0; i < end; i++) {
    data[i] += y * Math.min(1, i / (attack * RATE));
    const next = a * y - b * prev;
    prev = y;
    y = next;
  }
}

/* A felt hammer, the wooden board and three slightly unequal wires. The short, bright
   transverse vibration dies before the softer, longer ringing of the coupled strings. */
function piano(data) {
  const pitch = 587.33;
  breath(data, 0, 1250, 0.15, 0.014);
  ring(data, 186, 0.16, 0.032);
  ring(data, 318, 0.12, 0.044);
  ring(data, pitch / 2, 0.48, 0.46, 0.011);
  for (const [i, level] of [1, 0.49, 0.26, 0.12, 0.053, 0.03].entries()) {
    const n = i + 1;
    // Stiff strings put the upper partials a little sharp.
    const hz = pitch * n * Math.sqrt(1 + 0.00038 * (n * n - 1));
    ring(data, hz, level * 0.58, 0.28 / n, 0.004);
    ring(data, hz * 0.9991, level * 0.32, 0.72 / n, 0.008);
    ring(data, hz * 1.0014, level * 0.25, 0.57 / n, 0.006);
  }
}

/* Two santoor wires under one light mallet. Let the high partials scatter and
   die quickly, leaving a soft beating unison. Fixed modes keep the river's
   noise sequence independent of this instrument. */
function santoor(data) {
  ring(data, 284, 0.19, 0.024);
  ring(data, 1170, 0.12, 0.012, 0.001);
  for (const [i, level] of [1, 0.56, 0.32, 0.21, 0.13, 0.085, 0.042].entries()) {
    const n = i + 1;
    const f = 440 * n * Math.sqrt(1 + 0.00065 * (n * n - 1));
    ring(data, f * 0.9982, level * 0.52, 0.34 / n, 0.002);
    ring(data, f * 1.0025, level * 0.48, 0.45 / n, 0.004);
  }
}

/* A shock front and its negative pressure phase. Scattered arrivals hit the water and
   the banks at different times. Only the low end carries all the way down the river. */
function shell(data) {
  for (const delay of [0, 0.008, 0.023, 0.047]) {
    const start = delay ? Math.floor((delay + random() * 0.004) * RATE) : 0;
    const width = (0.0014 + random() * 0.001) * RATE;
    const level = 1.75 * Math.exp(-delay * 48);
    for (let j = 0; j < width * 8; j++) {
      const x = j / width;
      data[start + j] += level * Math.min(1, j / 3) * (1 - x) * Math.exp(-x);
    }
    breath(data, start / RATE, 4400, level * 0.27, 0.012, 0.00015);
  }
  breath(data, 0, 950, 0.68, 0.075);
  breath(data, 0.004, 175, 0.72, 0.15, 0.007);
  breath(data, 0.03, 76, 0.38, 0.43, 0.03);
  for (const at of [0.12, 0.29, 0.51, 0.76]) {
    breath(data, at + random() * 0.07, 415, 0.3 * Math.exp(-at * 3.4), 0.13, 0.015);
  }
}

function mortar(data) {
  breath(data, 0, 1050, 0.42, 0.024);
  breath(data, 0, 260, 0.66, 0.052);
  breath(data, 0.007, 110, 0.56, 0.1);
  ring(data, 94, 0.64, 0.038);
}

function knock(data) {
  breath(data, 0, 2300, 0.46, 0.009);
  breath(data, 0.009, 870, 0.28, 0.024);
  ring(data, 179, 0.65, 0.035);
  ring(data, 356, 0.43, 0.02);
  ring(data, 623, 0.34, 0.014);
}

/* Little clusters with gaps in between. Each spark has a bright edge, a darker
   aftershock and some neighbours arriving a few milliseconds either side. */
function stars(data) {
  for (let t = 0; t < data.length / RATE; t += 0.018 + random() ** 2 * 0.09) {
    const size = 0.28 + random() ** 2;
    for (let i = 0; i < 6; i++) {
      const at = t + random() ** 2 * 0.034;
      const v = size * (0.1 + random() ** 3);
      breath(data, at, 2400 + random() * 4200, v, 0.0018, 0.00012);
      breath(data, at + 0.001, 730, v * 0.6, 0.004, 0.0003);
    }
  }
}

function water(data) {
  for (let t = 0; t < data.length / RATE; t += 0.16 + random() * 0.57) {
    const size = 0.15 + random() * 0.5;
    breath(data, t, 640, size, 0.29, 0.12);
    for (let i = 0; i < 12; i++) {
      breath(
        data,
        t + random() * 0.32,
        1400 + random() * 2100,
        size * random() * 0.4,
        0.032,
        0.011
      );
    }
  }
}

/* Prepare one buffer per turn as soon as the New Year module loads. This needs
   no AudioContext or user activation. An immediate tap finishes any outstanding
   work synchronously, so it uses exactly the same instruments as a replay. */
const bank = { shells: [] };
function make(seconds, fill) {
  const buffer = new AudioBuffer({ length: RATE * seconds, sampleRate: RATE });
  const d = buffer.getChannelData(0);
  fill(d);
  for (let i = 0; i < 240; i++) d[d.length - 1 - i] *= i / 240;
  return buffer;
}
function* prepare() {
  bank.knock = make(0.22, knock);
  bank.mortar = make(0.65, mortar);
  yield;
  for (let i = 0; i < 3; i++) {
    bank.shells.push(make(2, shell));
    yield;
  }
  bank.stars = make(3, stars);
  yield;
  bank.air = make(2, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
  });
  yield;
  bank.piano = make(2.6, piano);
  yield;
  bank.water = make(4.7, water);
  yield;
  bank.santoor = make(2.1, santoor);
}
const jobs = prepare();
function warm() {
  if (!jobs.next().done) setTimeout(warm, 0);
}
if (typeof AudioBuffer !== 'undefined') setTimeout(warm, 0);
export function timbres() {
  while (!jobs.next().done) {
    /* Finish before scheduling an immediate tap. */
  }
  return bank;
}

/* Convolution needs the device's own sample rate. One stereo space for the whole show:
   the first reflections on the water, two more distant banks and their diffuse tails. */
let impulse;
export function river(c) {
  if (impulse?.sampleRate === c.sampleRate) return impulse;
  const rate = c.sampleRate;
  impulse = c.createBuffer(2, Math.ceil(rate * 1.55), rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (const [delay, level, decay] of [
      [0.021 + ch * 0.012, 0.84, 0.19],
      [0.194 + ch * 0.031, 0.58, 0.31],
      [0.461 - ch * 0.055, 0.4, 0.33],
    ]) {
      const start = Math.floor(delay * rate);
      // A sparse field of reflections, one random arrival per 0.25 ms.
      const gap = Math.round(rate / 4000);
      const fade = Math.exp(-gap / (rate * decay));
      let amp = level * Math.sqrt((2 * gap) / (rate * decay));
      d[start] += level * 0.28;
      for (let i = start; i < d.length - gap; i += gap) {
        d[i + Math.floor(random() * gap)] += random() < 0.5 ? -amp : amp;
        amp *= fade;
      }
    }
  }
  return impulse;
}
