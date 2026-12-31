<!--
  Night on the river in the New Year days (festival.js newYearOn): when the member turns the
  Lounge to night, the village sets off its fireworks. And by night the scene hides surprises:
    the sky            a rocket flies to where you tapped
    the far bank       a rocket goes up from there
    a far lantern      flares, and a rocket leaves it
    your lantern       flares, with a ring of sparks behind it
    the moon           glows, and the year is written in stars
    the temple         the whole village fires again
    the mangrove       gold glitters in its branches, then falls
    the boat           the boatman burns a fountain from his lamp
  They are extras for whoever finds them: nothing depends on them, and the scene stays art for
  screen readers. Nothing here with reduced motion or without WebGL 2.
  Budget: the canvas draws only while something is in the air. Sounds only follow a tap.
-->
<template>
  <canvas v-if="on" ref="canvas" class="nn" :class="{ lit: running }" aria-hidden="true"></canvas>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { theme } from '../../../lib/theme.js';
import { fadeDelay, fadeReady } from '../tide.js';
import { BOAT, PLATE } from './art.js';
import { animate, motionFrame, motionNow, motionTimeout, onScreen, reduced } from './motion.js';
import { playing, year } from './newyear/moment.js';
import { createRockets } from './newyear/rockets.js';
import { openSound } from './newyear/sound.js';
import { PALETTE, steady } from './newyear/sky.js';

const props = defineProps({ phone: { type: Boolean, default: false } });

const canvas = ref(null);
const on = ref(!reduced());
let hero = null;
let rockets = null;
let geo = null;
let sound = null;
const timers = new Set();
function later(fn, ms) {
  const cancel = motionTimeout(() => {
    timers.delete(cancel);
    fn();
  }, ms);
  timers.add(cancel);
}

const seconds = (ms = motionNow()) => ms / 1000 - epoch;
/* The graphics chip counts in short floats: keep the clock near zero. */
const epoch = motionNow() / 1000;

/* ---------- The sky ---------- */

/* Its pictures are only made once something flies, and again when the hero changes size. */
function ready() {
  if (!rockets || rockets.lost() || reduced()) return false;
  const hw = hero.clientWidth;
  const hh = hero.clientHeight;
  if (geo?.hw !== hw || geo?.hh !== hh || geo?.phone !== props.phone) {
    const pw = Math.max(hw, hh * 1.5);
    const ph = pw / 1.5;
    geo = { hw, hh, pw, ph, ox: (hw - pw) / 2, hz: ph * PLATE.horizon, phone: props.phone };
    rockets.setScene(geo);
  }
  return true;
}

let cancelFrame = () => {};
/* Something is in the air (the canvas is shown only then). */
const running = ref(false);
let fade = null;
function run() {
  fade = null;
  if (running.value) return;
  running.value = true;
  let last = motionNow();
  let slow = 0;
  const clock = steady();
  const frame = (now) => {
    const dt = now - last;
    last = now;
    slow = Math.max(0, slow + (dt > 26 ? 1 : -0.5));
    if (slow > 14) {
      slow = 0;
      rockets.ease();
    }
    const out = fade === null ? 1 : 1 - (now - fade) / 500;
    if (out <= 0 || !rockets.busy() || rockets.lost() || !onScreen(hero)) return rest();
    rockets.draw(seconds(clock(now)), out);
    cancelFrame = motionFrame(frame);
  };
  cancelFrame = motionFrame(frame);
}
function rest() {
  running.value = false;
  fade = null;
  cancelFrame();
  rockets?.clear();
}
/* Morning, or the greeting begins: the sky empties. */
function hush() {
  timers.forEach((cancel) => cancel());
  timers.clear();
  if (running.value) fade = motionNow();
  sound?.stop();
  sound = null;
}

/* ---------- Shells and their sound ---------- */

const side = (x) => (x / geo.hw) * 1.4 - 0.7;
/* Light arrives before sound. */
const LATE = 0.08;
function fire(shell, v = 0.3) {
  const { opens, up, kind } = rockets.shell(shell);
  run();
  if (!sound) return;
  const t = sound.now(opens + 6);
  const pan = side(shell.x);
  const loud = v * (shell.size ?? 1);
  sound.lift(t + opens - up, up, loud * 0.55, pan);
  sound.boom(t + opens + LATE, loud, pan);
  if (kind === 'crackle') sound.crackle(t + opens + 0.8, 1, loud * 0.4, pan);
  if (kind === 'willow') sound.crackle(t + opens + 0.5, 1.8, loud * 0.2, pan);
}

/* Night falls: gold jumps up along the far bank, shells open over the village one after
   another, and three willows close it together. [s, x, y (of the sky), kind, colour, size] */
