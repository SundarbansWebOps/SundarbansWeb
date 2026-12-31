<!--
  New Year on the public Home, for anyone who arrives (28 December to 15 January in India): the
  boatman brings the house's gift. It drops onto his deck, where the Lounge has it too, and its
  ribbon runs over the side to a paper tag. Where the boat is too small or hidden (phones, tablets,
  very short windows) the gift hangs from the big rod instead: place() below decides. The tag
  counts down to midnight in India; from 8 PM on the 31st the gift opens in advance, and in the new
  year it opens as the real one. It never opens by itself here: people come for papers and events.
  A tap goes to the page a shared gift opens on (GiftPage.vue), signed by the house: night falls,
  the boat sails into it with this gift on board, and it opens there. No name is asked for until they send one on.
  Loaded by HomePage only while newYearOn() (festival.js); it also takes itself down when a page is
  left open past the last night. Art, dates and the show are the Lounge's (home/newyear/).
-->
<template>
  <div
    v-if="!over"
    class="house-gift"
    :class="[deck ? 'deck' : 'hung', { away: !live, still, sky: deck?.sky }]"
    :style="spot"
  >
    <button
      type="button"
      class="hit"
      :aria-label="label"
      @click="tap"
      @pointerenter="warm"
      @focus="warm"
    >
      <span class="swing">
        <span class="cord" aria-hidden="true" />
        <span class="ride" aria-hidden="true">
          <span class="gift" :class="{ shake: early }"><NewYearGift /></span>
        </span>
        <span
          v-if="big"
          :key="big"
          class="big"
          :class="{ year: big === year }"
          aria-hidden="true"
          >{{ big }}</span
        >
        <span v-if="!big || deck?.sky" class="tag">
          <b>{{ words[0] }}</b>
          <span>{{ words[1] }}</span>
        </span>
      </span>
    </button>
    <span class="peg" aria-hidden="true" />
    <p class="visually-hidden" role="status">{{ early ? words.join(' ') : '' }}</p>
  </div>
</template>

<script>
// Opened on this page load, for a browser that blocks storage.
let openedHere = false;
</script>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import NewYearGift from '../lounge/home/NewYearGift.vue';
import { newYearOn } from '../lounge/home/festival.js';
import {
  daysLeft,
  lastDay,
  left,
  phase,
  resting,
  tag,
  tapped,
  untilOpen,
  year,
} from '../lounge/home/newyear/moment.js';

const props = defineProps({
  // The page's scroll: the gift is placed in it, against what is painted there.
  host: { type: Object, default: null },
  // The title panel is on screen.
  live: { type: Boolean, default: true },
  // No motion: reduced motion.
  still: { type: Boolean, default: false },
});

const HOUSE = 'Sundarbans House';
const FINAL_MS = 10e3;
// Not the Lounge's own mark: a member still gets the gift with their name on it there.
const OPENED = 'sundarbans-new-year-opened';

function wasOpened() {
  try {
    return openedHere || localStorage.getItem(OPENED) === String(year);
  } catch {
    return openedHere;
  }
}
function markOpened() {
  openedHere = true;
  // A preview (?newyear=1) leaves no mark.
  if (new URLSearchParams(location.search).has('newyear')) return;
  try {
    localStorage.setItem(OPENED, String(year));
  } catch {
    /* it is offered as new next time */
  }
}

