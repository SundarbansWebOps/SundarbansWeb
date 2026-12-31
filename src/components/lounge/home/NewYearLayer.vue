<!--
  New Year on Lounge Home: the show over the river when the gift on the boat (NewYearGift.vue)
  opens. From 8 PM on 31 December a tap opens it in advance and it closes again. At midnight, or
  on a member's first visit in the new year, it opens by itself, once; after that a tap on the
  empty box plays it again. Loaded only in the New Year window (festival.js newYearOn).
  With `from` it is a gift someone shared (GiftRiver.vue): it waits for a tap or for midnight, and
  the sky signs it with the sender's name instead of greeting the member by theirs.

  One clock runs everything (motion.js time, so a hidden tab pauses it): newyear/skywriter.js
  holds the beats and draws the light; this file moves the view, the dark and the lanterns:
    the river goes dark and quiet -> the lid flies off, one spark climbs -> we look up as it
    writes "Happy New Year 2027" and the name -> the letters fall as golden snow -> we look down again and
    the lanterns on the river light up one by one.
  By day it borrows the night for these seconds and gives the day back, and never touches the
  theme the member saved. Skip and Esc end it at any point. Reduced motion, or a browser
  without WebGL 2: the greeting appears, still, until it is closed.
  Budget: the canvas exists only while it plays; the rest is transforms and opacity.
-->
<template>
  <div ref="root" class="ny">
    <template v-if="show">
      <div ref="sky" class="ny-sky" :style="{ height: `${tilt + 60}px` }" aria-hidden="true">
        <i
          v-for="(s, i) in STARS"
          :key="i"
          :class="{ tw: s.tw }"
          :style="{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.z}px`,
            height: `${s.z}px`,
            '--d': `${s.d}s`,
          }"
        ></i>
      </div>
      <div ref="veil" class="ny-veil" :class="{ still }" :style="hole" aria-hidden="true"></div>
      <div class="ny-foot" aria-hidden="true"></div>
      <canvas ref="canvas" class="ny-canvas" :class="{ still }" aria-hidden="true"></canvas>
    </template>

    <button
      v-if="spot"
      ref="giftBtn"
      type="button"
      class="ny-gift"
      :style="target"
      :disabled="show"
      :aria-label="label"
      @click="tap"
    ></button>
    <button
      v-if="spot && !from && !show && ['peek', 'open'].includes(phase)"
      type="button"
      class="gp-btn ny-share"
      :style="shareAt"
      @click="sharing = true"
    >
      Send to a friend
    </button>
    <NewYearShare v-if="sharing" :name="shownName" @close="sharing = false" />
    <button v-if="show" ref="skipBtn" type="button" class="ny-skip" @click="leave">
      {{ still ? 'Close' : 'Skip' }}
    </button>
    <p class="visually-hidden" role="status">{{ said }}</p>
  </div>
</template>

<script setup>
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';
import { holdTheme, setTheme, theme } from '../../../lib/theme.js';
import { units } from '../name-fit.js';
import { shownName, wait } from '../state.js';
import { toggleTheme } from '../tide.js';
import { PLATE } from './art.js';
import { motionFrame, motionNow, motionTimeout, onScreen, reduced } from './motion.js';
import {
  daysLeft,
  giftEl,
  lastDay,
  left,
  markSeen,
  phase,
  playing,
  resting,
  shakes,
  tag,
  untilOpen,
  year,
} from './newyear/moment.js';
import { LENGTH, openSound } from './newyear/sound.js';
import { steady } from './newyear/sky.js';
import { BEATS, createSkywriter, drawStill, lookUp } from './newyear/skywriter.js';

const props = defineProps({
  phone: { type: Boolean, default: false },
  /* ms until Home's own arrival has settled. */
  delay: { type: Number, default: 600 },
  /* Who sent this gift, on a page someone shared. */
  from: { type: String, default: '' },
});
const NewYearShare = defineAsyncComponent(() => import('./NewYearShare.vue'));
const sharing = ref(false);
/* lantern: your own goes out as the river darkens, and catches with the others.
   rest: this year's greeting has been seen and nothing here is moving, day given back too. */
const emit = defineEmits(['lantern', 'rest']);

