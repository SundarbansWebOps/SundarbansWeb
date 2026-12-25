// Light in the New Year sky: sparks, burning lines and fireworks on one WebGL 2 canvas over
// Home's river. Used by the greeting (skywriter.js) and by the fireworks (rockets.js).
//
// Everything is worked out once, up front: each stroke segment and each spark carries the time
// it is born and how it moves, and the graphics chip places it for the time asked for. A frame
// is `draw(t)` with one number, so it costs the processor almost nothing, looks the same on a
// fast and a slow laptop, and any moment can be drawn on its own.
//
// One frame: the strokes and sparks into an HDR picture -> blurred copies of it (the glow) ->
// the canvas, with the same picture mirrored in the water under the horizon.
//
// Coordinates are the hero's CSS pixels with y down.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const GOLD = [1, 0.6, 0.17];
export const CREAM = [1, 0.88, 0.62];
export const PALETTE = [
  [1, 0.34, 0.24],
  [0.45, 0.52, 1],
  [0.95, 0.42, 0.72],
  [1, 0.66, 0.2],
];
const SEG = 12; /* floats per stroke segment */
const SPARK = 16; /* floats per spark, and per star */
const FALL = 1.6; /* how soon a falling star reaches its steady speed */
const TAIL = 16; /* pieces in a star's tail */

/* How big things are drawn on this hero. */
export const unit = ({ phone, hw }) => (phone ? 0.62 : clamp(hw / 1440, 0.8, 1.3));

