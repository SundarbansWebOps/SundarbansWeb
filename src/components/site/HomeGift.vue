<!--
  New Year on the public Home, for anyone who arrives (28 December to 15 January in India): the
  house's gift hangs from the big rod, across from the event scroll, with a paper tag. The tag
  counts down to midnight in India; from 8 PM on the 31st the gift opens in advance, and in the new
  year it opens as the real one. It never opens by itself here: people come for papers and events.
  A tap goes to the page a shared gift opens on (GiftPage.vue), signed by the house: night falls,
  this gift comes down onto the boat and opens there. No name is asked for until they send one on.
  Loaded by HomePage only while newYearOn() (festival.js); it also takes itself down when a page is
  left open past the last night. Art, dates and the show are the Lounge's (home/newyear/).
-->
<template>
  <div v-if="!over" class="house-gift" :class="{ away: !live, still }">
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
        <span class="gift" :class="{ shake: early }" aria-hidden="true"><NewYearGift /></span>
        <span v-if="big" :key="big" class="big" :class="{ year: big === year }">{{ big }}</span>
        <span v-else class="tag">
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
import { computed, onBeforeUnmount, ref } from 'vue';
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

defineProps({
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

const opened = ref(wasOpened());
const over = ref(false);
const early = ref(false);
const going = ref(false);
const struck = ref(false);
let timer = 0;
let strikeTimer = 0;
let earlyTimer = 0;

function tick() {
  const before = left.value;
  left.value = untilOpen();
  if (before && !left.value) {
    struck.value = true;
    strikeTimer = setTimeout(() => (struck.value = false), 2600);
  }
  // Once opened it hangs closed and quiet (the art's 'wait'): a lid cannot lie beside it here.
  phase.value = left.value ? resting() : opened.value ? 'wait' : 'ready';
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
// from the rod onto the deck, and the boat from day to night. The boat goes along only when all of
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
  phase.value = resting();
});
</script>

<style scoped>
.house-gift {
  --g: clamp(88px, 8vw, 116px);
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
.house-gift:not(.still) .swing {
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
.house-gift:not(.still) .big {
  animation: beat 0.4s var(--ease-spring) both;
}
/* Scrolled away: nothing moves. */
.away .swing,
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
    --rope: 22px;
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