// ---- Where it goes ---------------------------------------------------------------------------
const DECK = { x: 0.725, y: 0.725, hull: 0.86, pivot: 0.82 }; // of the boat sprite
const MIN = 64; // px: any smaller on the deck and it reads as cargo
const TAG = { gap: 10, h: 54 };
const deck = ref(null);
const spot = ref(null);
// An element's resting box in the host, from offsets: they ignore the glide, the drift and the rock.
function box(selector) {
  const el = props.host.querySelector(selector);
  if (!el) return null;
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== props.host; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return {
    x,
    y,
    w: el.offsetWidth,
    h: el.offsetHeight,
    right: x + el.offsetWidth,
    foot: y + el.offsetHeight,
  };
}
function place() {
  if (!props.host) return;
  deck.value = onDeck();
  if (deck.value) {
    const { x, y, g, thread, drop, px, py } = deck.value;
    spot.value = {
      left: `${x - 88}px`,
      top: `${y - g * 0.947}px`,
      '--g': `${g}px`,
      '--thread': `${thread}px`,
      '--drop': `${-drop}px`,
      '--px': `${px}px`,
      '--py': `${py}px`,
      '--big': `${deck.value.big}px`,
      '--lift': `${deck.value.lift}px`,
    };
  } else {
    // Midway between the scroll's edge and the name; on phones, the stylesheet's place by the crest.
    const name = box('h1 .w1');
    spot.value = innerWidth > 760 && name ? { left: `${Math.max(16, name.x / 2 - 74)}px` } : null;
  }
}
// On the deck when there is room for a gift worth seeing under the motto, and for its tag on the
// water above the roll; null otherwise.
function onDeck() {
  const boat = box('.boat');
  const motto = box('.line');
  const hero = box('.hero');
  const roll = box('.roll.end');
  if (innerWidth <= 1020 || !boat?.w || !motto || !hero || !roll) return null;
  const y = boat.y + boat.h * DECK.y;
  const x = boat.x + boat.w * DECK.x;
  const g = Math.min(boat.w * 0.22, 124, (y - motto.foot - 10) / 0.947);
  const thread = boat.h * (DECK.hull - DECK.y) + TAG.gap;
  const top = props.host.getBoundingClientRect().top + scrollY;
  const foot = Math.min(hero.foot, innerHeight - top) - roll.h;
  if (g < MIN || y + thread + TAG.h > foot - 8) return null;
  const gap = y - g * 0.947 - motto.foot;
  // The last ten seconds go in the open sky, between the motto and the boatman's head.
  const open = boat.y - motto.foot - 20;
  const sky = open > 100;
  return {
    x,
    y,
    g,
    thread,
    sky,
    big: sky ? Math.min(open, 170) : 60,
    lift: y - g * 0.947 - boat.y + 6,
    drop: Math.min(170, Math.max(20, gap - 6)), // never across the motto
    // The boat's own pivot, seen from the gift.
    px: boat.x + boat.w / 2 - (x - g / 2),
    py: boat.y + boat.h * DECK.pivot - (y - g * 0.947),
  };
}
place();
// And again two frames on: under reduced motion every change is a 0.01ms transition (tokens.css), so
// the boat the page has just moved still measures at its old place.
let again = 0;
function replace() {
  place();
  cancelAnimationFrame(again);
  again = requestAnimationFrame(() => (again = requestAnimationFrame(place)));
}

// It lands and the boat takes the weight; from then on both ride the same swell, in step.
const DIP = [
  { transform: 'none' },
  { transform: 'translateY(7px) rotate(1deg)', offset: 0.22, easing: 'ease-in-out' },
  { transform: 'translateY(-3px) rotate(-0.5deg)', offset: 0.52, easing: 'ease-in-out' },
  { transform: 'translateY(1.5px) rotate(0.2deg)', offset: 0.78, easing: 'ease-in-out' },
  { transform: 'none' },
];
const aboard = () =>
  deck.value && !props.still
    ? ['.boat-art', '.house-gift .ride'].map((el) => props.host.querySelector(el)).filter(Boolean)
    : [];
function inStep() {
  const [swell, ride] = aboard().map((el) =>
    el.getAnimations().find((a) => a instanceof CSSAnimation)
  );
  if (swell?.startTime != null && ride) ride.startTime = swell.startTime;
}
let dips = [];
let ro = null;
onMounted(() => {
  if (!spot.value) place();
  inStep();
  dips = aboard().map((el) =>
    el.animate(DIP, { duration: 1300, delay: 420, easing: 'ease-out', composite: 'add' })
  );
  if (!props.host) return;
  ro = new ResizeObserver(replace);
  for (const s of ['.scene', '.title', '.hero']) ro.observe(props.host.querySelector(s));
  addEventListener('resize', replace, { passive: true });
});
watch(() => !!deck.value, inStep, { flush: 'post' });