/* A fixed sequence instead of Math.random, for a show that is the same every time. */
export function sequence(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* The time to draw for each frame. Frames reach the screen evenly but their code runs a little
   early or late; following that would make smooth flight tremble. */
export function steady() {
  let shown = null;
  let last = 0;
  let step = 0;
  return (now) => {
    const dt = now - last;
    last = now;
    if (shown === null || dt > 60 || dt <= 0) {
      step = 0;
      return (shown = now);
    }
    step = step ? step + (dt - step) * 0.08 : dt;
    shown += step;
    return (shown += (now - shown) * 0.06);
  };
}

/* Collects light to draw: spark, star, line, shed, fly, burst add to it; done() hands it over. */
export function sketch(u, rnd) {
  const segs = [];
  const sparks = [];
  const stars = [];

  const spark = (o) => {
    const c = o.color ?? GOLD;
    sparks.push(o.x, o.y, o.vx, o.vy, o.t, o.life, o.size, o.flake ? 1 : 0);
    sparks.push(c[0], c[1], c[2], o.glow ?? 1, o.drag ?? 3, o.g ?? 150 * u, rnd(), o.streak ?? 1);
  };

  /* A line drawn through [x, y, t] points. life 0 = it stays (a letter), else seconds until
     it has faded (the tail of a flying spark). */
  function line(points, { width, life = 0, heat = 1, release = () => 0 }) {
    let w = width;
    for (let i = 1; i < points.length; i++) {
      const [ax, ay, ta] = points[i - 1];
      const [bx, by, tb] = points[i];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      /* A pen's weight: strokes coming down are fuller than those going up. */
      const want = life ? width : width * (0.62 + 0.88 * clamp(((by - ay) / len) * 0.95 + 0.05));
      w += (want - w) * 0.2;
      segs.push(ax, ay, bx, by, ta, tb, w, life, release(ax, ay), rnd(), heat, 0);
    }
  }

  /* Needles thrown off by a spark as it moves along points. */
  function shed(points, { rate, speed, life, size, back = 0.12 }) {
    let owed = rnd();
    for (let i = 1; i < points.length; i++) {
      const [ax, ay, ta] = points[i - 1];
      const [bx, by, tb] = points[i];
      const dt = Math.max(1e-4, tb - ta);
      const pull = back * Math.min(1, (900 * u) / (Math.hypot(bx - ax, by - ay) / dt));
      for (owed += rate * dt; owed > 1; owed--) {
        const k = rnd();
        const a = rnd() * 6.2832;
        const v = speed * (0.25 + rnd() * rnd() * 1.1);
        spark({
          x: ax + (bx - ax) * k,
          y: ay + (by - ay) * k,
          vx: Math.cos(a) * v - ((bx - ax) / dt) * pull,
          vy: Math.sin(a) * v - ((by - ay) / dt) * pull,
          t: ta + dt * k,
          life: life * (0.4 + rnd() * 0.9),
          size: size * (0.7 + rnd() * 0.6),
          drag: 4.2,
          g: 260 * u,
          color: rnd() < 0.3 ? CREAM : GOLD,
        });
      }
    }
  }

  /* A spark's flight from one place to another, bowed to one side. */
  function fly(from, to, t0, t1, bow, { width = 2 * u, rate = 170, slow = 1 } = {}) {
    const n = 34;
    const mx = (from[0] + to[0]) / 2 - (to[1] - from[1]) * bow;
    const my = (from[1] + to[1]) / 2 + (to[0] - from[0]) * bow;
    const points = Array.from({ length: n + 1 }, (_, i) => {
      const k = i / n;
      const q = 1 - (1 - k) ** slow;
      const x = (1 - q) ** 2 * from[0] + 2 * q * (1 - q) * mx + q * q * to[0];
      const y = (1 - q) ** 2 * from[1] + 2 * q * (1 - q) * my + q * q * to[1];
      return [x, y, t0 + (t1 - t0) * k];
    });
    line(points, { width, life: 0.55 });
    shed(points, { rate, speed: 70 * u, life: 0.6, size: 1.15 * Math.sqrt(u) });
  }

  /* One star of a shell: it burns along a curve and drags a glowing tail of `trail` seconds.
     `reach` px is how far it has gone after `slow` seconds; air stops it less and less, so it
     never halts before it starts to fall. */
  function star(o) {
    const c = o.color ?? GOLD;
    const drag = o.drag ?? 4;
    const v = (o.reach * drag) / Math.log(1 + drag * (o.slow ?? 1.2));
    const vx = o.dx * v;
    const vy = o.dy * v;
    const g = o.g ?? 100 * u;
    stars.push(o.x, o.y, vx, vy, o.t, o.life, o.size, rnd());
    stars.push(c[0], c[1], c[2], o.glow ?? 1, drag, g, o.trail ?? 0.4, o.glitter ?? 0.25);
    /* Where it is after `a` seconds: the same sum as in STAR_VS. */
    return (a) => {
      const q = Math.log(1 + drag * a) / drag;
      return [o.x + vx * q, o.y + vy * q + (g * (a - (1 - Math.exp(-FALL * a)) / FALL)) / FALL];
    };
  }

  /* A burst: stars thrown out evenly over a ball, with a short flash at its heart. */
  function burst(x, y, t, { n, reach, color, life = 1.6, size = 1.5, inner = 0, ...o }) {
    for (let i = 0; i < n; i++) {
      const z = rnd() * 2 - 1;
      const a = rnd() * 6.2832;
      const flat = Math.sqrt(1 - z * z);
      star({
        ...o,
        x,
        y,
        dx: Math.cos(a) * flat,
        dy: z,
        reach: reach * (inner + (1 - inner) * (0.86 + rnd() * 0.2)),
        t: t + rnd() * 0.03,
        life: life * (0.75 + rnd() * 0.5),
        size: size * Math.sqrt(u) * (0.8 + rnd() * 0.4),
        color: rnd() < 0.12 ? CREAM : color,
      });
    }
  }
  function flash(x, y, t, size) {
    spark({ x, y, vx: 0, vy: 0, t, life: 0.3, size, color: CREAM, g: 0, glow: 0.7 });
  }

  const done = () => ({
    segs: new Float32Array(segs),
    sparks: new Float32Array(sparks),
    stars: new Float32Array(stars),
  });
  return { spark, star, flash, line, shed, fly, burst, done };
}

/* ---------- Shaders ---------- */

const HEAD = `#version 300 es
precision highp float;
uniform vec2 uSize;   // hero, CSS px
uniform float uT;     // seconds
uniform float uCam;   // how far the world has slid down, px
uniform float uPx;    // CSS px per picture pixel
`;

/* A capsule (a line with round ends) from A to B, as a quad just big enough for it. */
const CAPSULE = `
out vec2 vP; flat out vec2 vA; flat out vec2 vB; flat out float vW;
void capsule(vec2 a, vec2 b, float w) {
  float pad = w + uPx * 1.5;
  vec2 d = b - a; float len = length(d);
  vec2 dir = len > 1e-3 ? d / len : vec2(1.0, 0.0);
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec2 p = (a + b) * 0.5 + dir * c.x * (len * 0.5 + pad) + vec2(-dir.y, dir.x) * c.y * pad;
  vP = p; vA = a; vB = b; vW = w;
  vec2 n = (p + vec2(0.0, uCam)) / uSize * 2.0 - 1.0;
  gl_Position = vec4(n.x, -n.y, 0.0, 1.0);
}
void gone() { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); }
`;
const INK = `
in vec2 vP; flat in vec2 vA; flat in vec2 vB; flat in float vW;
out vec4 outColor;
/* x: distance from the line's middle, 0 to 1 at its edge; y: cover; z: how far along */
vec3 ink() {
  vec2 ab = vB - vA; float l = dot(ab, ab);
  float h = l > 1e-6 ? clamp(dot(vP - vA, ab) / l, 0.0, 1.0) : 0.0;
  float d = length(vP - vA - ab * h);
  float aa = uPx * 0.75;
  return vec3(d / max(vW, 1e-3), 1.0 - smoothstep(vW - aa, vW + aa, d), h);
}
`;

const LINE_VS = `${HEAD}
layout(location=0) in vec4 aLine;   // a.xy, b.xy
layout(location=1) in vec4 aTime;   // born a, born b, width, life
layout(location=2) in vec4 aMore;   // release, seed, heat, -
${CAPSULE}
flat out vec4 vTime; flat out vec4 vMore;
void main() {
  float end = aTime.w > 0.0 ? aTime.y + aTime.w * 3.0 : aMore.x + 1.0;
  vTime = aTime; vMore = aMore;
  vA = vec2(0.0); vB = vec2(0.0); vW = 0.0; vP = vec2(0.0);
  if (uT < aTime.x || uT > end) { gone(); return; }
  float age = uT - aTime.x;
  /* White-hot where the spark has just been, so wider there. */
  float hot = exp(-age * 9.0);
  capsule(aLine.xy, aLine.zw, max(aTime.z * (1.0 + hot * 0.9), uPx * 0.7));
}`;

const LINE_FS = `${HEAD}${INK}
flat in vec4 vTime; flat in vec4 vMore;
uniform vec2 uGleam;   // x of the gleam passing over the words, its strength
const vec3 GOLD = vec3(1.0, 0.5, 0.1);
const vec3 CREAM = vec3(1.0, 0.8, 0.46);
void main() {
  vec3 k = ink();
  float age = uT - mix(vTime.x, vTime.y, k.z);
  if (age < 0.0 || k.y <= 0.0) discard;
  float mid = 1.0 - smoothstep(0.0, 1.0, k.x);
  vec3 body = mix(GOLD, CREAM, mid * mid * 0.8) * (0.4 + 0.72 * mid);
  float heat = vMore.z * (exp(-age * 13.0) * 4.0 + exp(-age * 2.6) * 0.6);
  float power;
  if (vTime.w > 0.0) {
    power = exp(-age * 5.0 / vTime.w) * 0.8;
    heat *= 0.8;
  } else {
    /* Embers breathe: two slow waves out of step, a different pair for each bit of line. */
    float s = vMore.y * 6.2832;
    power = 0.86 + 0.16 * sin(uT * 2.3 + vP.x * 0.03 + vP.y * 0.02) + 0.12 * sin(uT * 7.3 + s);
    /* Burning grains: a few bits of the line flare at any moment. */
    power += 1.5 * pow(0.5 + 0.5 * sin(uT * (3.0 + 5.0 * vMore.y) + s * 9.0), 22.0);
    power += uGleam.y * exp(-pow((vP.x + vP.y * 0.4 - uGleam.x) / 58.0, 2.0));
    float go = smoothstep(vMore.x, vMore.x + 0.7, uT);
    /* It flares as it lets go. */
    power *= (1.0 - go) * (1.0 + 0.9 * smoothstep(vMore.x - 0.25, vMore.x, uT));
    heat *= 1.0 - go;
  }
  outColor = vec4((body * power + vec3(1.0, 0.8, 0.5) * heat) * k.y, 1.0);
}`;

const SPARK_VS = `${HEAD}
layout(location=0) in vec4 aMove;   // origin, velocity
layout(location=1) in vec4 aTime;   // born, life (a flake: when it lets go), size, flake
layout(location=2) in vec4 aColor;  // rgb, glow
layout(location=3) in vec4 aAir;    // drag, gravity (a flake: the water it lands on), seed, streak
${CAPSULE}
flat out vec3 vColor;
vec2 thrown(float a) {
  float k = aAir.x, q = (1.0 - exp(-k * a)) / k;
  return aMove.xy + aMove.zw * q + vec2(0.0, aAir.y * (a - q) / k);
}
void main() {
  float age = uT - aTime.x, seed = aAir.z;
  vColor = vec3(0.0); vA = vec2(0.0); vB = vec2(0.0); vW = 0.0; vP = vec2(0.0);
  if (age < 0.0) { gone(); return; }
  if (aTime.w > 0.5) {
    float f = uT - aTime.y;
    float tw = pow(0.5 + 0.5 * sin(uT * (2.5 + 4.5 * seed) + seed * 90.0), 6.0);
    vec2 p = aMove.xy; float power = tw * 1.5 * min(1.0, age * 2.0), size = aTime.z;
    if (f > 0.0) {
      float soft = (1.0 - exp(-1.7 * f)) / 1.7;
      p.y += aMove.w * (f - soft);
      p.x += aMove.z * f + sin(f * (1.1 + seed * 1.4) + seed * 40.0) * 13.0 * (f - soft) / (f + 0.6);
      power = mix(power, 0.75 + 0.9 * tw, min(1.0, f * 3.0));
      /* On the water it spreads to a glint and goes out. */
      float wet = (p.y - aAir.y) / 26.0;
      if (wet > 1.0) { gone(); return; }
      if (wet > 0.0) {
        p.y = aAir.y; power *= (1.0 - wet) * 1.3;
        vColor = aColor.rgb * power;
        capsule(p - vec2(size * 5.0 * wet, 0.0), p + vec2(size * 5.0 * wet, 0.0), max(size * 0.6, uPx * 0.7));
        return;
      }
    }
    if (power < 0.02) { gone(); return; }
    vColor = aColor.rgb * power;
    capsule(p, p + vec2(0.0, 0.5), max(size, uPx * 0.7));
    return;
  }
  float life = age / aTime.y;
  if (life > 1.0) { gone(); return; }
  vec2 b = thrown(age), a = thrown(max(0.0, age - (0.022 + 0.02 * age) * aAir.w));
  /* It cools: white-hot, its own colour, a dull ember. */
  float fade = pow(1.0 - life, 1.3);
  /* Its shimmer is a slow wave, never on and off: that reads as a stutter. */
  fade *= 1.0 + 0.3 * sin(uT * (5.0 + 6.0 * seed) + seed * 57.0) * smoothstep(0.3, 0.6, life);
  vec3 c = mix(aColor.rgb, vec3(1.0, 0.93, 0.8), exp(-life * 9.0));
  c *= mix(vec3(1.0), vec3(1.0, 0.62, 0.45), smoothstep(0.4, 1.0, life));
  /* A burst's sparks share one spot at first: they brighten as they part, not as one flash. */
  float part = aAir.w > 2.0 ? min(1.0, 0.03 + age * 4.5) : 1.0;
  vColor = c * fade * 2.1 * aColor.w * part;
  capsule(a, b, max(aTime.z * (0.55 + 0.45 * (1.0 - life)), uPx * 0.7));
}`;
const SPARK_FS = `${HEAD}${INK}
flat in vec3 vColor;
void main() {
  vec3 k = ink();
  outColor = vec4(vColor * k.y * (1.0 - 0.35 * k.x), 1.0);
}`;

/* A star and its tail: one ribbon laid along the path it has just flown, so the tail bends as
   the star slows and falls. */
const STAR_VS = `${HEAD}
layout(location=0) in vec4 aMove;   // origin, velocity
layout(location=1) in vec4 aTime;   // born, life, size, seed
layout(location=2) in vec4 aColor;  // rgb, glow
layout(location=3) in vec4 aAir;    // drag, gravity, tail in seconds, glitter
uniform float uGround;              // the far bank: stars go out as they come down to it
out vec3 vColor; out float vSide;
const float FALL = ${FALL.toFixed(1)};
vec2 flown(float a) {
  float q = log(1.0 + aAir.x * a) / aAir.x;
  return aMove.xy + aMove.zw * q + vec2(0.0, aAir.y * (a - (1.0 - exp(-FALL * a)) / FALL) / FALL);
}
void main() {
  float age = uT - aTime.x, life = age / aTime.y, seed = aTime.w;
  vColor = vec3(0.0); vSide = 0.0;
  if (age <= 0.0 || life >= 1.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  int i = gl_VertexID >> 1;
  float s = max(0.0, float(i - 1) / float(${TAIL - 1}));
  vSide = float(gl_VertexID & 1) * 2.0 - 1.0;
  /* The tail shortens again as the star burns out. */
  float tail = aAir.z * (1.0 - 0.45 * life);
  float a = max(0.0, age - tail * s);
  vec2 p = flown(a), d = flown(a + 0.012) - flown(max(0.0, a - 0.012));
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(0.0, 1.0);
  float w = max(aTime.z * mix(1.0, 0.4, s) * (1.0 - 0.35 * life), uPx * 0.75);
  /* The first piece rounds off the head. */
  if (i == 0) p += dir * w * 1.6;

  /* Dimmer while the stars are still packed together, or a shell opens as a white ball. */
  float burn = mix(0.3, 1.0, smoothstep(0.03, 0.45, age)) * (1.0 - smoothstep(0.45, 1.0, life)) * (1.0 - 0.3 * life);
  float along = i == 0 ? 0.0 : pow(1.0 - s, 1.5);
  vec3 c = mix(aColor.rgb, vec3(1.0, 0.95, 0.85), (0.45 * exp(-age * 4.0) + 0.16) * (1.0 - s));
  c *= mix(vec3(1.0), vec3(1.0, 0.6, 0.38), max(smoothstep(0.45, 1.0, life), s * 0.7));
  float glint = sin(uT * (4.0 + 5.0 * seed) + seed * 80.0) * sin(uT * (2.3 + 3.0 * seed) + seed * 31.0);
  burn *= 1.0 + aAir.w * glint * smoothstep(0.15, 0.5, life);
  if (aMove.y < uGround - 30.0) burn *= 1.0 - smoothstep(uGround - 46.0, uGround + 4.0, p.y);
  vColor = c * burn * along * aColor.w * 2.3;
  p += vec2(-dir.y, dir.x) * vSide * w * 1.9;
  vec2 n = (p + vec2(0.0, uCam)) / uSize * 2.0 - 1.0;
  gl_Position = vec4(n.x, -n.y, 0.0, 1.0);
}`;
const STAR_FS = `${HEAD}
in vec3 vColor; in float vSide; out vec4 outColor;
void main() {
  outColor = vec4(vColor * (exp(-vSide * vSide * 4.2) - 0.015), 1.0);
}`;

const FULL_VS = `#version 300 es
out vec2 vUv;
void main() {
  vUv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`;
const FULL_HEAD = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uTex; uniform vec2 uTexel;
`;
/* The blur: half the size each time on the way down, a round tent on the way back up. */
const DOWN_FS = `${FULL_HEAD}
void main() {
  vec3 c = texture(uTex, vUv).rgb * 4.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0;
    c += texture(uTex, vUv + o * uTexel).rgb;
  }
  outColor = vec4(c / 8.0, 1.0);
}`;
const UP_FS = `${FULL_HEAD}
uniform float uGain;
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0;
    c += texture(uTex, vUv + o * uTexel).rgb * 2.0;
    vec2 q = i < 2 ? vec2(o.x, 0.0) : vec2(0.0, o.x);
    c += texture(uTex, vUv + q * uTexel * 2.0).rgb;
  }
  outColor = vec4(c / 12.0 * uGain, 1.0);
}`;
const FINAL_FS = `${FULL_HEAD}
uniform sampler2D uGlow; uniform vec2 uSize; uniform float uT, uBank, uOut;
vec3 light(vec2 p) {
  vec2 q = vec2(p.x, uSize.y - p.y) / uSize;
  return texture(uTex, q).rgb + texture(uGlow, q).rgb;
}
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  vec3 c = light(p);
  float d = p.y - uBank;
  if (d > 0.0) {
    /* The river: the sky upside down, drawn out sideways by the ripples and cut into bands. */
    float deep = uSize.y - uBank, n = d / deep;
    float squeeze = max(1.15, uBank / deep * 0.92);
    float wob = sin(d * 0.33 - uT * 2.1 + p.x * 0.011) + 0.6 * sin(d * 0.81 + uT * 3.0 - p.x * 0.023);
    vec2 m = vec2(p.x + wob * (1.0 + 6.0 * n), uBank - d * squeeze + wob * 1.5);
    vec3 r = vec3(0.0);
    for (int i = -2; i <= 2; i++) r += light(m + vec2(float(i) * (1.0 + 3.0 * n), float(i) * 1.7));
    float band = 0.62 + 0.38 * sin(d * (0.62 - 0.25 * n) + 1.3 * sin(p.x * 0.017 + uT * 0.9) - uT * 1.2);
    c += r / 5.0 * vec3(0.9, 0.78, 0.7) * band * 0.95 * smoothstep(0.0, 8.0, d) * (1.0 - 0.6 * n);
  }
  c = 1.0 - exp(-c * 1.25);
  c += (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  c = max(c, 0.0) * uOut;
  /* Premultiplied with little cover: light added over the painting behind the canvas. */
  outColor = vec4(c, max(c.r, max(c.g, c.b)) * 0.45);
}`;

/* ---------- The engine ---------- */

const LEVELS = 6;
const MAX_PIXELS = 2.6e6;

/* null when this browser cannot run it. */
export function createSky(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;
  const hdr = !!(
    gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
  );

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = [
        gl.getProgramInfoLog(p),
        ...gl.getAttachedShaders(p).map((x) => gl.getShaderInfoLog(x)),
      ];
      throw new Error(`New Year sky: ${log.join(' ')}`);
    }
    const at = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const { name } = gl.getActiveUniform(p, i);
      at[name] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  }
  const lineP = program(LINE_VS, LINE_FS);
  const sparkP = program(SPARK_VS, SPARK_FS);
  const starP = program(STAR_VS, STAR_FS);
  const downP = program(FULL_VS, DOWN_FS);
  const upP = program(FULL_VS, UP_FS);
  const finalP = program(FULL_VS, FINAL_FS);

  const none = gl.createVertexArray();
  function instances(floats) {
    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < floats / 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, floats * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    return { vao, buf, count: 0 };
  }
  const lines = instances(SEG);
  const sparks = instances(SPARK);
  const stars = instances(SPARK);

  let scene;
  let targets = [];
  let scale = 1;

  function target(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }

  function size() {
    const css = scene.hw * scene.hh;
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / css)) * scale;
    let w = Math.max(2, Math.round(scene.hw * dpr));
    let h = Math.max(2, Math.round(scene.hh * dpr));
    canvas.width = w;
    canvas.height = h;
    for (const t of targets) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fb);
    }
    targets = [target(w, h)];
    for (let i = 0; i < LEVELS; i++) {
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      targets.push(target(w, h));
    }
  }

  /* The hero this light falls on: { hw, hh, hz, phone }. */
  function setScene(next) {
    scene = next;
    size();
  }
  /* What is in the sky: { segs, sparks, stars } from sketch(). */
  function load(light) {
    for (const [set, data, n] of [
      [lines, light.segs, SEG],
      [sparks, light.sparks, SPARK],
      [stars, light.stars, SPARK],
    ]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, set.buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      set.count = data.length / n;
    }
  }

  function pass(prog, from, to) {
    gl.useProgram(prog.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fb ?? null);
    gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.tex);
    gl.uniform1i(prog.at.uTex, 0);
    if (prog.at.uTexel) gl.uniform2f(prog.at.uTexel, 1 / from.w, 1 / from.h);
  }
  const full = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  /* Draw the sky at `t` seconds: `cam` px looked up, a `gleam` [x, strength] passing over the
     lines, and `out` fades the whole picture. */
  function draw(t, { cam = 0, gleam = [0, 0], out = 1 } = {}) {
    if (gl.isContextLost()) return;
    const [main] = targets;

    gl.bindFramebuffer(gl.FRAMEBUFFER, main.fb);
    gl.viewport(0, 0, main.w, main.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    for (const [prog, set, mode, corners] of [
      /* Strokes keep the brightest value, so joints and crossings never double up. */
      [lineP, lines, gl.MAX, 4],
      /* Tails too: where a shell opens they all cross, and would add up to a white ball. */
      [starP, stars, gl.MAX, TAIL * 2 + 2],
      [sparkP, sparks, gl.FUNC_ADD, 4],
    ]) {
      gl.useProgram(prog.p);
      gl.uniform2f(prog.at.uSize, scene.hw, scene.hh);
      gl.uniform1f(prog.at.uT, t);
      gl.uniform1f(prog.at.uCam, cam);
      gl.uniform1f(prog.at.uPx, scene.hw / main.w);
      if (prog.at.uGround) gl.uniform1f(prog.at.uGround, scene.hz);
      if (prog.at.uGleam) gl.uniform2f(prog.at.uGleam, ...gleam);
      gl.blendEquation(mode);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(set.vao);
      if (set.count) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, corners, set.count);
    }

    gl.bindVertexArray(none);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    for (let i = 1; i <= LEVELS; i++) {
      pass(downP, targets[i - 1], targets[i]);
      full();
    }
    gl.enable(gl.BLEND);
    for (let i = LEVELS; i > 1; i--) {
      pass(upP, targets[i], targets[i - 1]);
      gl.uniform1f(upP.at.uGain, scene.phone ? 0.74 : 0.86);
      full();
    }
    gl.disable(gl.BLEND);

    pass(finalP, main, null);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, targets[1].tex);
    gl.uniform1i(finalP.at.uGlow, 1);
    gl.uniform2f(finalP.at.uSize, scene.hw, scene.hh);
    gl.uniform1f(finalP.at.uT, t);
    gl.uniform1f(finalP.at.uBank, scene.hz + 8 + cam);
    gl.uniform1f(finalP.at.uOut, out);
    full();
  }

  return {
    draw,
    load,
    setScene,
    /* A slow machine draws fewer pixels rather than fewer frames. */
    ease() {
      if (scale < 0.5) return;
      scale *= 0.72;
      size();
    },
    lost: () => gl.isContextLost(),
    destroy: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