const VOLLEY = [
  [0.45, 0.2, 0.42, 'peony', 0, 1],
  [0.7, 0.77, 0.6, 'peony', 3, 0.5],
  [0.95, 0.64, 0.36, 'ring', 1, 0.95],
  [1.2, 0.05, 0.62, 'peony', 1, 0.5],
  [1.45, 0.44, 0.28, 'crackle', 2, 0.9],
  [1.75, 0.3, 0.6, 'peony', 3, 0.5],
  [2, 0.88, 0.5, 'peony', 0, 0.85],
  [2.35, 0.09, 0.36, 'ring', 2, 0.8],
  [2.75, 0.56, 0.44, 'peony', 1, 1],
  [2.95, 0.74, 0.62, 'peony', 2, 0.5],
  [3.2, 0.3, 0.3, 'crackle', 0, 0.95],
  [3.45, 0.93, 0.6, 'peony', 1, 0.5],
  [4.1, 0.16, 0.36, 'willow', 3, 1.05],
  [4.18, 0.5, 0.26, 'willow', 3, 1.2],
  [4.26, 0.84, 0.36, 'willow', 3, 1.05],
];
function volley() {
  if (!ready()) return;
  const bank = props.phone ? 5 : 9;
  for (let i = 0; i < bank; i++) {
    const x = geo.hw * (0.06 + (0.88 * i) / (bank - 1));
    rockets.fountain({ x, wait: i * 0.06, color: PALETTE[i % 2 ? 0 : 3] });
  }
  run();
  sound?.burn(sound.now(9), 0.7, 0.1);
  for (const [wait, x, y, kind, c, size] of VOLLEY)
    fire(
      { x: geo.hw * x, y: geo.hz * y, wait, kind, color: PALETTE[c], size },
      wait > 4 ? 0.22 : 0.18
    );
}

/* ---------- The surprises ---------- */

const box = (el) => {
  const r = el?.getBoundingClientRect();
  const h = hero.getBoundingClientRect();
  return r?.width ? { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height } : null;
};
const inside = (b, x, y, pad = 0) =>
  !!b && x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
const one = (selector) => box(hero.querySelector(selector));

/* Something in the scene lights up for a moment. */
function flare(el, to = 1.9) {
  if (!el) return;
  const at = (v) => `brightness(${v})`;
  animate(el, { filter: [at(1), at(to), at(to * 0.85), at(1)], offset: [0, 0.14, 0.4, 1] }, 1700);
}

/* What is under x, y: what happens when it is tapped, or null (the water). */
function surprise(x, y) {
  const { hw, hz, pw, ph, ox } = geo;
  const moon = one('[data-sky-body]');
  if (inside(moon, x, y, 4)) return () => moonrise(moon);
  const lantern = [...hero.querySelectorAll('.fb')].find((el) => inside(box(el), x, y, 8));
  if (lantern) return () => release(lantern);
  const tree = one('.h-mangrove');
  if (inside(tree, x, y) && y > hz) return () => blossom(tree);
  const boat = one('.h-boat');
  if (inside(boat, x, y)) return () => sparkler(boat);
  /* The temple on the painted bank. */
  const temple = { x: ox + pw * 0.647, y: ph * 0.175, w: pw * 0.06, h: hz - ph * 0.175 };
  if (inside(temple, x, y)) return volley;
  if (y < hz + 6) {
    const high = Math.min(y, hz * 0.6);
    return () =>
      fire({ x: y > hz * 0.76 ? x + (hw / 2 - x) * 0.08 : x, y: y > hz * 0.76 ? hz * 0.4 : high });
  }
  return null;
}

function moonrise(moon) {
  flare(hero.querySelector('[data-sky-body] .moon'), 1.5);
  const halo = hero.querySelector('[data-sky-body] .moon-glow');
  if (halo)
    animate(
      halo,
      {
        scale: [1, 1.08, 1.06, 1],
        filter: ['brightness(1)', 'brightness(1.9)', 'brightness(1.6)', 'brightness(1)'],
      },
      { duration: 4200, easing: 'ease-in-out' }
    );
  /* On the last day the countdown's flags hang there: beside them, or on a phone under them. */
  const flags = one('.nc');
  const w = Math.min(geo.hw * (flags ? 0.42 : 0.56), 430);
  let [x, y] = props.phone ? [0.42, 0.36] : [0.56, 0.4];
  if (flags && !props.phone) [x, y] = [0.25, 0.36];
  rockets.word({
    text: String(year),
    x: geo.hw * x,
    y: flags && props.phone ? flags.y + flags.h + 16 + w * 0.13 : geo.hz * y,
    w,
    from: { x: moon.x + moon.w / 2, y: moon.y + moon.h / 2 },
  });
  run();
  if (!sound) return;
  const t = sound.now(8);
  sound.chord(t + 0.15, [50, 57, 62, 66, 69], 0.024, 0.5, 1.6, 2);
  [74, 78, 81, 86, 90].forEach((m, i) => sound.tine(t + 0.3 + i * 0.36, m, 0.075, 0.5 - i * 0.2));
}