const root = ref(null);
const sky = ref(null);
const veil = ref(null);
const canvas = ref(null);
const giftBtn = ref(null);
const skipBtn = ref(null);

const show = ref(false);
const still = ref(false);
const tilt = ref(0);
const said = ref('');
const first = computed(() => units(props.from || shownName.value)[0] ?? '');
/* Opened before the new year: the greeting is the one in advance. */
let eve = false;

/* The extra sky above the painting: the same stars every time. */
const STARS = (() => {
  let s = 41;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  return Array.from({ length: 46 }, (_, i) => ({
    x: +(r() * 99).toFixed(2),
    y: +(r() * 88 + 2).toFixed(2),
    z: +(1.2 + r() * 1.4).toFixed(1),
    d: +(2.6 + r() * 4).toFixed(2),
    tw: i % 3 === 0,
  }));
})();

let hero = null;
let home = null;
let dead = false;
const timers = new Set();
function later(fn, ms) {
  const cancel = motionTimeout(() => {
    timers.delete(cancel);
    fn();
  }, ms);
  timers.add(cancel);
  return cancel;
}

/* ---------- Where the gift is ---------- */

/* Its resting box in the hero, from offsets: they ignore the boat's bob and glide. */
const spot = ref(null);
function measure() {
  const el = giftEl.value;
  if (!hero || !el?.offsetWidth) return;
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== hero; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  spot.value = { x: x + w / 2, y: y + h * 0.12, w, top: y - h * 0.57, bottom: y + h };
}
/* The tap target takes in the tag: above the gift, or beside it on a phone. */
const target = computed(() => {
  const { x, w, top, bottom } = spot.value;
  const px = (left, y, width) => ({
    left: `${left}px`,
    top: `${y}px`,
    width: `${width}px`,
    height: `${bottom - y + 4}px`,
  });
  if (props.phone) return px(x - w / 2 - 6, top - 6, w + 130);
  const wide = Math.max(110, w * 1.3);
  return px(x - wide / 2, top - 62, wide);
});
/* Under the boat; on a phone, under the tag, over open water. */
const shareAt = computed(() => {
  const { x, w, bottom } = spot.value;
  return props.phone
    ? { left: `${x + w / 2 + 22}px`, top: `${bottom - 11}px` }
    : { left: `${x - w * 0.95}px`, top: `${bottom + 52}px` };
});
const hole = computed(() => ({
  '--gx': `${spot.value?.x ?? 0}px`,
  '--gy': `${(spot.value?.y ?? 0) + 10}px`,
  '--gr': props.phone ? '150px' : '270px',
}));
function sceneNow() {
  const hw = hero.clientWidth;
  const hh = hero.clientHeight;
  const ph = Math.max(hw, hh * 1.5) / 1.5;
  tilt.value = Math.round(hh * (props.phone ? 0.42 : 0.4));
  return {
    hw,
    hh,
    ph,
    hz: ph * PLATE.horizon,
    tilt: tilt.value,
    phone: props.phone,
    year,
    eve,
    name: props.from ? `from ${first.value}` : first.value,
    gift: spot.value ?? { x: hw * 0.2, y: hh * 0.7, w: 60 },
  };
}

/* ---------- The tag and the wait ---------- */

