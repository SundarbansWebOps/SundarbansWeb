// The New Year sky: a spark leaves the gift, bursts, and its sparks write "Happy New Year" and
// the member's name across the night, then the letters fall as golden snow (NewYearLayer.vue).
// The light itself: sky.js. "World" y is where a thing is painted on
// the scene; the scene (and the world with it) slides down by lookUp(t) * tilt as we look up,
// so the extra night sky is at negative y.
import { CREAM, GOLD, PALETTE, clamp, createSky, sequence, sketch, unit } from './sky.js';
import { canWrite, traceText, writeText } from './script.js';

/* The beats, in seconds from the moment the gift starts to open. */
export const BEATS = {
  pop: 1.25 /* the lid flies off and the spark leaves */,
  burst: 2.6,
  write: 3.3 /* the greeting */,
  name: 5.9,
  done: 8.1 /* the name is written; it can be read until… */,
  fall: 12.2,
  relight: 14.4 /* the first golden snow is on the water */,
  end: 17.8,
};

const ease = (a, b, t) => {
  const k = clamp((t - a) / (b - a));
  return k * k * k * (k * (6 * k - 15) + 10);
};
/* How far the view has turned up to the sky: 0 (the river) to 1. */
export const lookUp = (t) => ease(1.5, 3.3, t) - ease(12.9, 16.2, t);

/* ---------- Composition: where the words sit ---------- */

const measure = (text) => (canWrite(text) ? writeText(text) : traceText(text));

/* The words in world pixels: [{ strokes, own, size }]. `scene` is
   { hw, hh, hz, ph, tilt, phone, year, eve, name }; `eve` is the gift opened in advance. */
export function compose(scene) {
  const { hw, ph, tilt, phone, year, eve, name } = scene;
  const lines = eve
    ? phone
      ? ['Happy New Year', 'in advance']
      : ['Happy New Year in advance']
    : phone
      ? ['Happy New', `Year ${year}`]
      : [`Happy New Year ${year}`];
  if (name) lines.push(name);
  /* The clear sky: from under the nav to the tops of the palms. */
  const top = -tilt + (phone ? 22 : 44);
  const bottom = ph * 0.19 - (phone ? 26 : 30);
  const widest = (own) => (phone ? hw - 40 : Math.min(hw * (own ? 0.7 : 0.78), own ? 1080 : 1240));
  const set = lines.map((text, i) => {
    const own = name && i === lines.length - 1;
    const ink = measure(text);
    const cap = phone ? (own ? 180 : 128) : own ? 300 : 186;
    return { text, own, ink, size: Math.min(cap, widest(own) / (ink.right - ink.left)) };
  });
  /* The greeting is one hand: its lines share a size. */
  const shared = Math.min(...set.filter((l) => !l.own).map((l) => l.size));
  for (const l of set) if (!l.own) l.size = shared;
  /* Lines nest: ascenders of one reach a little into the descenders of the line above. */
  let y = 0;
  set.forEach((l, i) => {
    const above = set[i - 1];
    l.base = above
      ? y + Math.max(0, above.ink.bottom) * above.size * 0.82 - l.ink.top * l.size
      : -l.ink.top * l.size;
    y = l.base;
  });
  const last = set.at(-1);
  const tall = last.base + last.ink.bottom * last.size;
  const k = Math.min(1, (bottom - top) / tall);
  const y0 = top + (bottom - top - tall * k) / 2;
  return set.flatMap((l) => {
    const size = l.size * k;
    const x0 = hw / 2 - ((l.ink.left + l.ink.right) / 2) * size;
    const base = y0 + l.base * k;
    const place = (s) => s.map(([x, v]) => [x0 + x * size, base + v * size]);
    /* The greeting's words are written by as many sparks at once; the name ("from Riya", "K. R.
       Arjun") by one, start to end. */
    const whole = l.own || !canWrite(l.text);
    const words = [];
    let at = 0;
    for (const word of whole ? [l.text] : l.text.split(' ')) {
      const n = whole ? l.ink.strokes.length : writeText(word).strokes.length;
      words.push({
        strokes: l.ink.strokes.slice(at, at + n).map(place),
        own: l.own,
        size,
      });
      at += n;
    }
    return words;
  });
}

/* ---------- The score: every stroke segment and spark, with its times ---------- */

