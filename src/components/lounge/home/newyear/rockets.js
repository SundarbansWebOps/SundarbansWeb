// Fireworks over the river whenever they are asked for (NewYearNight.vue): the volley when night
// falls and the surprises hidden in the scene. The light is sky.js; this file knows the shells.
import { CREAM, GOLD, PALETTE, createSky, sketch, unit } from './sky.js';
import { writeText } from './script.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const KINDS = ['peony', 'peony', 'ring', 'willow', 'crackle'];

/* null when this browser cannot run it. now() is in seconds. */
export function createRockets(canvas, now) {
  const sky = createSky(canvas);
  if (!sky) return null;
  let scene;
  let u = 1;
  let live = [];

  /* Everything in the air, on the graphics chip again; what has burnt out is dropped. */
  function add(light, until) {
    live = live.filter((l) => l.until > now());
    live.push({ ...light, until });
    const join = (key) => {
      const all = new Float32Array(live.reduce((n, l) => n + l[key].length, 0));
      let at = 0;
      for (const l of live) {
        all.set(l[key], at);
        at += l[key].length;
      }
      return all;
    };
    sky.load({ segs: join('segs'), sparks: join('sparks'), stars: join('stars') });
  }

  const root = () => Math.sqrt(u);
  const some = (a, b) => a + Math.random() * (b - a);

  /* What a shell does when it opens at x, y. */
  const OPEN = {
    peony(s, x, y, t, reach, color) {
      s.burst(x, y, t, { n: 150, reach, color, life: 2.1, size: 1.5, trail: 0.42 });
      s.burst(x, y, t, { n: 36, reach: reach * 0.45, color: CREAM, life: 1.4, size: 1.1 });
    },
    ring(s, x, y, t, reach, color) {
      const turn = Math.random() * Math.PI;
      const flat = some(0.35, 0.75);
      halo(s, x, y, t, reach, color, 64, (a) => {
        const [p, q] = [Math.cos(a), Math.sin(a) * flat];
        return [p * Math.cos(turn) - q * Math.sin(turn), p * Math.sin(turn) + q * Math.cos(turn)];
      });
      s.burst(x, y, t, { n: 60, reach: reach * 0.5, color: GOLD, life: 1.6, size: 1.2 });
    },
    /* Gold that opens slowly, bends over and hangs down to the bank in long burning threads,
       shedding embers that glow a little longer where it passed. */
    willow(s, x, y, t, reach) {
      for (let i = 0; i < 120; i++) {
        const z = Math.random() * 2 - 1;
        const a = Math.random() * 6.2832;
        const flat = Math.sqrt(1 - z * z);
        const life = some(2.9, 4.6);
        const at = s.star({
          x,
          y,
          dx: Math.cos(a) * flat,
          dy: z - 0.12,
          reach: reach * some(0.9, 1.12),
          slow: 1.5,
          drag: 2.6,
          t: t + Math.random() * 0.04,
          life,
          size: some(1.05, 1.5) * root(),
          color: Math.random() < 0.2 ? CREAM : GOLD,
          g: some(74, 96) * u,
          glow: 0.8,
          trail: 0.95,
          glitter: 0.35,
        });
        for (let k = 0; k < 7; k++) {
          const age = life * some(0.12, 0.85);
          const [ex, ey] = at(age);
          if (ey > scene.hz - 12) continue;
          s.spark({
            x: ex,
            y: ey,
            vx: some(-7, 7) * u,
            vy: some(2, 16) * u,
            t: t + age,
            life: some(0.7, 1.5),
            size: some(0.55, 0.85) * root(),
            color: GOLD,
            drag: 2.5,
            g: 34 * u,
            glow: 0.42 * (1 - (0.5 * age) / life),
          });
        }
      }
    },
    /* Its stars go off again, each on its own. */
    crackle(s, x, y, t, reach, color) {
      s.burst(x, y, t, { n: 110, reach, color, life: 1.5, size: 1.4, trail: 0.4 });
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * 6.2832;
        const r = reach * some(0.45, 1.05);
        s.burst(x + Math.cos(a) * r, y + Math.sin(a) * r + 14 * u, t + some(0.75, 1.55), {
          n: 9,
          reach: 16 * u,
          color: CREAM,
          life: 0.55,
          size: 1,
          slow: 0.4,
          trail: 0.12,
        });
      }
    },
  };
  /* Stars thrown out as one shape: `at(angle)` gives each its direction. */
  function halo(s, x, y, t, reach, color, n, at) {
    for (let i = 0; i < n; i++) {
      const [dx, dy] = at(((i + Math.random() * 0.7) / n) * 6.2832);
      s.star({
        x,
        y,
        dx,
        dy,
        reach: reach * some(0.95, 1.05),
        t,
        life: some(1.6, 2.4),
        size: 1.6 * root(),
        color,
        g: 70 * u,
        trail: 0.34,
      });
    }
  }

  return {
    setScene(next) {
      scene = next;
      u = unit(scene);
      sky.setScene(scene);
    },
    /* A rocket from `from` that opens at x, y. Returns { opens, kind, reach }: seconds from now,
       for its sound. */
    shell({ x, y, from, wait = 0, kind = pick(KINDS), color = pick(PALETTE), size = 1 }) {
      const s = sketch(u, Math.random);
      const reach = Math.min(scene.hw * 0.2, scene.hz * 0.44) * size;
      const start = from ?? { x: x + (Math.random() - 0.5) * 70 * u, y: scene.hz };
      const up = 0.6 + 0.35 * Math.min(1, Math.abs(start.y - y) / scene.hz);
      const t = now() + wait;
      s.fly([start.x, start.y], [x, y], t, t + up, (Math.random() - 0.5) * 0.16, {
        width: 1.5 * u,
        rate: 90,
        slow: 1.8,
      });
      s.flash(x, y, t + up, 5 * u * size);
      OPEN[kind](s, x, y, t + up, reach, color);
      add(s.done(), t + up + (kind === 'willow' ? 5.6 : 3.2));
      return { opens: wait + up, up, kind };
    },
    /* A fan of sparks thrown up from the far bank, or from anything that burns: `burn` seconds. */
    fountain({
      x,
      y = scene.hz,
      wait = 0,
      burn = 0.45,
      n = 38,
      power = 1,
      color = GOLD,
      lean = 0,
    }) {
      const s = sketch(u, Math.random);
      const t = now() + wait;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + lean + (Math.random() - 0.5) * 0.55;
        const v = (230 + Math.random() * 330) * u * power;
        s.spark({
          x: x + (Math.random() - 0.5) * 4 * u,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          t: t + Math.random() * burn,
          life: 0.7 + Math.random() * 0.7,
          size: 1.35 * Math.sqrt(u),
          drag: 2.1,
          g: 330 * u * power,
          color: Math.random() < 0.35 ? CREAM : color,
          streak: 1.6,
        });
      }
      add(s.done(), t + burn + 1.6);
    },
    /* A ring opening round something bright, w px across. */
    ring({ x, y, w }) {
      const s = sketch(u, Math.random);
      const t = now();
      const round = (a) => [Math.cos(a), Math.sin(a) * 1.15];
      halo(s, x, y, t, w * 0.95, GOLD, 96, round);
      halo(s, x, y, t + 0.12, w * 0.72, PALETTE[0], 64, round);
      s.burst(x, y, t, { n: 130, reach: w * 1.05, color: GOLD, life: 1.7, size: 1.3, inner: 0.7 });
      add(s.done(), t + 3);
    },
    /* Moonlight writes a word (the year), w px wide: its stars drift in from `from` and settle in
       the order a pen would draw them, over `write` seconds, then sink and go out together. */
    word({ text, x, y, w, from, write = 1.7 }) {
      const s = sketch(u, Math.random);
      const t = now() + 0.2;
      const ink = writeText(text);
      const k = w / (ink.right - ink.left);
      const gap = 3.6 * u;
      const away = Math.hypot(from.x - x, from.y - y);
      const [ux, uy] = [(from.x - x) / away, (from.y - y) / away];
      for (const stroke of ink.strokes) {
        let left = 0;
        for (let i = 1; i < stroke.length; i++) {
          const [ax, ay] = stroke[i - 1];
          const [bx, by] = stroke[i];
          const len = Math.hypot(bx - ax, by - ay) * k;
          for (; left < len; left += gap) {
            const q = left / len;
            const ex = ax + (bx - ax) * q;
            const dx = (ex - (ink.left + ink.right) / 2) * k;
            const dy = (ay + (by - ay) * q - (ink.top + ink.bottom) / 2) * k;
            const drift = some(8, 34) * u;
            const lit = write * ((ex - ink.left) / (ink.right - ink.left)) + some(0, 0.18);
            s.spark({
              x: x + dx + ux * drift,
              y: y + dy + uy * drift,
              /* The air stops each star exactly on its place in the word. */
              vx: -ux * drift * 3.4,
              vy: -uy * drift * 3.4,
              t: t + lit,
              life: write - lit + some(6, 7),
              size: 1.9 * root(),
              color: Math.random() < 0.6 ? CREAM : GOLD,
              drag: 3.4,
              g: 4 * u,
              glow: 1.15,
            });
          }
          left -= len;
        }
      }
      add(s.done(), t + write + 7.2);
    },
    /* Gold caught in a tree's branches: it glitters there, then lets go and falls. `spots` are
       [x, y] px, `lands` the y it falls to. */
    glitter({ spots, lands }) {
      const s = sketch(u, Math.random);
      const t = now();
      spots.forEach(([x, y], i) =>
        s.spark({
          flake: true,
          x,
          y,
          vx: (Math.random() - 0.6) * 22 * u,
          vy: (70 + Math.random() * 70) * u,
          t: t + (i / spots.length) * 0.9,
          life: t + 2.2 + Math.random() * 1.6,
          size: (1.5 + Math.random() * 1.7) * u ** 0.6,
          color: Math.random() < 0.35 ? CREAM : GOLD,
          g: lands + Math.random() * 26,
        })
      );
      add(s.done(), t + 12);
    },
    /* `t`: the moment to draw, in now()'s seconds. */
    draw: (t, out) => sky.draw(t, { out }),
    /* Is anything still in the air? */
    busy: () => live.some((l) => l.until > now()),
    clear() {
      live = [];
      sky.load({ segs: new Float32Array(), sparks: new Float32Array(), stars: new Float32Array() });
      sky.draw(0, { out: 0 });
    },
    ease: sky.ease,
    lost: sky.lost,
    destroy: sky.destroy,
  };
}