let early = false;
let tick = 0;
/* The new year has not come yet on this page: when it does, the gift opens by itself. */
let due = untilOpen() > 0;
/* 8 PM or midnight may have passed while the member was on another page of the Lounge. */
if (!props.from && ['wait', 'peek'].includes(phase.value)) phase.value = resting();
/* Too close to midnight to open it in advance: the greeting would run into the new year. */
const LAST_MS = 20e3;
const almost = () => left.value > 0 && left.value < LAST_MS;
function retag() {
  clearTimeout(tick);
  if (dead) return;
  left.value = untilOpen();
  if (due && !left.value && !starting) {
    if (!show.value) strike();
    else if (eve) leave(); /* the new year does not wait for the greeting in advance */
  }
  /* 8 PM comes while the page is open. */
  if (phase.value === 'wait') phase.value = resting();
  tag.value = show.value ? null : words();
  /* On each second of the last day, for the countdown. */
  if (left.value) tick = setTimeout(retag, lastDay() ? (left.value % 1000) + 5 : 15e3);
}
function words() {
  const days = daysLeft();
  if (early && almost()) return { big: 'Almost!', small: 'Seconds to go' };
  if (phase.value === 'wait') {
    if (early) return { big: 'Not yet!', small: lastDay() ? 'From 8 PM' : `${days} days to go` };
    return { big: first.value, small: lastDay() ? 'opens at 8 PM' : `open in ${year}` };
  }
  if (props.from && phase.value !== 'open')
    return { big: `From\u00a0${first.value}`, small: 'Tap to open' };
  if (phase.value === 'peek')
    return { big: first.value, small: peeked ? 'opens at midnight' : 'open it early' };
  if (phase.value === 'ready') return { big: first.value, small: `open in ${year}` };
  return phase.value === 'open' ? { big: '', small: 'See it again' } : null;
}
let peeked = false;
/* Midnight: "2027" has the sky for a moment (NewYearClock.vue), then the gift goes. */
function strike() {
  due = false;
  phase.value = 'ready';
  auto(1500);
}
watch([phase, show, first], retag);

const label = computed(() => {
  if (props.from && phase.value !== 'open') return `Open the New Year gift from ${props.from}`;
  if (phase.value === 'peek') return 'Open your New Year gift early';
  if (phase.value === 'wait')
    return `A gift on the boat${first.value ? ` for ${first.value}` : ''}: open in ${year}`;
  return phase.value === 'open' ? 'See your New Year greeting again' : 'Open your New Year gift';
});

function tap() {
  left.value = untilOpen();
  if (phase.value === 'wait' || almost()) {
    shakes.value++;
    early = true;
    retag();
    said.value = tag.value ? `${tag.value.big} ${tag.value.small}` : '';
    clearEarly();
    clearEarly = later(() => {
      early = false;
      said.value = '';
      retag();
    }, 3200);
  } else start(true);
}
let clearEarly = () => {};

/* The first visit, or midnight, opens it: once Home has arrived, with the river in view and nothing (the
   welcome tour, a dialog) over it. */
let waited = false;
let cancelAuto = () => {};
function auto(ms) {
  cancelAuto();
  cancelAuto = later(() => {
    if (phase.value !== 'ready' || show.value || starting) return;
    const busy =
      document.querySelector('dialog[open], [aria-modal="true"]') ||
      home.matches('.intro, .arrive') ||
      !onScreen(hero) ||
      window.scrollY > hero.clientHeight * 0.2;
    if (busy || waited) {
      waited = !!busy;
      auto(busy ? 600 : 1800);
    } else start(false);
  }, ms);
}

/* ---------- The show ---------- */

let starting = false;
let replay = false;
let engine = null;
let scene = null;
let sound = null;
let t = 0;
let cues = [];
let cancelFrame = () => {};
/* By day: puts the member's saved theme back, and marks that the night is borrowed. */
let borrowed = null;

const ramp = (a, b) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const set = (state) => {
  if (state) home.dataset.ny = state;
  else delete home.dataset.ny;
};
/* Turn the view up by y px: the scene and your lantern slide down, the sky follows. */
function look(y) {
  const v = y ? `0 ${y.toFixed(2)}px` : '';
  const scenery = [hero.querySelector('.scene'), hero.querySelector('.h-mine')];
  for (const el of [...scenery, sky.value, veil.value]) if (el) el.style.translate = v;
}

async function nightfall() {
  if (theme.value === 'dark') return;
  const giveBack = holdTheme();
  for (let i = 0; i < 6 && theme.value !== 'dark' && !dead; i++) {
    await toggleTheme();
    if (theme.value !== 'dark') await wait(300);
  }
  giveBack();
  /* Left while night was falling: the day comes straight back. */
  if (dead) return void (theme.value = 'light');
  if (theme.value === 'dark') borrowed = giveBack;
  await wait(500);
}
async function daybreak() {
  const giveBack = borrowed;
  borrowed = null;
  if (!giveBack || theme.value !== 'dark') return;
  await toggleTheme();
  giveBack();
}