function score(scene) {
  const { hw, hh, hz, tilt, phone, gift } = scene;
  const u = unit(scene);
  const rnd = sequence(20270101);
  const B = BEATS;
  const { spark, line, shed, fly, burst, done } = sketch(u, rnd);

  /* ---- The spark's climb and burst ---- */
  const words = compose(scene);
  const skyTop = -tilt;
  const skyLow = scene.ph * 0.19;
  const heart = [hw / 2, skyTop + (skyLow - skyTop) * 0.5];
  /* Out of the box: a fountain, then the one spark that keeps going. */
  for (let i = 0; i < 90; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 1.1;
    const v = (260 + rnd() * 420) * u;
    spark({
      x: gift.x + (rnd() - 0.5) * gift.w * 0.6,
      y: gift.y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      t: B.pop + rnd() * rnd() * 0.7,
      life: 0.5 + rnd() * 0.7,
      size: 1.4 * Math.sqrt(u),
      drag: 2.6,
      g: 420 * u,
      color: rnd() < 0.4 ? CREAM : GOLD,
    });
  }
  fly([gift.x, gift.y], heart, B.pop, B.burst, phone ? 0.1 : -0.12, {
    width: 3 * u,
    rate: 420,
    slow: 1.7,
  });
  burst(...heart, B.burst, { n: 200, reach: 190 * u, color: GOLD, life: 1.25, size: 1.7 });
  burst(...heart, B.burst, { n: 60, reach: 90 * u, color: CREAM, life: 0.8, size: 1.5 });

  /* ---- The writing ---- */
  const release = (x, y) =>
    B.fall +
    0.75 * (0.5 + 0.5 * Math.sin(x * 0.012 * (1 / u) + y * 0.031)) +
    0.75 * clamp(x / hw) +
    rnd() * 0.35;

  /* One word along its strokes between t0 and t1; between strokes the pen hops. */
  function write(word, t0, t1) {
    const step = (word.own ? 5.5 : 4.5) * u;
    const parts = [];
    let total = 0;
    let end = null;
    for (const stroke of word.strokes) {
      const hop = end ? Math.hypot(stroke[0][0] - end[0], stroke[0][1] - end[1]) * 0.25 : 0;
      total += hop;
      const points = [[...stroke[0], total]];
      let left = step;
      for (let i = 1; i < stroke.length; i++) {
        let [ax, ay] = stroke[i - 1];
        const [bx, by] = stroke[i];
        let len = Math.hypot(bx - ax, by - ay);
        while (len >= left) {
          const k = left / len;
          ax += (bx - ax) * k;
          ay += (by - ay) * k;
          len -= left;
          total += left;
          points.push([ax, ay, total]);
          left = step;
        }
        left -= len;
      }
      end = stroke.at(-1);
      total += step - left;
      points.push([...end, total]);
      parts.push(points);
    }
    /* The pen settles in and slows to finish. */
    const at = (d) => {
      const k = d / total;
      return t0 + (t1 - t0) * (0.82 * k + 0.18 * (1 - Math.cos(Math.PI * k)) * 0.5);
    };
    for (const points of parts) {
      for (const p of points) p[2] = at(p[2]);
      const width = (word.own ? 2.5 : 1.95) * u ** 0.75;
      line(points, { width, release });
      shed(points, {
        rate: word.own ? 620 : 300,
        speed: (word.own ? 210 : 160) * u,
        life: 0.62,
        size: 1.15 * Math.sqrt(u),
      });
      /* Gold dust on the stroke: it glitters there, then falls as snow. */
      for (const [x, y, t] of points) {
        if (rnd() > 0.86) continue;
        const near = rnd() ** 3;
        spark({
          flake: true,
          x: x + (rnd() - 0.5) * 5 * u,
          y: y + (rnd() - 0.5) * 5 * u,
          vx: (rnd() - 0.42) * 26 * u,
          vy: (96 + 105 * near + rnd() * 40) * (phone ? 0.86 : u),
          t,
          life: release(x, y),
          size: (0.95 + near * 1.5) * u ** 0.6,
          color: rnd() < 0.35 ? CREAM : GOLD,
          /* Where it meets the water: far flakes by the bank, near ones closer to us. */
          g: hz + 10 + (hh - hz) * (0.03 + 0.72 * near + rnd() * 0.12),
        });
      }
    }
  }

  const first = (w) => w.strokes[0][0];
  const last = (w) => w.strokes.at(-1).at(-1);
  const greeting = words.filter((w) => !w.own);
  const own = words.find((w) => w.own);
  const greetingEnd = own ? B.name - 0.5 : B.done - 0.9;
  greeting.forEach((w, i) => {
    const t0 = B.write + i * 0.16;
    fly(heart, first(w), B.burst + 0.03, t0, [0.35, -0.3, 0.3, -0.28][i % 4], { slow: 1.4 });
    write(w, t0, greetingEnd - (greeting.length - 1 - i) * 0.1);
  });
  if (own) {
    greeting.forEach((w, i) => {
      const t0 = greetingEnd - (greeting.length - 1 - i) * 0.1;
      fly(last(w), first(own), t0, B.name, [-0.25, 0.25, 0.4, 0.32][i % 4], { slow: 1.2 });
    });
    write(own, B.name, B.done);
  }
  const [ex, ey] = last(own ?? greeting.at(-1));
  burst(ex, ey, B.done, { n: 90, reach: 95 * u, color: GOLD, life: 1, size: 1.4 });

  /* ---- The answer: a few fireworks round the words ---- */
  const xs = words.flatMap((w) => w.strokes.flatMap((p) => p.map((v) => v[0])));
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const h = skyLow - skyTop;
  /* Big ones in the margins beside the words (when there is room), small ones far off over
     the village: [x, y, seconds after the name, colour, reach]. */
  const side = Math.min(left, hw - right);
  const near = (k, y, dt, c, r) => [k < 0 ? left * -k : hw - (hw - right) * k, y, dt, c, r * side];
  const far = (k, dt, c) => [hw * k, 0.93, dt, c, (phone ? 40 : 58) * u ** 0.4];
  /* In advance, only the far ones: the big ones are kept for midnight. */
  const shells = [
    ...(side > 130 && !scene.eve
      ? [
          near(-0.5, 0.34, 0.25, 0, 0.62),
          near(0.5, 0.26, 0.7, 1, 0.66),
          near(-0.42, 0.62, 1.55, 3, 0.52),
          near(0.45, 0.66, 2.1, 2, 0.56),
          near(-0.62, 0.24, 2.8, 2, 0.5),
        ]
      : []),
    far(0.2, 0.45, 2),
    far(0.8, 0.95, 0),
    far(0.09, 1.35, 1),
    far(0.62, 1.8, 3),
    far(0.91, 2.35, 1),
    far(0.34, 2.75, 0),
  ];
  for (const [x, fy, dt, c, reach] of shells) {
    const y = skyTop + fy * h;
    const t = B.done + dt;
    const small = reach < 75;
    fly([x + (hw / 2 - x) * 0.06, hz], [x, y], t - 0.75, t, 0.06, {
      width: (small ? 0.8 : 1.3) * u,
      rate: 60,
      slow: 1.8,
    });
    burst(x, y, t, {
      n: small ? 70 : 170,
      reach,
      color: PALETTE[c],
      life: small ? 1.5 : 2,
      size: small ? 1.1 : 1.5,
    });
    burst(x, y, t, { n: 26, reach: reach * 0.45, color: CREAM, life: 1.1, size: 1.1 });
  }
  return { ...done(), left, right };
}