// ---- The year, the tag and the tap --------------------------------------------------------------
const opened = ref(wasOpened());
const over = ref(false);
const early = ref(false);
const going = ref(false);
const struck = ref(false);
let timer = 0;
let strikeTimer = 0;
let earlyTimer = 0;

// Once opened, its lid lies beside it on the deck. On the rod there is nowhere to lay a lid, so it
// hangs closed and quiet (the art's 'wait').
function rest() {
  if (left.value) phase.value = resting();
  else if (opened.value) phase.value = deck.value ? 'open' : 'wait';
  else phase.value = 'ready';
}
watch(() => !!deck.value, rest);
function tick() {
  const before = left.value;
  left.value = untilOpen();
  if (before && !left.value) {
    struck.value = true;
    strikeTimer = setTimeout(() => (struck.value = false), 2600);
  }
  rest();
  over.value = !newYearOn();
  timer = setTimeout(tick, lastDay() ? (left.value % 1000) + 5 : 60e3);
}
left.value = untilOpen();
tag.value = null; // the art's own tag is the Lounge's; this one is part of the button
tick();

const waiting = computed(() => left.value > 0 && phase.value === 'wait');
const big = computed(() => {
  if (struck.value) return year;
  return left.value > 0 && left.value <= FINAL_MS ? Math.ceil(left.value / 1000) : 0;
});
const clock = computed(() => {
  const s = Math.ceil(left.value / 1000);
  const two = (n) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
});
const words = computed(() => {
  if (early.value) return ['Not yet!', lastDay() ? 'It opens at 8 PM' : 'It opens on 31 Dec'];
  const time = left.value && (lastDay() ? clock.value : `${daysLeft()} days`);
  const first = left.value ? `${year} in ${time}` : 'Happy New Year!';
  if (going.value) return [first, 'Opening…'];
  if (waiting.value) return [first, lastDay() ? 'Gift opens at 8 PM' : 'A gift for 31 Dec'];
  if (left.value) return [first, 'Open your gift early'];
  return [first, opened.value ? 'See it again' : 'Open your gift'];
});
const label = computed(() => {
  if (waiting.value) return `A New Year gift from ${HOUSE}. It opens at 8 PM on 31 December`;
  if (left.value) return `Open your gift early: a New Year greeting from ${HOUSE}`;
  return opened.value
    ? 'See it again: the New Year greeting'
    : `Open your gift: a New Year greeting from ${HOUSE}`;
});

// The gift page's code, fetched when a hand comes near it.
const warm = () => import('../../pages/GiftPage.vue').catch(() => {});

const router = useRouter();
async function tap() {
  if (going.value) return;
  if (waiting.value) {
    clearTimeout(earlyTimer);
    early.value = true;
    earlyTimer = setTimeout(() => (early.value = false), 3200);
    return;
  }
  going.value = true;
  tapped.value = true;
  const real = !untilOpen();
  const landed = sail();
  try {
    if (await router.push({ name: 'Gift', query: { from: HOUSE } })) throw new Error('stayed');
    if (real) markOpened();
  } catch {
    // Offline, or they went elsewhere meanwhile (App.vue says so when it is the connection).
    tapped.value = false;
    going.value = false;
    landed();
  }
}

// The page change becomes the gift's trip: the names on both pages (GiftRiver.vue) carry the gift
// and the boat from day to night, onto the deck if it hung from the rod. The boat goes along only when all of
// it shows: on a short screen the scene crops it, and a named element is drawn uncropped.
function sail() {
  const root = document.documentElement;
  const landed = () => delete root.dataset.sail;
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return landed;
  const boat = document.querySelector('.pat .boat')?.getBoundingClientRect();
  const scene = document.querySelector('.pat .scene')?.getBoundingClientRect();
  root.dataset.sail = boat && scene && boat.top > scene.top && boat.left > 0 ? 'boat' : 'gift';
  document.addEventListener('pagetransitionend', landed, { once: true });
  return landed;
}