async function start(byTap) {
  if (show.value || starting || !hero) return;
  starting = true;
  eve = untilOpen() > 0;
  playing.value = true;
  replay = phase.value === 'open';
  cancelAuto();
  /* A sound may only begin in the tap itself. */
  try {
    sound = byTap && !reduced() ? openSound(0.85) : null;
    /* An iPhone lets it play only if it wakes now, before the wait for nightfall. */
    sound?.now(12);
  } catch (err) {
    console.error(err); /* the show goes on without it */
  }
  measure();
  if (!reduced()) await nightfall();
  if (dead) return sound?.stop();
  const hadFocus = document.activeElement === giftBtn.value;
  scene = sceneNow();
  still.value = reduced();
  show.value = true;
  await nextTick();
  if (hadFocus) skipBtn.value?.focus({ preventScroll: true });
  if (!still.value) {
    try {
      engine = createSkywriter(canvas.value, scene);
    } catch (err) {
      console.error(err);
    }
    if (!engine) still.value = true;
  }
  starting = false;
  set(still.value ? 'still' : 'dark');
  if (still.value) return showStill();

  t = 0;
  let last = motionNow();
  let slow = 0;
  const clock = steady();
  let shown = clock(last);
  cues = [
    [0, () => ((phase.value = 'opening'), emit('lantern', false))],
    [BEATS.pop, () => (phase.value = 'open')],
    [BEATS.done, greeted],
    [BEATS.relight, () => set('relight')],
    [BEATS.relight + 1.3, () => emit('lantern', true)],
    [BEATS.end - 1, () => set('back')],
  ];
  sound?.greeting(sound.now(LENGTH), eve);
  const frame = (now) => {
    const dt = now - last;
    last = now;
    /* A stutter holds the show back rather than skipping part of it. */
    const next = clock(now);
    t += Math.min(next - shown, 80) / 1000;
    shown = next;
    /* Slow for a while: draw fewer pixels. */
    slow = Math.max(0, slow + (dt > 26 ? 1 : -0.5));
    if (slow > 14) {
      slow = 0;
      engine.ease();
    }
    while (cues.length && t >= cues[0][0]) cues.shift()[1]();
    if (t >= BEATS.end) return end();
    if (engine.lost() || !onScreen(hero)) return leave();
    pose(1);
    engine.draw(t);
    cancelFrame = motionFrame(frame);
  };
  pose(1);
  cancelFrame = motionFrame(frame);
}

/* The view and the dark at this moment; k 1 to 0 brings both back to rest. */
function pose(k) {
  const up = lookUp(t);
  look(up * scene.tilt * k);
  const dark = ramp(0, 1.1) * (1 - 0.35 * up) * (1 - ramp(BEATS.relight - 0.4, BEATS.end - 1.2));
  if (veil.value) veil.value.style.opacity = (dark * k).toFixed(3);
}

/* The real one opens by itself once; in advance or from a friend, it does not count. */
function done() {
  if (eve) peeked = true;
  else if (!props.from) markSeen();
}
function greeted() {
  done();
  const who = first.value ? `, ${props.from ? 'from ' : ''}${first.value}` : '';
  said.value = `Happy New Year ${eve ? 'in advance' : year}${who}`;
}

function showStill() {
  phase.value = 'open';
  /* A canvas that was asked for WebGL gives no 2D: draw on a fresh one. */
  const fresh = canvas.value.cloneNode();
  canvas.value.replaceWith(fresh);
  fresh.classList.add('still');
  drawStill(fresh, scene);
  canvas.value = fresh;
  greeted();
}

/* Skip, Esc, scrolled away, or the theme changed by hand: the light fades as we look down. */
let leaving = false;
function leave() {
  if (!show.value || leaving) return;
  leaving = true;
  cancelFrame();
  cues = [];
  sound?.stop();
  done();
  phase.value = 'open';
  emit('lantern', true);
  set('back');
  if (still.value) return end();
  const from = motionNow();
  const frame = (now) => {
    const x = Math.min(1, (now - from) / 700);
    const k = (1 - x) * (1 - x) * (1 + 2 * x);
    pose(k);
    engine.draw(t, k);
    if (x < 1) cancelFrame = motionFrame(frame);
    else end();
  };
  frame(from);
}