/* null when this browser cannot run it (the layer then shows a still greeting). */
export function createSkywriter(canvas, firstScene) {
  const sky = createSky(canvas);
  if (!sky) return null;
  let scene;
  let words;
  function setScene(next) {
    scene = next;
    words = score(scene);
    sky.setScene(scene);
    sky.load(words);
  }
  setScene(firstScene);
  return {
    ...sky,
    setScene,
    /* The show at `t` seconds; `out` fades the whole picture. */
    draw(t, out = 1) {
      /* A gleam runs over the finished words, and once more before they go. */
      const k = (t - BEATS.done - (t < BEATS.done + 2 ? 0 : 2.3)) / 1.3;
      const x = words.left - 120 + (words.right - words.left + 240) * k;
      sky.draw(t, { cam: lookUp(t) * scene.tilt, gleam: [x, k > 0 && k < 1 ? 2.2 : 0], out });
    },
  };
}

/* ---------- The still greeting: reduced motion, or no WebGL ---------- */

export function drawStill(canvas, scene) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = scene.hw * dpr;
  canvas.height = scene.hh * dpr;
  g.scale(dpr, dpr);
  g.translate(0, scene.tilt);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const path = new Path2D();
  for (const w of compose(scene))
    for (const s of w.strokes) s.forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](x, y));
  const u = scene.phone ? 0.75 : 1;
  for (const [width, color, blur] of [
    [5 * u, 'rgb(244 160 50 / 0.5)', 26],
    [4.2 * u, '#f0a22e', 10],
    [1.9 * u, '#ffe9b8', 0],
  ]) {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.shadowColor = '#f4a030';
    g.shadowBlur = blur * dpr;
    g.stroke(path);
  }
}