onBeforeUnmount(() => {
  clearTimeout(timer);
  clearTimeout(strikeTimer);
  clearTimeout(earlyTimer);
  dips.forEach((dip) => dip.cancel());
  ro?.disconnect();
  removeEventListener('resize', replace);
  cancelAnimationFrame(again);
  phase.value = resting();
});
</script>

<style scoped>
.house-gift {
  --g: clamp(88px, 8vw, 116px); /* on the deck, place() sets it */
  --rope: clamp(44px, 5vw, 70px);
  position: absolute;
  z-index: 5;
  top: calc(var(--rod-h) - 8px);
  left: calc(var(--edge-w) + clamp(10px, 2.4vw, 44px));
  display: grid;
  justify-items: center;
  width: 176px;
}
/* The event scroll's brass peg. */
.peg {
  position: absolute;
  top: 0;
  width: 14px;
  height: 14px;
  border: 2px solid var(--pi);
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, var(--pmari-soft), var(--pmari) 60%);
  pointer-events: none;
}
.hit {
  position: relative;
  margin-top: 6px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: none;
  font: inherit;
  color: var(--pi);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
/* Only the picture sways; what is tapped keeps still. */
.swing {
  display: grid;
  justify-items: center;
  transform-origin: 50% 0;
}
.hung:not(.still) .swing {
  animation:
    let-down 0.8s var(--ease-out) backwards,
    sway 5.2s ease-in-out 0.8s infinite alternate;
}
.cord {
  width: 2px;
  /* Down behind the bow, to its knot. */
  height: calc(var(--rope) + var(--g) * 0.16);
  margin-bottom: calc(var(--g) * -0.16);
  background: var(--pi);
}
/* The box and its lid; the art (NewYearGift) sizes the box and lets the lid stand above it. */
.gift {
  position: relative;
  display: block;
  width: var(--g);
  height: calc(var(--g) * 0.947);
  transition: translate 0.25s var(--ease-out);
}
.gift :deep(.ng) {
  left: 0;
  bottom: 0;
  width: 100%;
}
.hit:hover .gift {
  translate: 0 -3px;
}
.gift.shake {
  animation: shake 0.62s ease-out;
}
/* Paper on a thread, tied to the box. */
.tag {
  position: relative;
  display: grid;
  gap: 1px;
  margin-top: 12px;
  padding: 6px 13px 7px;
  border: 1.5px solid var(--pi);
  border-radius: 7px;
  background: var(--pcard);
  box-shadow: 0 5px 12px -4px color-mix(in srgb, var(--pi) 55%, transparent);
  font-size: 14px;
  font-weight: 650;
  line-height: 1.25;
  white-space: nowrap;
  color: var(--pv);
  rotate: -2deg;
}
.tag::before {
  content: '';
  position: absolute;
  bottom: 100%;
  left: 50%;
  width: 1.5px;
  height: 14px;
  background: var(--pi);
}
.tag b {
  font-size: 15.5px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  color: var(--pi);
}
.hit:hover .tag > span {
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* ---- On the deck ---- */
.deck .hit {
  margin-top: 0;
}
.deck :is(.cord, .peg) {
  display: none;
}
.deck .ride {
  transform-origin: var(--px) var(--py);
}
.deck:not(.still) .ride {
  animation: ride 4s ease-in-out infinite; /* HomePage's boat-rock; inStep() keeps them together */
}
.deck:not(.still) .gift:not(.shake) {
  transform-origin: 50% 100%;
  animation: board 0.75s both;
}
/* The bow's ribbon, over the side of the boat and down to the tag on the water. */
.deck .tag {
  z-index: 1;
  margin-top: var(--thread);
  transform-origin: 50% calc(var(--thread) * -1);
}
.deck .tag::before {
  width: 5px;
  height: calc(var(--thread) + 2px);
  margin-left: -2.5px;
  border: solid var(--pi);
  border-width: 0 1px;
  background: var(--pmari);
}
.deck:not(.still) .tag {
  animation:
    unfurl 0.5s var(--ease-out) 0.62s backwards,
    dangle 4.4s ease-in-out 1.1s infinite alternate;
}

/* The last ten seconds, then the year. */
.big {
  margin-top: 4px;
  font-size: 92px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--pv);
  -webkit-text-stroke: 8px var(--pcard);
  paint-order: stroke fill;
}
.big.year {
  font-size: 76px;
}
/* On the deck: in the open sky over the gift, or, on a short screen, on the water in the tag's place. */
.deck .big {
  margin-top: calc(var(--thread) - 4px);
  font-size: var(--big);
}
.deck.sky .big {
  position: absolute;
  bottom: calc(100% + var(--lift));
  left: 50%;
  margin: 0;
  translate: -50% 0;
  pointer-events: none;
}
.deck.sky .big.year {
  font-size: calc(var(--big) * 0.9);
}
.deck:not(.sky) .big.year {
  font-size: 54px;
}
.house-gift:not(.still) .big {
  animation: beat 0.4s var(--ease-spring) both;
}
/* Scrolled away: nothing moves. */
.away .swing,
.away .tag,
.away .gift :deep(*) {
  animation-play-state: paused;
}

/* Let down from the peg: nothing of it shows above the rod. */
@keyframes let-down {
  from {
    opacity: 0;
    translate: 0 -46px;
    clip-path: inset(46px -80px -80px);
  }
  to {
    clip-path: inset(0 -80px -80px);
  }
}
/* Lowered fast, it lands, squashes and settles. */
@keyframes board {
  0% {
    opacity: 0;
    transform: translateY(var(--drop)) rotate(-5deg);
    animation-timing-function: cubic-bezier(0.55, 0.05, 0.85, 0.5);
  }
  25% {
    opacity: 1;
  }
  56% {
    transform: none;
    animation-timing-function: ease-out;
  }
  70% {
    transform: scale(1.09, 0.86);
    animation-timing-function: ease-in-out;
  }
  86% {
    transform: scale(0.97, 1.04);
  }
  100% {
    transform: none;
  }
}
@keyframes ride {
  0%,
  100% {
    transform: translateY(0) rotate(0);
  }
  50% {
    transform: translateY(-1.5px) rotate(0.6deg);
  }
}
@keyframes unfurl {
  from {
    opacity: 0;
    transform: scaleY(0.2);
  }
}
@keyframes dangle {
  from {
    transform: rotate(-1.4deg);
  }
  to {
    transform: rotate(1.4deg);
  }
}
@keyframes sway {
  from {
    transform: rotate(-1.6deg);
  }
  to {
    transform: rotate(1.6deg);
  }
}
@keyframes beat {
  from {
    opacity: 0;
    scale: 1.45;
  }
}
@keyframes shake {
  15% {
    transform: rotate(-7deg);
  }
  35% {
    transform: rotate(6deg);
  }
  55% {
    transform: rotate(-4deg);
  }
  78% {
    transform: rotate(2deg);
  }
}

/* Phones: in the clear paper beside the crest, above the name. */
@media (max-width: 760px) {
  .house-gift {
    --g: 48px;
    --rope: 16px;
    left: var(--edge-w);
    width: calc(50% - var(--edge-w) - 36px);
  }
  .tag {
    margin-top: 7px;
    padding: 3px 7px 4px;
    font-size: 11.5px;
    line-height: 1.2;
  }
  .tag::before {
    height: 9px;
  }
  .tag b {
    font-size: 12.5px;
  }
  .big {
    margin-top: 0;
    font-size: 46px;
    -webkit-text-stroke-width: 5px;
  }
  .big.year {
    font-size: 42px;
  }
}
</style>