function end() {
  cancelFrame();
  look(0);
  const refocus = document.activeElement === skipBtn.value;
  show.value = false;
  playing.value = false;
  leaving = false;
  engine?.destroy();
  engine = null;
  /* Opened in advance: the lid goes back on until midnight, which may just have struck. */
  if (eve && !props.from) phase.value = resting();
  retag();
  const last = sound;
  sound = null;
  setTimeout(() => last?.stop(), 1600);
  set('back');
  later(() => !show.value && set(''), 1200);
  later(() => daybreak().then(rest), 900);
  if (refocus) nextTick(() => giftBtn.value?.focus({ preventScroll: true }));
}

function rest() {
  if (!dead && !show.value && !starting && !untilOpen() && phase.value === 'open') emit('rest');
}

function onKey(ev) {
  if (ev.key === 'Escape' && show.value) leave();
}
/* The member switched to day themselves: theirs now, and the night is over. */
watch(theme, (now) => {
  if (!show.value || now === 'dark') return;
  borrowed = null;
  if (!still.value) leave();
});

let ro = null;
let resized = () => {};
watch(giftEl, () => nextTick(measure));
onMounted(() => {
  hero = root.value.closest('.hero');
  home = root.value.closest('.home');
  measure();
  retag();
  ro = new ResizeObserver(() => {
    measure();
    if (!show.value || still.value || !engine) return;
    resized();
    resized = later(() => {
      if (!engine) return;
      scene = sceneNow();
      engine.setScene(scene);
    }, 160);
  });
  ro.observe(hero);
  window.addEventListener('keydown', onKey);
  if (phase.value === 'ready' && !props.from) auto(props.delay + 2600);
  rest();
});

onBeforeUnmount(() => {
  dead = true;
  playing.value = false;
  clearTimeout(tick);
  cancelFrame();
  timers.forEach((cancel) => cancel());
  ro?.disconnect();
  window.removeEventListener('keydown', onKey);
  sound?.stop();
  engine?.destroy();
  look(0);
  set('');
  /* Left in the middle. In advance: closed until midnight. The first time, before the greeting is
     written: not greeted yet, so it is a closed gift again. */
  if (show.value && !props.from) {
    if (eve) phase.value = resting();
    else if (t < BEATS.done && !still.value && !leaving) phase.value = replay ? 'open' : 'ready';
  }
  if (borrowed && theme.value === 'dark') {
    setTheme('light');
    borrowed();
  }
});

defineExpose({ open: tap });
</script>