function release(lantern) {
  const b = box(lantern);
  flare(lantern.querySelector('.fb-l'), 2.3);
  const x = b.x + b.w / 2;
  fire({
    x: x + (geo.hw / 2 - x) * 0.08,
    y: geo.hz * (0.24 + Math.random() * 0.24),
    from: { x, y: b.y + b.h * 0.2 },
    kind: Math.random() < 0.5 ? 'peony' : 'crackle',
    color: PALETTE[Math.random() < 0.5 ? 0 : 3],
  });
}

function mine() {
  const b = one('.nb-l') ?? one('.h-mine');
  if (!b) return;
  hero.querySelectorAll('.h-mine .nb-l .nb-art').forEach((el) => flare(el, 1.35));
  rockets.ring({ x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w });
  run();
  if (!sound) return;
  const t = sound.now(6);
  sound.boom(t + 0.02, 0.13, -0.2, true);
  sound.crackle(t + 0.25, 0.9, 0.07, -0.2);
  [74, 78, 81, 86].forEach((m, i) => sound.tine(t + i * 0.055, m, 0.085, -0.3 + i * 0.1));
}

function blossom(tree) {
  flare(hero.querySelector('.h-mangrove img'), 2.1);
  /* Over the leaves: a rounded crown in the top half of the sprite. */
  const spots = Array.from({ length: props.phone ? 200 : 380 }, () => {
    const a = Math.random() * 6.2832;
    const r = Math.sqrt(Math.random());
    return [
      tree.x + tree.w * (0.5 + 0.44 * r * Math.cos(a)),
      tree.y + tree.h * (0.3 + 0.25 * r * Math.sin(a)),
    ];
  });
  rockets.glitter({ spots, lands: tree.y + tree.h * 0.92 });
  run();
  if (!sound) return;
  const t = sound.now(7);
  [81, 86, 83, 90, 88, 93, 86, 81, 78, 74].forEach((m, i) =>
    sound.tine(t + i * 0.1 + i * i * 0.022, m, 0.078 - i * 0.0026, 0.45 + (i % 2) * 0.25)
  );
}

function sparkler(boat) {
  const x = boat.x + boat.w * BOAT.lamp.x;
  const y = boat.y + boat.h * BOAT.lamp.y;
  rockets.fountain({ x, y, burn: 2.6, n: 620, power: 0.85, lean: -0.12 });
  run();
  /* The boatman's lamp flares too. */
  flare(hero.querySelector('.h-boat .rb-halo'), 1.8);
  sound?.burn(sound.now(6), 2.6, 0.6, side(x), 0.45);
}

/* ---------- Taps ---------- */

const open = () => theme.value === 'dark' && !playing.value && !reduced();
const at = (ev) => {
  const h = hero.getBoundingClientRect();
  return [ev.clientX - h.left, ev.clientY - h.top];
};

function tap(ev) {
  if (!open()) return;
  const own = ev.target.closest('.nb-hit');
  if ((!own && ev.target.closest('a, button')) || !ready()) return;
  const act = own ? mine : surprise(...at(ev));
  if (!act) return;
  sound ??= openSound(0.8);
  act();
}
/* The pointer gives the hidden things away, not the open sky. */
let hinted = false;
function hint(ev) {
  let found = false;
  if (ev.pointerType === 'mouse' && open() && !ev.target.closest('a, button') && ready()) {
    const [x, y] = at(ev);
    found = y > geo.hz * 0.52 || inside(one('[data-sky-body]'), x, y, 4) ? !!surprise(x, y) : false;
  }
  if (found !== hinted) hero.classList.toggle('nn-hint', (hinted = found));
}

watch(theme, async (now) => {
  hush();
  if (now !== 'dark' || playing.value) return;
  /* The switch is a tap of the member's own, so the fireworks may be heard. */
  if (navigator.userActivation?.isActive) sound = openSound(0.8);
  await fadeReady();
  later(() => open() && onScreen(hero) && volley(), fadeDelay() + 350);
});
watch(playing, (now) => now && hush());

onMounted(() => {
  hero = canvas.value?.closest('.hero');
  if (!hero) return;
  try {
    rockets = createRockets(canvas.value, seconds);
  } catch (err) {
    console.error(err);
  }
  if (!rockets) return void (on.value = false);
  hero.addEventListener('click', tap);
  hero.addEventListener('pointermove', hint, { passive: true });
});
onBeforeUnmount(() => {
  hero?.removeEventListener('click', tap);
  hero?.removeEventListener('pointermove', hint);
  hero?.classList.remove('nn-hint');
  hush();
  cancelFrame();
  rockets?.destroy();
});
</script>

<style scoped>
/* Over the painted scene, behind your lantern and the ticket. */
.nn {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  visibility: hidden;
  pointer-events: none;
}
.nn.lit {
  visibility: visible;
}
</style>
<style>
.hero.nn-hint .scene {
  cursor: pointer;
}
</style>