<style scoped>
/* Clear night above the painting, meeting its top edge. */
.ny-sky {
  position: absolute;
  z-index: 0;
  left: 0;
  right: 0;
  bottom: calc(100% - 60px);
  background: linear-gradient(#0a0e1c, #090c15 55%, #080a10);
  mask-image: linear-gradient(#000 calc(100% - 60px), transparent);
  pointer-events: none;
}
.ny-sky i {
  position: absolute;
  border-radius: 50%;
  background: #dfe6ff;
  opacity: 0.55;
}
.ny-sky .tw {
  animation: ny-twinkle var(--d) ease-in-out infinite alternate;
}
@keyframes ny-twinkle {
  from {
    opacity: 0.2;
  }
  to {
    opacity: 0.9;
  }
}
/* The dark, with a pool of light left round the gift. */
.ny-veil {
  position: absolute;
  z-index: 3;
  inset: 0;
  opacity: 0;
  background: radial-gradient(
    circle at var(--gx) var(--gy),
    transparent calc(var(--gr) * 0.2),
    rgb(3 5 12 / 0.78) var(--gr)
  );
  mask-image: linear-gradient(transparent, #000 140px);
  pointer-events: none;
}
.ny-veil.still {
  opacity: 1;
  background: rgb(6 8 16 / 0.93);
  mask-image: none;
}
/* The river, and your lantern on it, run on into the dark at the hero's foot. */
.ny-foot {
  position: absolute;
  z-index: 6;
  inset: auto 0 0;
  height: 20%;
  background: linear-gradient(transparent, var(--ny-deep));
  opacity: 0;
  transition: opacity 900ms linear;
  pointer-events: none;
}
.ny-canvas {
  position: absolute;
  z-index: 4;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.ny-gift {
  position: absolute;
  z-index: 5;
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ny-gift:disabled {
  pointer-events: none;
}
.ny-gift:focus-visible {
  outline: 3px solid var(--lamp);
  outline-offset: 2px;
}
.ny-share {
  position: absolute;
  z-index: 5;
  white-space: nowrap;
  animation: ny-in 400ms linear backwards;
}
.ny-skip {
  position: absolute;
  z-index: 7;
  right: 18px;
  bottom: 18px;
  min-width: 72px;
  min-height: 44px;
  padding: 0 18px;
  border: 1px solid rgb(255 236 200 / 0.35);
  border-radius: 999px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: #ffeccb;
  background: rgb(8 10 18 / 0.55);
  cursor: pointer;
  animation: ny-in 500ms 1200ms linear backwards;
}
.ny-skip:hover {
  background: rgb(30 26 28 / 0.8);
}
.ny-skip:focus-visible {
  outline: 3px solid var(--lamp);
  outline-offset: 2px;
}
@keyframes ny-in {
  from {
    opacity: 0;
  }
}
@media (max-width: 760px) {
  /* The river runs on below the hero here: let the light run out before the edge. */
  .ny-canvas:not(.still) {
    mask-image: linear-gradient(#000 84%, transparent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ny-sky i,
  .ny-share,
  .ny-skip {
    animation: none;
  }
}
</style>

<!-- Home itself while the show runs: data-ny on .home, dark (or still) -> relight -> back. -->
<style>
.home[data-ny] {
  --ny-deep: #07080d;
  transition: background-color 900ms linear;
}
.home[data-ny='dark'],
.home[data-ny='relight'] {
  background-color: var(--ny-deep);
}
.home[data-ny='dark'] .ny-foot,
.home[data-ny='relight'] .ny-foot {
  opacity: 1;
}
/* Everything that is not the river steps out of the way. */
.home[data-ny] > :not(.hero),
.home[data-ny] .h-cue {
  transition:
    opacity 700ms linear,
    visibility 0s;
}
.home[data-ny]:not([data-ny='back']) > :not(.hero),
.home[data-ny]:not([data-ny='back']) .h-cue {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 500ms linear,
    visibility 0s 500ms;
}
/* Your lantern floats in front of the light on the water, dark like the rest of the river. */
.home[data-ny] .h-mine {
  z-index: 5;
  filter: brightness(1);
}
.home[data-ny] .h-mine,
.home[data-ny] .sky {
  transition:
    filter 900ms linear,
    opacity 900ms linear;
}
.home[data-ny='dark'] .h-mine {
  filter: brightness(0.42);
}
/* The still greeting does not look up, so your lantern makes room for it. */
.home[data-ny='still'] .h-mine {
  opacity: 0;
}
/* The moon leaves the sky to the words. */
.home[data-ny='dark'] .sky {
  opacity: 0.1;
}
/* The snow holds its breath, and everyone's lanterns go out. */
.home[data-ny] .winter,
.home[data-ny] .h-refl {
  transition: opacity 900ms linear;
}
.home[data-ny='dark'] .winter,
.home[data-ny='relight'] .winter,
.home[data-ny='dark'] .h-refl {
  opacity: 0;
}
.home[data-ny='dark'] .fb-bob,
.home[data-ny='dark'] .fb::after {
  opacity: 0.06;
  transition: opacity 700ms linear calc(var(--k) * 60ms);
}
/* The golden snow lands and they catch, one after another across the river. */
.home[data-ny='relight'] .fb-bob {
  animation:
    fb-bob var(--bd) ease-in-out calc(var(--k) * -1.3s) infinite,
    fb-drift var(--dd) ease-in-out calc(var(--k) * -4s) infinite alternate,
    ny-catch 1100ms calc(var(--k) * 230ms) linear backwards;
}
.home[data-ny='relight'] .fb::after {
  animation: ny-catch 1100ms calc(var(--k) * 230ms) linear backwards;
}
@keyframes ny-catch {
  0% {
    opacity: 0.06;
    filter: none;
  }
  14% {
    opacity: 0.8;
    filter: brightness(1.2);
  }
  24% {
    opacity: 0.45;
    filter: none;
  }
  45% {
    opacity: 1;
    filter: brightness(1.9);
  }
  100% {
    opacity: 1;
    filter: brightness(1);
  }
}
</style>
