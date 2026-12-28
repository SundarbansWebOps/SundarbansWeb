<!--
  Home — "Pat". Bengal's patuas sing a story while unrolling a painted scroll
  (a pat) panel by panel; this page is the house's pat. On load the roll drops from the top rod and
  unrolls the title panel: the mangrove plate goes down as black keylines and the colour follows
  behind the brush, a line-drawn tiger walks in and is coloured, the name is brushed on and the
  degree is lettered into a cartouche. Scrolling keeps unrolling: the roll rides the bottom edge of
  the screen, turning and thinning, and each feature is the next panel, its figure painting itself
  in as it arrives. The plates are generated patachitra (landing-assets/v2), split into moving parts
  in pat.js / PatFigure.vue; every number is computed from the site's data.
-->
<template>
  <main
    id="main-content"
    tabindex="-1"
    ref="root"
    class="pat"
    :class="{ rolling, ff, settled, rm: RM }"
    :style="{ '--brush': `url(${ASSET.brush})`, '--brush-v': `url(${ASSET.brushV})` }"
  >
    <div ref="scrollEl" class="scroll" @animationend.self="unrolled">
      <div class="rod" aria-hidden="true" />
      <!-- Desktop: the next event hangs from the rod and unrolls with the scroll. -->
      <EventScroll :rolling="rolling" :still="instant || RM" />

      <div class="paper">
        <!-- Subtle winter-night snowfall (dark mode only, disabled under reduced motion) -->
        <div v-if="isNight" class="snow" aria-hidden="true">
          <i
            v-for="f in FLAKES"
            :key="f.id"
            :style="{
              left: `${f.x}%`,
              width: `${f.s}px`,
              height: `${f.s}px`,
              opacity: f.o,
              animationDuration: `${f.d}s`,
              animationDelay: `${f.dl}s`,
              '--drift': `${f.dr}px`,
            }"
          />
        </div>
        <!-- ============ Title panel ============ -->
        <section ref="heroEl" class="hero" aria-labelledby="pat-title">
          <div class="band" aria-hidden="true" />
          <div ref="sceneEl" class="scene" aria-hidden="true">
            <img
              class="forest ink"
              :src="forestSrc"
              :srcset="forestSet"
              sizes="100vw"
              alt=""
              fetchpriority="high"
            />
            <div class="forest color">
              <img
                ref="forestEl"
                :src="forestSrc"
                alt=""
                fetchpriority="high"
                @load="forestLoaded"
              />
              <canvas ref="waterEl" class="water" />
            </div>
            <!-- Moving fireflies dancing gently around the snowy mangrove trees (night mode only) -->
            <div v-if="isNight" class="fireflies" aria-hidden="true">
              <i
                v-for="f in FIREFLIES"
                :key="f.id"
                :style="{
                  left: `${f.x}%`,
                  top: `${f.y}%`,
                  width: `${f.s}px`,
                  height: `${f.s}px`,
                  '--fx': `${f.dx}px`,
                  '--fy': `${f.dy}px`,
                  animationDuration: `${f.d}s, ${f.p}s`,
                  animationDelay: `${f.dl}s, ${f.pdl}s`,
                }"
              />
            </div>
            <div class="boat">
              <span v-if="isNight" class="boat-lantern-water" aria-hidden="true" />
              <img class="boat-refl" :src="boatSrc" alt="" draggable="false" decoding="async" />
              <img class="boat-art" :src="boatSrc" alt="" draggable="false" decoding="async" />
              <span v-if="isNight" class="boat-lantern-glow" aria-hidden="true" />
            </div>
            <div class="stage">
              <img class="bank" :src="bankSrc" alt="" draggable="false" decoding="async" />
              <div class="walk">
                <div class="bob">
                  <PatFigure
                    :fig="FIGS.tiger"
                    name="tiger"
                    sketch
                    :paint="tigerPaint"
                    :instant="instant"
                    :live="heroLive && settled"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="title">
            <!-- Only the lettering drifts with the pointer. The notice stays out of the moving layer:
                 a composited card re-placed at fractional device pixels on every move is resampled
                 soft (seen at 125% display scale). -->
            <div class="drift">
              <span class="seal" aria-hidden="true">
                <svg viewBox="0 0 100 100">
                  <circle class="ring" cx="50" cy="50" r="46" />
                  <circle class="dots" cx="50" cy="50" r="40.5" />
                </svg>
                <img :src="CREST" alt="" width="64" height="64" />
              </span>
              <h1 id="pat-title">
                <span class="w w1">Sundarbans</span>
                <span class="w w2">House</span>
              </h1>
              <p class="cartouche">
                <svg viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true">
                  <path class="fill" d="M24 3 H276 A20 20 0 0 1 276 43 H24 A20 20 0 0 1 24 3 Z" />
                  <path
                    class="rule"
                    pathLength="1"
                    d="M24 3 H276 A20 20 0 0 1 276 43 H24 A20 20 0 0 1 24 3 Z"
                  />
                </svg>
                <span>IIT Madras BS <i aria-hidden="true" /> since 2021</span>
              </p>
              <p class="line">एकत्र उदयामः, सहैव प्रज्वलामः।</p>
            </div>
            <NextEventNotice class="narrow-only" :ready="settled" :still="RM" />
          </div>
          <div class="band" aria-hidden="true" />
        </section>

        <!-- ============ Resources ============ -->
        <section
          id="pat-resources"
          ref="resEl"
          class="panel res"
          :class="{ seen: seen.res }"
          aria-labelledby="pat-h-res"
        >
          <div class="art">
            <PatFigure
              :fig="FIGS.reader"
              name="reader"
              :paint="seen.res"
              :instant="RM"
              :live="live.res"
            />
          </div>
          <div class="copy">
            <h2 id="pat-h-res" class="brushed">Resources</h2>
            <p class="lede">Every past paper and set of notes, sorted by course and exam.</p>
            <dl class="stats">
              <div v-for="s in STATS.res" :key="s.label">
                <dt>{{ s.label }}</dt>
                <dd>{{ shown[s.key] }}</dd>
              </div>
            </dl>
            <PatSearch />
            <RouterLink class="cta" to="/resources">
              Open Resources <LineIcon name="arrow" />
            </RouterLink>
          </div>
        </section>

        <div class="band" aria-hidden="true" />

        <!-- ============ Events ============ -->
        <section
          id="pat-events"
          ref="evEl"
          class="panel ev flip"
          :class="{ seen: seen.ev, live: live.ev }"
          aria-labelledby="pat-h-ev"
        >
          <div class="art">
            <PatFigure
              :fig="FIGS.drummers"
              name="drummers"
              :paint="seen.ev"
              :instant="RM"
              :live="live.ev"
            />
            <svg class="beat" viewBox="0 0 100 100" aria-hidden="true">
              <circle v-for="k in 3" :key="k" cx="50" cy="50" r="30" :style="{ '--k': k }" />
            </svg>
          </div>
          <div class="copy">
            <h2 id="pat-h-ev" class="brushed">Events</h2>
            <p class="lede">
              Every event the house has run, from talks to tournaments, month by month.
            </p>
            <dl class="stats">
              <div v-for="s in STATS.ev" :key="s.label">
                <dt>{{ s.label }}</dt>
                <dd>{{ shown[s.key] }}</dd>
              </div>
            </dl>
            <RouterLink class="cta" to="/events">
              See the archive <LineIcon name="arrow" />
            </RouterLink>
          </div>
          <div class="posters">
            <PatPosters :live="live.ev" />
          </div>
        </section>

        <div class="band" aria-hidden="true" />

        <!-- ============ House ============ -->
        <section
          id="pat-house"
          ref="houseEl"
          class="panel house"
          :class="{ seen: seen.house }"
          :style="{ '--arrive': arrive }"
          aria-labelledby="pat-h-house"
        >
          <div class="art">
            <PatFigure
              :fig="FIGS.gathering"
              name="gathering"
              :paint="seen.house"
              :instant="RM"
              :live="live.house"
            />
          </div>
          <div class="copy">
            <h2 id="pat-h-house" class="brushed">House</h2>
            <p class="lede">
              Who we are, who runs the house, and the cities where we meet in person.
            </p>
            <dl class="stats">
              <div v-for="s in STATS.house" :key="s.label">
                <dt>{{ s.label }}</dt>
                <dd>{{ shown[s.key] }}</dd>
              </div>
            </dl>
            <h3>Where we meet</h3>
            <ul class="places">
              <li v-for="(r, i) in regions" :key="r.id" :style="{ '--i': i }">
                {{ r.name }} <small class="mono">{{ r.items.length }}</small>
              </li>
            </ul>
            <h3>Upper House Council</h3>
            <ul class="council">
              <li v-for="(pp, i) in upper" :key="pp.id" :style="{ '--i': i }">
                <span class="roundel" aria-hidden="true">
                  <img :src="portrait.card(pp.img)" alt="" loading="lazy" decoding="async" />
                  <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" /></svg>
                </span>
                <b>{{ pp.name }}</b>
                <small>{{ pp.role }}</small>
              </li>
            </ul>
            <RouterLink class="cta" to="/house">
              Meet the house <LineIcon name="arrow" />
            </RouterLink>
          </div>
        </section>

        <div class="band" aria-hidden="true" />

        <!-- ============ Teams ============ -->
        <section
          id="pat-teams"
          ref="teamsEl"
          class="panel teams"
          :class="{ seen: seen.teams, live: live.teams }"
          aria-labelledby="pat-h-teams"
        >
          <div class="copy head">
            <h2 id="pat-h-teams" class="brushed">Teams</h2>
            <p class="lede">
              How the house works: the councils, the communities and the teams behind it.
            </p>
            <dl class="stats">
              <div v-for="s in STATS.teams" :key="s.label">
                <dt>{{ s.label }}</dt>
                <dd>{{ shown[s.key] }}</dd>
              </div>
            </dl>
          </div>
          <div class="art">
            <PatFigure
              :fig="FIGS.rowers"
              name="rowers"
              :paint="seen.teams"
              :instant="RM"
              :live="live.teams"
            />
            <span
              v-for="c in PLACES"
              :key="c.n"
              class="marker"
              :style="{ left: `${c.at[0]}%`, top: `${c.at[1]}%` }"
              aria-hidden="true"
              >{{ c.n }}</span
            >
          </div>
          <ol class="places">
            <li v-for="c in PLACES" :key="c.n" :style="{ '--i': c.n }">
              <span class="num" aria-hidden="true">{{ c.n }}</span>
              <small>{{ c.where }}</small>
              <b
                >{{ c.who }} <span class="mono">{{ c.count }}</span></b
              >
              <p>{{ c.what }}</p>
            </li>
          </ol>
          <RouterLink class="cta" to="/teams#how">
            See how it works <LineIcon name="arrow" />
          </RouterLink>
        </section>

        <div class="band" aria-hidden="true" />

        <!-- ============ Close ============ -->
        <section class="panel close" aria-label="Stay in touch">
          <p>Hear about the next event, meetup and set of notes first.</p>
          <a class="cta wa" :href="WHATSAPP" target="_blank" rel="noopener">
            <LineIcon name="wa" /> Join the WhatsApp channel
          </a>
        </section>
      </div>

      <div v-if="rolling" class="roll intro" aria-hidden="true" />
      <div class="roll end" :class="{ away: scrolled }" aria-hidden="true">
        <span class="cue">Scroll to unroll</span>
      </div>
    </div>
    <EventSheet :list="sheetList" />
  </main>
</template>

<script setup>
import CREST from '../assets/crest.webp';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { takeLaunchCut } from '../lib/launch.js';
import EventScroll from '../components/site/EventScroll.vue';
import EventSheet from '../components/site/EventSheet.vue';
import LineIcon from '../components/site/LineIcon.vue';
import NextEventNotice from '../components/site/NextEventNotice.vue';
import PatFigure from '../components/site/PatFigure.vue';
import PatPosters from '../components/site/PatPosters.vue';
import PatSearch from '../components/site/PatSearch.vue';
import { ASSET, FIGS, FOREST } from '../lib/pat.js';
import { nav } from '../lib/store.js';
import { theme } from '../lib/theme.js';
import { courses, WHATSAPP } from '../lib/courses.js';
import {
  byId,
  events,
  ev,
  live as liveEvents,
  loadPublicEvents,
  publicCatalog,
  upcoming as upcomingEvents,
  WINGS,
} from '../lib/events.js';
import { meetupCount, photoCount, portrait, regions, upper, lower } from '../lib/house.js';
import { COMMUNITIES, TEAMS } from '../data/teams.js';

const isNight = computed(() => theme.value === 'dark');
const forestSrc = computed(() => (isNight.value ? ASSET.forestWinter : ASSET.forest));
const forestSet = computed(() =>
  isNight.value
    ? `${ASSET.forestWinter800} 800w, ${ASSET.forestWinter} 1400w`
    : `${ASSET.forest800} 800w, ${ASSET.forest} 1400w`
);
const boatSrc = computed(() => (isNight.value ? ASSET.boatWinter : ASSET.boat));
const bankSrc = computed(() => (isNight.value ? ASSET.bankWinter : ASSET.bank));

// Gentle drifting fireflies tucked among the left and right mangrove branches in night mode.
const FIREFLIES = [
  { id: 0, x: 10.5, y: 38, s: 5.5, dx: 18, dy: -14, d: 7.4, p: 2.9, dl: -1.2, pdl: -0.4 },
  { id: 1, x: 16.5, y: 46, s: 4.5, dx: -14, dy: 12, d: 6.2, p: 2.4, dl: -3.1, pdl: -1.1 },
  { id: 2, x: 7.2, y: 52, s: 4.0, dx: 12, dy: -16, d: 8.6, p: 3.3, dl: -4.5, pdl: -2.0 },
  { id: 3, x: 21.0, y: 32, s: 4.5, dx: -16, dy: 10, d: 7.8, p: 2.7, dl: -2.3, pdl: -0.8 },
  { id: 4, x: 13.5, y: 63, s: 3.8, dx: 20, dy: -10, d: 9.1, p: 3.5, dl: -5.4, pdl: -1.6 },
  { id: 5, x: 24.5, y: 58, s: 4.2, dx: -12, dy: -12, d: 6.8, p: 2.6, dl: -0.9, pdl: -2.4 },
  { id: 6, x: 87.5, y: 42, s: 5.5, dx: -18, dy: -12, d: 7.6, p: 3.0, dl: -2.8, pdl: -0.5 },
  { id: 7, x: 81.2, y: 36, s: 4.6, dx: 14, dy: 14, d: 6.5, p: 2.5, dl: -4.1, pdl: -1.7 },
  { id: 8, x: 91.5, y: 55, s: 4.0, dx: -12, dy: -16, d: 8.3, p: 3.2, dl: -1.5, pdl: -2.3 },
  { id: 9, x: 77.0, y: 49, s: 4.4, dx: 16, dy: -10, d: 7.2, p: 2.8, dl: -5.2, pdl: -0.9 },
  { id: 10, x: 84.5, y: 64, s: 3.8, dx: -18, dy: 10, d: 9.4, p: 3.6, dl: -3.7, pdl: -1.4 },
  { id: 11, x: 74.0, y: 60, s: 4.2, dx: 14, dy: -12, d: 6.9, p: 2.3, dl: -0.6, pdl: -1.9 },
  { id: 12, x: 18.8, y: 24, s: 3.6, dx: 10, dy: 12, d: 8.0, p: 3.1, dl: -3.4, pdl: -0.3 },
  { id: 13, x: 82.8, y: 25, s: 3.6, dx: -12, dy: 10, d: 8.4, p: 3.4, dl: -2.1, pdl: -1.5 },
];

// Subtle deterministic snowfall for Winter Night mode — light, calm and uncrowded.
const FLAKES = Array.from({ length: 34 }, (_, i) => {
  const h = (n) => Math.abs(Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453) % 1;
  return {
    id: i,
    x: (h(1) * 98 + 1).toFixed(2),
    s: (1.8 + h(2) * 2.8).toFixed(1),
    o: (0.28 + h(3) * 0.44).toFixed(2),
    d: (11 + h(4) * 13).toFixed(1),
    dl: (-h(5) * 22).toFixed(1),
    dr: Math.round((h(6) - 0.5) * 56),
  };
});

// The event sheet opened from the next-event notice pages through what is on air and coming up.
// A deep link to any other event still opens, alone.
const happening = computed(() => [...liveEvents, ...upcomingEvents]);
const sheetList = computed(() => {
  if (happening.value.some((e) => e.id === ev.open)) return happening.value;
  return byId[ev.open] ? [byId[ev.open]] : [];
});

// ---- Numbers, all from the data ------------------------------------------------------------
const sum = (f) => courses.reduce((n, c) => n + f(c), 0);
const TOTALS = {
  courses: courses.length,
  papers: sum((c) => c.pyqs.length),
  notes: sum((c) => c.notes.length),
  events: events.length,
  wings: Object.keys(WINGS).length,
  seasons: new Set(events.filter((e) => e.y != null).map((e) => e.y)).size,
  regions: regions.length,
  meetups: meetupCount,
  photos: photoCount,
  seats: upper.length + lower.length,
  communities: COMMUNITIES.length,
  teams: TEAMS.length,
};
const STATS = {
  res: [
    { key: 'courses', label: 'courses' },
    { key: 'papers', label: 'past papers' },
    { key: 'notes', label: 'sets of notes' },
  ],
  ev: [
    { key: 'events', label: 'events' },
    { key: 'wings', label: 'wings' },
    { key: 'seasons', label: 'seasons' },
  ],
  house: [
    { key: 'regions', label: 'regions' },
    { key: 'meetups', label: 'meetups' },
    { key: 'photos', label: 'photos' },
  ],
  teams: [
    { key: 'seats', label: 'council seats' },
    { key: 'communities', label: 'communities' },
    { key: 'teams', label: 'teams' },
  ],
};

// The snake-boat as the house: who sits where. `at` is the marker's spot on the plate (%).
const names = (list) => list.map((x) => x.name).join(', ');
const PLACES = [
  {
    n: 1,
    at: [86, 9],
    where: 'At the helm',
    who: 'Upper House Council',
    count: upper.length,
    what: `${upper.map((p) => p.role).join(', ')}: they steer the house.`,
  },
  {
    n: 2,
    at: [38, 91],
    where: 'At the oars',
    who: 'Lower House Council',
    count: lower.length,
    what: 'A coordinator for each region, pulling together.',
  },
  {
    n: 3,
    at: [9.5, 30],
    where: 'On the drum',
    who: 'Communities',
    count: COMMUNITIES.length,
    what: `${names(COMMUNITIES)} set the beat with events.`,
  },
  {
    n: 4,
    at: [63, 74],
    where: 'In the hull',
    who: 'Teams',
    count: TEAMS.length,
    what: `${names(TEAMS)} keep the boat seen and afloat.`,
  },
];

// ---- Intro ----------------------------------------------------------------------------------
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const RM = ref(motionPreference.matches);
// Straight from the launch film, whose last frame is this page composed: no intro.
const composed = RM.value || takeLaunchCut();
const rolling = ref(!composed);
const ff = ref(composed);
const instant = ref(composed);
const settled = ref(composed);
const tigerPaint = ref(composed);
const timers = [];
const later = (ms, f) => timers.push(setTimeout(f, ms));

function unrolled(e) {
  if (e.animationName.includes('unroll')) rolling.value = false;
}
// Any input during the intro jumps straight to the composed title panel.
function fastForward() {
  timers.forEach(clearTimeout);
  ff.value = true;
  rolling.value = false;
  instant.value = true;
  tigerPaint.value = true;
  settled.value = true;
  dropIntroListeners();
}
const INTRO_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
function dropIntroListeners() {
  for (const t of INTRO_EVENTS) removeEventListener(t, fastForward, true);
}

// ---- Panels: paint once when they arrive, loop only while on screen ---------------------------
const seen = reactive({ res: RM.value, ev: RM.value, house: RM.value, teams: RM.value });
const live = reactive({ res: false, ev: false, house: false, teams: false });
const shown = reactive(
  Object.fromEntries(Object.keys(TOTALS).map((k) => [k, RM.value ? TOTALS[k] : 0]))
);
const root = ref(null);
const scrollEl = ref(null);
const heroEl = ref(null);
const sceneEl = ref(null);
const resEl = ref(null);
const evEl = ref(null);
const houseEl = ref(null);
const teamsEl = ref(null);
const heroLive = ref(true);
const arrive = ref(RM.value ? 1 : 0);
const scrolled = ref(false);

const countRafs = new Set();
function countUp(id) {
  const t0 = performance.now();
  const keys = STATS[id].map((s) => s.key);
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / 1100);
    const e = 1 - (1 - k) ** 3;
    for (const key of keys) shown[key] = Math.round(TOTALS[key] * e);
    countRafs.delete(raf);
    if (k < 1) {
      raf = requestAnimationFrame(tick);
      countRafs.add(raf);
    }
  };
  let raf = requestAnimationFrame(tick);
  countRafs.add(raf);
}

let io;
let heroIo;
function watchPanels() {
  const els = { res: resEl.value, ev: evEl.value, house: houseEl.value, teams: teamsEl.value };
  const idOf = new Map(Object.entries(els).map(([k, el]) => [el, k]));
  io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        const id = idOf.get(en.target);
        live[id] = en.isIntersecting && !document.hidden && !RM.value;
        if (en.isIntersecting && en.intersectionRatio > 0.18 && !seen[id]) {
          seen[id] = true;
          if (!RM.value) countUp(id);
        }
      }
    },
    { threshold: [0, 0.18, 0.4] }
  );
  Object.values(els).forEach((el) => io.observe(el));
  heroIo = new IntersectionObserver(([en]) => {
    heroLive.value = en.isIntersecting;
    kickWater();
  });
  heroIo.observe(heroEl.value);
}

// ---- Scroll: the roll turns and thins; the House boats glide in -----------------------------
let scrollRaf = 0;
function onScroll() {
  if (!scrollRaf) scrollRaf = requestAnimationFrame(applyScroll);
}
function applyScroll() {
  scrollRaf = 0;
  const el = scrollEl.value;
  if (!el) return;
  const y = scrollY;
  const max = Math.max(1, el.offsetHeight - innerHeight);
  scrolled.value = y > 40;
  el.style.setProperty('--spin', `${(y * 0.9).toFixed(1)}px`);
  el.style.setProperty('--thin', (1 - Math.min(1, y / max) * 0.32).toFixed(3));
  if (!RM.value && houseEl.value) {
    const r = houseEl.value.getBoundingClientRect();
    const k = (innerHeight - r.top) / (innerHeight * 0.75);
    arrive.value = Math.max(0, Math.min(1, k)).toFixed(3);
  }
}

// ---- Pointer: the tiger looks toward it; painted things shift a hair -------------------------
let ptrRaf = 0;
let ptr = null;
function onPointer(e) {
  ptr = e;
  if (!ptrRaf) ptrRaf = requestAnimationFrame(applyPointer);
}
function applyPointer() {
  ptrRaf = 0;
  const hero = heroEl.value;
  if (!hero || !heroLive.value || !ptr) return;
  const r = hero.getBoundingClientRect();
  const mx = ((ptr.clientX - r.left) / r.width) * 2 - 1;
  const my = ((ptr.clientY - r.top) / r.height) * 2 - 1;
  hero.style.setProperty('--mx', Math.max(-1, Math.min(1, mx)).toFixed(3));
  hero.style.setProperty('--my', Math.max(-1, Math.min(1, my)).toFixed(3));
  const head = hero.querySelector('.tiger .pt-head');
  if (head) {
    const h = head.getBoundingClientRect();
    const look = (h.top + h.height * 0.55 - ptr.clientY) / 320;
    hero.style.setProperty('--look', Math.max(-1, Math.min(1, look)).toFixed(3));
  }
}

// ---- Water: the plate's river rows ripple sideways; the boat is a sprite that rocks in CSS -----
const RIPPLE_Y = 805; // plate y where the river rows start (below the boat's waterline)
const forestEl = ref(null);
const waterEl = ref(null);
let geo = null;
let waterRaf = 0;
let forestReady = false;
let disposed = false;
let ro;
function forestLoaded() {
  (forestEl.value?.decode?.() ?? Promise.resolve())
    .catch(() => {})
    .finally(() => {
      if (disposed) return;
      forestReady = !!forestEl.value?.naturalWidth;
      measureWater();
      kickWater();
    });
}
watch(forestSrc, () => {
  forestReady = false;
  cancelAnimationFrame(waterRaf);
  waterRaf = 0;
  if (forestEl.value?.complete && forestEl.value.naturalWidth) forestLoaded();
});
function measureWater() {
  const scene = sceneEl.value;
  const cv = waterEl.value;
  if (!scene || !cv) return;
  const W = scene.clientWidth;
  const H = scene.clientHeight;
  if (!W || !H) {
    geo = null;
    return;
  }
  const s = Math.max(W / FOREST.w, H / FOREST.h); // object-fit: cover, anchored bottom
  const ox = (W - FOREST.w * s) / 2;
  const oy = H - FOREST.h * s;
  const top = oy + RIPPLE_Y * s;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  cv.style.top = `${top}px`;
  cv.style.height = `${H - top}px`;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round((H - top) * dpr);
  geo = { s, ox, oy, top, dpr, W, H };
  // The boat sprite is placed in plate coordinates, so it tracks object-fit: cover.
  const b = FOREST.boat;
  scene.style.setProperty('--boat-x', `${ox + b.x * s}px`);
  scene.style.setProperty('--boat-y', `${oy + b.y * s}px`);
  scene.style.setProperty('--boat-w', `${b.w * s}px`);
}
function kickWater() {
  if (RM.value || waterRaf || !forestReady || !heroLive.value || document.hidden) return;
  waterRaf = requestAnimationFrame(drawWater);
}
function drawWater(t) {
  waterRaf = 0;
  const cv = waterEl.value;
  const img = forestEl.value;
  if (disposed || RM.value || !cv || !img || !geo || !heroLive.value || document.hidden) return;
  // Responsive srcset changes can briefly reset naturalWidth while a new source loads.
  // Keep the original plate visible and wait for its load event before painting again.
  if (!img.complete || !img.naturalWidth || !img.naturalHeight || !cv.width || !cv.height) return;
  const ctx = cv.getContext('2d');
  const { s, ox, oy, top, dpr, W } = geo;
  const k = img.naturalWidth / FOREST.w; // source px per plate px
  const sec = t / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, cv.height / dpr);
  // River rows below the boat's waterline: each 2-plate-px row slides on its own sine.
  const y0 = RIPPLE_Y;
  for (let y = y0; y < FOREST.h; y += 2) {
    const amp = Math.min(1, (y - y0) / 40) * 2.4;
    const dx = Math.sin(sec * 1.25 + y * 0.075) * amp + Math.sin(sec * 0.6 + y * 0.021) * amp * 0.5;
    ctx.globalAlpha = Math.min(1, (y - y0) / 24);
    ctx.drawImage(
      img,
      0,
      y * k,
      img.naturalWidth,
      2 * k,
      ox + dx,
      oy + y * s - top,
      FOREST.w * s,
      2 * s + 0.6
    );
  }
  ctx.globalAlpha = 1;
  waterRaf = requestAnimationFrame(drawWater);
}

function onVisibility() {
  const els = { res: resEl.value, ev: evEl.value, house: houseEl.value, teams: teamsEl.value };
  for (const [id, el] of Object.entries(els)) {
    const r = el.getBoundingClientRect();
    live[id] = !RM.value && !document.hidden && r.bottom > 0 && r.top < innerHeight;
  }
  kickWater();
}
function onMotionChange(e) {
  RM.value = e.matches;
  if (RM.value) {
    fastForward();
    for (const id of Object.keys(seen)) seen[id] = true;
    for (const raf of countRafs) cancelAnimationFrame(raf);
    countRafs.clear();
    Object.assign(shown, TOTALS);
    arrive.value = 1;
    cancelAnimationFrame(waterRaf);
    waterRaf = 0;
  }
  onVisibility();
}

onMounted(() => {
  if (!publicCatalog.ready) loadPublicEvents();
  if (!composed) {
    for (const t of INTRO_EVENTS)
      addEventListener(t, fastForward, { capture: true, passive: true });
    later(1250, () => (tigerPaint.value = true));
    later(2700, () => {
      settled.value = true;
      dropIntroListeners();
    });
    later(1700, () => (rolling.value = false)); // in case animationend never fires
  }
  motionPreference.addEventListener('change', onMotionChange);
  watchPanels();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  ro = new ResizeObserver(() => {
    measureWater();
    kickWater();
  });
  ro.observe(sceneEl.value);
  if (forestEl.value?.complete && forestEl.value.naturalWidth) forestLoaded();
  applyScroll();
});

onBeforeUnmount(() => {
  disposed = true;
  motionPreference.removeEventListener('change', onMotionChange);
  timers.forEach(clearTimeout);
  dropIntroListeners();
  io?.disconnect();
  heroIo?.disconnect();
  ro?.disconnect();
  removeEventListener('scroll', onScroll);
  removeEventListener('resize', onScroll);
  removeEventListener('pointermove', onPointer);
  document.removeEventListener('visibilitychange', onVisibility);
  cancelAnimationFrame(scrollRaf);
  cancelAnimationFrame(ptrRaf);
  cancelAnimationFrame(waterRaf);
  for (const raf of countRafs) cancelAnimationFrame(raf);
  countRafs.clear();
  waterRaf = 0;
});
</script>

<style scoped>
@property --u {
  syntax: '<length>';
  inherits: true;
  initial-value: 0px;
}

/* ---- Scroll palette: warm paper, ink & marigold in light mode; Sundarbans Midnight Forest in dark mode. ---- */
.pat {
  --pp: #efdfc4;
  --pp2: #efdfc4;
  --pcard: #f7ecd8;
  --pnavy: #efdfc4;
  --pforest: #efdfc4;
  --pi: #1d1915;
  --pi2: #54483c;
  --pv: #a52d16;
  --pmari: #eaa53c;
  --pmari-soft: #f6dcae;
  --pdark: #1d1915;
  --pline: var(--pi);
  --pshadow: none;
  --art-filter: none;
  --beat: 0.7s;
  --stroke: 2.4s;
  --edge-w: 14px;
  --tab-h: 0px;
  --rod-h: 22px;
  --roll-h: 46px;
  --band-h: 22px;
  --col: 100%;
  --panel-gut: clamp(36px, 6vw, 120px);
  --hero-h: max(520px, calc(100svh - var(--nav-h) - var(--tab-h) - var(--rod-h)));
  position: relative;
  padding: 0 0 36px;
  overflow-x: clip;
  background: var(--paper);
  color: var(--pi);
}
:root[data-theme='dark'] .pat {
  --pp: #030711;
  --pp2: #060f1e;
  --pcard: #0c1a2f;
  --pnavy: #050c19;
  --pforest: #14303e;
  --pi: #f0f5fc;
  --pi2: #b3c5d8;
  --pv: #9fc2e0;
  --pmari: #ebb055;
  --pmari-soft: #1a2e47;
  --pdark: #02050d;
  --pline: color-mix(in srgb, var(--pv) 30%, transparent);
  --pshadow: 0 18px 36px -20px color-mix(in srgb, var(--pdark) 92%, transparent);
  --art-filter: brightness(1) contrast(1.06) saturate(1.02);
  background: var(--pp);
}
.scroll {
  position: relative;
  width: var(--col);
  margin: 0 auto;
  padding-top: 0;
}

/* ---- Subtle winter-night snowfall (sparse, soft, calm, disabled on reduced motion) ---- */
.snow {
  position: absolute;
  inset: 0;
  z-index: 3;
  overflow: hidden;
  pointer-events: none;
}
.snow i {
  position: absolute;
  top: -12px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    var(--pi) 0%,
    color-mix(in srgb, var(--pv) 45%, transparent) 65%,
    transparent 100%
  );
  animation-name: snow-fall;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  will-change: transform;
}
@keyframes snow-fall {
  0% {
    transform: translate3d(0, -10px, 0);
  }
  50% {
    transform: translate3d(var(--drift, 18px), 52vh, 0);
  }
  100% {
    transform: translate3d(calc(var(--drift, 18px) * -0.4), 106vh, 0);
  }
}

/* ---- Paper: warm grain & lotus borders in light; continuous icy water & snowy forest in dark. ---- */
.paper {
  position: relative;
  isolation: isolate;
  color: var(--pi);
}
.paper::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    url('../assets/pat/edge.webp') left top / var(--edge-w) auto repeat-y,
    url('../assets/pat/edge.webp') right top / var(--edge-w) auto repeat-y,
    url('../assets/pat/grain.webp') 0 0 / 512px 512px,
    var(--pp);
  background-blend-mode: normal, normal, multiply, normal;
  filter: var(--art-filter);
}
:root[data-theme='dark'] .paper::before {
  background:
    url('../assets/pat/edge-winter.webp') left top / var(--edge-w) auto repeat-y,
    url('../assets/pat/edge-winter.webp') right top / var(--edge-w) auto repeat-y,
    url('../assets/pat/winter-bg.webp') center top / 100% auto scroll repeat-y,
    var(--pp);
  background-blend-mode: normal;
  filter: none;
}
.rolling .paper {
  clip-path: inset(0 -40px calc(100% - var(--u)) -40px);
}
.rolling .scroll {
  animation: unroll 1.45s cubic-bezier(0.55, 0.02, 0.25, 1) both;
}
@keyframes unroll {
  0% {
    --u: 0px;
  }
  82% {
    --u: calc(var(--hero-h) + 10px);
  }
  100% {
    --u: var(--hero-h);
  }
}

.band {
  height: var(--band-h);
  margin: 0 var(--edge-w);
  background: url('../assets/pat/band.webp') center / auto 100% repeat-x;
  filter: var(--art-filter);
}
:root[data-theme='dark'] .band {
  background: url('../assets/pat/band-winter.webp') center / auto 100% repeat-x;
  filter: none;
  opacity: 1;
}

/* ---- The rod at the top and the roll that carries the rest of the scroll ---- */
.rod,
.roll {
  position: relative;
  z-index: 4;
  margin: 0;
  border-radius: 99px;
}
.rod {
  height: var(--rod-h);
  background: linear-gradient(
    #3a2412 0,
    #8a4b1c 18%,
    #d99a4a 40%,
    #f3c47b 50%,
    #b8702c 72%,
    #5a3214 100%
  );
  box-shadow: 0 6px 10px -6px rgb(40 20 5 / 0.6);
}
:root[data-theme='dark'] .rod {
  background: linear-gradient(
    #0b1420 0,
    #1c2e44 22%,
    #486682 44%,
    #7f9cb6 52%,
    #2e4660 74%,
    #0b131e 100%
  );
  box-shadow: 0 8px 16px -6px color-mix(in srgb, var(--pdark) 92%, transparent);
}
.rod::before,
.rod::after,
.roll::before,
.roll::after {
  content: '';
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 18px;
  border-radius: 7px;
  border: 2px solid var(--pdark);
  background:
    linear-gradient(
      90deg,
      transparent 5px,
      var(--pdark) 5px 7px,
      transparent 7px 11px,
      var(--pdark) 11px 13px,
      transparent 13px
    ),
    linear-gradient(#7d1e0c, #c9391d 35%, #f06a3f 50%, #b8341b 70%, #6a1a0a);
}
:root[data-theme='dark'] .rod::before,
:root[data-theme='dark'] .rod::after,
:root[data-theme='dark'] .roll::before,
:root[data-theme='dark'] .roll::after {
  background:
    linear-gradient(
      90deg,
      transparent 5px,
      var(--pdark) 5px 7px,
      transparent 7px 11px,
      var(--pdark) 11px 13px,
      transparent 13px
    ),
    linear-gradient(#241317, #5b3036 35%, #8b555c 50%, #4a252a 72%, #1a0d10);
}
.rod::before,
.roll::before {
  left: -2px;
}
.rod::after,
.roll::after {
  right: -2px;
}
/* The roll: layers of wound paper in light; midnight-slate roll with frost bands in dark. */
.roll {
  height: var(--roll-h);
  pointer-events: none;
  background:
    linear-gradient(
      rgb(40 22 8 / 0.55),
      rgb(40 22 8 / 0.05) 26%,
      rgb(255 250 235 / 0.4) 40%,
      transparent 58%,
      rgb(40 22 8 / 0.5) 100%
    ),
    linear-gradient(
      90deg,
      transparent 14px,
      #c9391d 14px 18px,
      var(--pmari) 18px 24px,
      var(--pcard) 24px 34px,
      var(--pmari) 34px 40px,
      transparent 40px calc(100% - 40px),
      var(--pmari) calc(100% - 40px) calc(100% - 34px),
      var(--pcard) calc(100% - 34px) calc(100% - 24px),
      var(--pmari) calc(100% - 24px) calc(100% - 18px),
      #c9391d calc(100% - 18px) calc(100% - 14px),
      transparent calc(100% - 14px)
    ),
    repeating-linear-gradient(transparent 0 5px, rgb(90 60 30 / 0.22) 5px 6px, transparent 6px 11px)
      0 var(--spin, 0px) / 100% 11px,
    var(--pp);
  box-shadow:
    0 -14px 18px -12px rgb(40 22 8 / 0.35),
    0 12px 16px -8px rgb(20 10 0 / 0.45);
}
:root[data-theme='dark'] .roll {
  background:
    linear-gradient(
      color-mix(in srgb, var(--pdark) 82%, transparent),
      color-mix(in srgb, var(--pp2) 20%, transparent) 28%,
      color-mix(in srgb, var(--pv) 16%, transparent) 44%,
      color-mix(in srgb, var(--pp) 12%, transparent) 60%,
      color-mix(in srgb, var(--pdark) 88%, transparent) 100%
    ),
    linear-gradient(
      90deg,
      transparent 14px,
      color-mix(in srgb, var(--pv) 45%, transparent) 14px 18px,
      var(--pv) 18px 24px,
      var(--pp2) 24px 34px,
      var(--pv) 34px 40px,
      transparent 40px calc(100% - 40px),
      var(--pv) calc(100% - 40px) calc(100% - 34px),
      var(--pp2) calc(100% - 34px) calc(100% - 24px),
      var(--pv) calc(100% - 24px) calc(100% - 18px),
      color-mix(in srgb, var(--pv) 45%, transparent) calc(100% - 18px) calc(100% - 14px),
      transparent calc(100% - 14px)
    ),
    repeating-linear-gradient(
        transparent 0 5px,
        color-mix(in srgb, var(--pv) 14%, transparent) 5px 6px,
        transparent 6px 11px
      )
      0 var(--spin, 0px) / 100% 11px,
    var(--pnavy);
  box-shadow:
    0 -14px 24px -10px color-mix(in srgb, var(--pdark) 90%, transparent),
    0 12px 20px -8px color-mix(in srgb, var(--pdark) 95%, transparent);
}
.roll.intro {
  position: absolute;
  top: var(--rod-h);
  left: 0;
  right: 0;
  transform: translateY(calc(var(--u) - var(--roll-h)));
}
.roll.intro {
  --spin: calc(var(--u) * 0.9);
}
.roll.end {
  position: sticky;
  bottom: var(--tab-h);
  margin-top: calc(-1 * var(--roll-h));
  transform-origin: 50% 100%;
  transform: scaleY(var(--thin, 1));
}
.rolling .roll.end {
  visibility: hidden;
}
.cue {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #3a2412;
  transform: scaleY(calc(1 / var(--thin, 1)));
  transition: opacity 0.5s;
}
:root[data-theme='dark'] .cue {
  letter-spacing: 0.16em;
  color: var(--pi);
  text-shadow: 0 1px 6px color-mix(in srgb, var(--pdark) 90%, transparent);
}
.away .cue {
  opacity: 0;
}

/* ============ Title panel ============ */
.hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: var(--band-h) minmax(0, 1fr) var(--band-h);
  height: var(--hero-h);
  --mx: 0;
  --my: 0;
}
.hero > .band:first-child {
  grid-area: 1 / 1;
}
.hero > .band:last-child {
  grid-area: 3 / 1;
}
.scene {
  position: relative;
  grid-column: 1;
  grid-row: 2;
  min-width: 0;
  min-height: 0;
  margin: 0 var(--edge-w);
  overflow: hidden;
  filter: var(--art-filter);
}
:root[data-theme='dark'] .scene {
  background: var(--pp);
  filter: none;
}
.scene::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 48% 46% at 50% 5%, var(--pp) 38%, transparent 100%);
}
:root[data-theme='dark'] .scene::after {
  background: none;
}
.forest {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.forest img,
img.forest {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 100%;
}
img.forest.ink {
  position: absolute;
  inset: 0;
  filter: url(#pat-ink);
}
:root[data-theme='dark'] img.forest.ink {
  filter: url(#pat-ink) invert(0.84) sepia(0.38) saturate(1.1) brightness(1.06);
  opacity: 0.55;
}
.water {
  position: absolute;
  left: 0;
  width: 100%;
  pointer-events: none;
}
/* Animated glowing fireflies drifting among the mangrove branches (night mode only). */
.fireflies {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  overflow: hidden;
}
.fireflies i {
  position: absolute;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgb(255 248 205 / 0.98) 0%,
    color-mix(in srgb, var(--pmari) 88%, transparent) 38%,
    color-mix(in srgb, var(--pmari) 24%, transparent) 72%,
    transparent 100%
  );
  box-shadow:
    0 0 8px 2px color-mix(in srgb, var(--pmari) 68%, transparent),
    0 0 18px 4px color-mix(in srgb, var(--pmari) 34%, transparent);
  animation-name: ff-drift, ff-pulse;
  animation-timing-function: ease-in-out, ease-in-out;
  animation-iteration-count: infinite, infinite;
  will-change: transform, opacity;
}
@keyframes ff-drift {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  33% {
    transform: translate3d(var(--fx, 14px), var(--fy, -10px), 0);
  }
  66% {
    transform: translate3d(calc(var(--fx, 14px) * -0.55), calc(var(--fy, -10px) * -0.65), 0);
  }
}
@keyframes ff-pulse {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 1;
  }
}
/* The Lounge's boatman: day sprite in light mode, lantern-bearing night sprite in dark mode. */
.boat {
  position: absolute;
  left: var(--boat-x, 30%);
  top: var(--boat-y, 60%);
  width: var(--boat-w, 30%);
  pointer-events: none;
  isolation: isolate;
}
.pat:not(.ff) .boat {
  animation: boat-in 1.6s var(--ease-out) 0.6s both;
}
.boat img {
  display: block;
  width: 100%;
  height: auto;
}
.boat-art {
  position: relative;
  z-index: 2;
  transform-origin: 50% 82%;
  -webkit-mask: linear-gradient(var(--ink) 80%, transparent 93%);
  mask: linear-gradient(var(--ink) 80%, transparent 93%);
  animation: boat-rock 4s ease-in-out infinite;
}
:root[data-theme='dark'] .boat-art {
  filter: drop-shadow(0 6px 14px color-mix(in srgb, var(--pdark) 70%, transparent));
}
/* Handheld lantern light (night mode only): controlled medium warm amber glow on lantern, hand & coat. */
.boat-lantern-glow {
  position: absolute;
  left: 58.5%;
  top: 22.85%;
  z-index: 3;
  width: 30%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  pointer-events: none;
  mix-blend-mode: screen;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--pmari) 58%, transparent) 0%,
    color-mix(in srgb, var(--pmari) 28%, transparent) 22%,
    color-mix(in srgb, var(--pmari) 10%, transparent) 46%,
    transparent 70%
  );
  animation: lantern-breathe 3.4s ease-in-out infinite;
}
/* Subtle controlled warm amber reflection column beneath the lantern on dark icy water. */
.boat-lantern-water {
  position: absolute;
  left: 58.5%;
  top: 79%;
  z-index: 0;
  width: 28%;
  height: 68%;
  transform: translateX(-50%);
  border-radius: 50%;
  pointer-events: none;
  mix-blend-mode: screen;
  background: radial-gradient(
    ellipse 52% 62% at 50% 24%,
    color-mix(in srgb, var(--pmari) 42%, transparent) 0%,
    color-mix(in srgb, var(--pmari) 18%, transparent) 42%,
    transparent 76%
  );
  -webkit-mask: repeating-linear-gradient(to bottom, var(--ink) 0 3px, transparent 3px 6px);
  mask: repeating-linear-gradient(to bottom, var(--ink) 0 3px, transparent 3px 6px);
  animation: lantern-shimmer 3.2s ease-in-out infinite;
}
.boat-refl {
  position: absolute;
  inset: 0;
  z-index: 1;
  transform: scaleY(-0.7);
  transform-origin: 50% 82%;
  opacity: 0.5;
  mix-blend-mode: multiply;
  -webkit-mask:
    linear-gradient(transparent 30%, var(--ink) 74%, var(--ink) 80%, transparent 83%),
    repeating-linear-gradient(var(--ink) 0 3px, transparent 3px 6px);
  -webkit-mask-composite: source-in;
  mask:
    linear-gradient(transparent 30%, var(--ink) 74%, var(--ink) 80%, transparent 83%),
    repeating-linear-gradient(var(--ink) 0 3px, transparent 3px 6px);
  mask-composite: intersect;
}
:root[data-theme='dark'] .boat-refl {
  opacity: 0.34;
  mix-blend-mode: screen;
  filter: brightness(0.75) saturate(1.1);
}
@keyframes lantern-breathe {
  0%,
  100% {
    opacity: 0.86;
    transform: translate(-50%, -50%) scale(0.97);
  }
  40% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.04);
  }
  72% {
    opacity: 0.9;
    transform: translate(-50%, -50%) scale(0.99);
  }
}
@keyframes lantern-shimmer {
  0%,
  100% {
    opacity: 0.65;
    transform: translateX(-50%) scaleX(0.96);
  }
  50% {
    opacity: 0.95;
    transform: translateX(-50%) scaleX(1.05);
  }
}
@keyframes boat-in {
  from {
    translate: -40% 0;
    opacity: 0;
  }
  to {
    translate: 0 0;
    opacity: 1;
  }
}
@keyframes boat-rock {
  0%,
  100% {
    transform: translateY(0) rotate(0);
  }
  50% {
    transform: translateY(-1.5px) rotate(0.6deg);
  }
}
.pat:not(.ff) .forest.color {
  -webkit-mask: var(--brush-v) no-repeat 0 100% / 100% 250%;
  mask: var(--brush-v) no-repeat 0 100% / 100% 250%;
  animation: wipe-v 1.35s cubic-bezier(0.5, 0.05, 0.3, 1) 0.5s both;
}
@keyframes wipe-v {
  to {
    -webkit-mask-position: 0 0;
    mask-position: 0 0;
  }
}
.pat.settled .forest.color {
  animation: none;
  -webkit-mask: none;
  mask: none;
}
.pat.settled .w {
  animation: none;
  -webkit-mask: none;
  mask: none;
}
.settled img.forest.ink {
  display: none;
}

/* The tiger: walks in as a line drawing, stops on the bank, is coloured in. The stage is sized by
   its width; the figure fills it. The bank is a sibling before .walk, so it stays put while the tiger
   walks onto it; its mud top sits at the paw line. Numbers are fractions of the figure's width. */
.stage {
  position: absolute;
  left: 56%;
  bottom: 17%;
  width: 13%;
  transform: translate(calc(var(--mx) * 9px), calc(var(--my) * 4px));
  transition: transform 0.8s var(--ease-out);
}
.bank {
  position: absolute;
  left: 50%;
  bottom: -16%;
  width: 140%;
  height: auto;
  transform: translateX(-50%);
  /* Toned down from the sprite's brighter ochre to sit with the plate's earth. */
  filter: saturate(0.8) brightness(0.9);
  pointer-events: none;
}
:root[data-theme='dark'] .bank {
  filter: brightness(1.02) contrast(1.08)
    drop-shadow(0 6px 12px color-mix(in srgb, var(--pdark) 72%, transparent));
}
:root[data-theme='dark'] .stage :deep(.tiger) {
  filter: brightness(0.95) contrast(1.08) saturate(1.04)
    drop-shadow(0 6px 14px color-mix(in srgb, var(--pdark) 62%, transparent));
}
.pat:not(.ff) .bank {
  animation: bank-in 0.9s var(--ease-out) 0.4s both;
}
@keyframes bank-in {
  from {
    opacity: 0;
  }
}
.pat:not(.ff) .walk {
  animation: walk 1.9s cubic-bezier(0.3, 0.1, 0.25, 1) 0.55s both;
}
@keyframes walk {
  from {
    transform: translateX(170%);
  }
}
.pat:not(.ff) .bob {
  animation: stride 0.4s ease-in-out 0.55s 4 alternate both;
}
@keyframes stride {
  from {
    transform: translateY(0) rotate(0);
  }
  to {
    transform: translateY(-2.2%) rotate(-0.7deg);
  }
}

/* Title: crest pressed like a seal, the name brushed on, the degree lettered in a cartouche. */
.title {
  position: relative;
  grid-row: 2;
  grid-column: 1;
  align-self: start;
  justify-self: center;
  display: grid;
  justify-items: center;
  gap: 10px;
  margin-top: clamp(22px, 5vh, 52px);
  padding: 0 20px;
  text-align: center;
  /* Keeps the stacking context the drifting transform used to create for the title. */
  isolation: isolate;
}
/* The card under the motto is for phones and tablets; desktop has EventScroll on the rod. */
.title > .narrow-only {
  display: none;
}
@media (max-width: 1020px) {
  .title > .narrow-only {
    display: grid;
  }
}
.drift {
  display: grid;
  justify-items: center;
  gap: inherit;
  transform: translate(calc(var(--mx) * -3px), calc(var(--my) * -2px));
  transition: transform 0.8s var(--ease-out);
}
.seal {
  position: relative;
  display: grid;
  place-items: center;
  width: 84px;
  height: 84px;
  filter: var(--art-filter);
}
:root[data-theme='dark'] .seal {
  filter: drop-shadow(0 0 20px color-mix(in srgb, var(--pmari) 46%, transparent))
    drop-shadow(0 6px 18px color-mix(in srgb, var(--pdark) 90%, transparent));
}
.seal svg {
  position: absolute;
  inset: 0;
  overflow: visible;
}
.seal .ring {
  fill: var(--pmari);
  stroke: var(--pdark);
  stroke-width: 3;
}
:root[data-theme='dark'] .seal .ring {
  fill: color-mix(in srgb, var(--pmari) 22%, var(--pnavy));
  stroke: var(--pmari);
  stroke-width: 3.5;
}
.seal .dots {
  fill: none;
  stroke: var(--pv);
  stroke-width: 4.5;
  stroke-linecap: round;
  stroke-dasharray: 0 8.48;
}
:root[data-theme='dark'] .seal .dots {
  stroke: var(--pi);
  stroke-width: 3.8;
}
.seal img {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  border: 2.5px solid var(--pdark);
  background: var(--pdark);
}
:root[data-theme='dark'] .seal img {
  border: 2.5px solid var(--pmari);
  filter: brightness(1.42) contrast(1.22) saturate(1.16);
}
.pat:not(.ff) .seal {
  animation: stamp 0.55s cubic-bezier(0.3, 1.6, 0.5, 1) 1.35s both;
}
@keyframes stamp {
  from {
    opacity: 0;
    transform: scale(1.5) rotate(-14deg);
  }
  40% {
    opacity: 1;
  }
}
h1 {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  column-gap: 0.26em;
  font-size: clamp(44px, 5.6vw, 84px);
  font-weight: 800;
  line-height: 0.95;
  letter-spacing: -0.035em;
  color: var(--pi);
}
:root[data-theme='dark'] h1 {
  text-shadow: 0 4px 24px color-mix(in srgb, var(--pdark) 82%, transparent);
}
.w2 {
  color: var(--pv);
}
:root[data-theme='dark'] .w2 {
  color: var(--pmari);
}
.w,
.brushed {
  display: inline-block;
  padding: 0.04em 0.06em 0.1em;
}
.pat:not(.ff) .w {
  -webkit-mask: var(--brush) no-repeat 100% 0 / 250% 100%;
  mask: var(--brush) no-repeat 100% 0 / 250% 100%;
  animation: wipe-h 0.75s cubic-bezier(0.5, 0.05, 0.35, 1) 0.95s both;
}
.pat:not(.ff) .w2 {
  animation-delay: 1.35s;
  animation-duration: 0.6s;
}
@keyframes wipe-h {
  to {
    -webkit-mask-position: 0 0;
    mask-position: 0 0;
  }
}
.cartouche {
  position: relative;
  margin: 2px 0 0;
  padding: 11px 34px 12px;
  font-size: clamp(14px, 1.35vw, 17px);
  font-weight: 650;
  letter-spacing: 0.02em;
  color: var(--pi);
}
.cartouche svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.cartouche .fill {
  fill: var(--pmari-soft);
}
:root[data-theme='dark'] .cartouche .fill {
  fill: color-mix(in srgb, var(--pnavy) 82%, transparent);
}
.cartouche .rule {
  fill: none;
  stroke: var(--pi);
  stroke-width: 2.2;
  vector-effect: non-scaling-stroke;
  stroke-dasharray: none;
}
:root[data-theme='dark'] .cartouche .rule {
  stroke: var(--pv);
  stroke-width: 1.8;
}
.cartouche span {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.cartouche i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pv);
}
:root[data-theme='dark'] .cartouche i {
  background: var(--pmari);
}
.pat:not(.ff) .cartouche .rule {
  /* Dashes must scale with the path during the reveal; restore the fixed-width
     solid stroke afterward so neither the delay nor the finish has a stray arc. */
  animation: draw 0.9s cubic-bezier(0.5, 0, 0.3, 1) 1.55s backwards;
}
@keyframes draw {
  from {
    vector-effect: none;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
  }
  to {
    vector-effect: none;
    stroke-dasharray: 1;
    stroke-dashoffset: 0;
  }
}
.pat:not(.ff) .cartouche .fill,
.pat:not(.ff) .cartouche span {
  animation: fade 0.5s ease-out 2.1s both;
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
.line {
  max-width: 34ch;
  margin: 2px 0 0;
  font-size: clamp(15px, 1.4vw, 18px);
  font-weight: 500;
  line-height: 1.4;
  color: var(--pi2);
}
:root[data-theme='dark'] .line {
  text-shadow: 0 2px 12px color-mix(in srgb, var(--pdark) 90%, transparent);
}
.pat:not(.ff) .line {
  animation: rise-in 0.6s var(--ease-out) 2.25s both;
}
@keyframes rise-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}

/* ============ Feature panels ============ */
.panel {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  align-items: center;
  gap: 32px clamp(40px, 7vw, 132px);
  padding: clamp(64px, 7vw, 112px) var(--panel-gut);
}
:root[data-theme='dark'] .res {
  background: radial-gradient(
    ellipse 48% 58% at 28% 52%,
    color-mix(in srgb, var(--pforest) 40%, transparent),
    transparent 74%
  );
}
:root[data-theme='dark'] .ev {
  background: radial-gradient(
    ellipse 46% 54% at 72% 42%,
    color-mix(in srgb, var(--pv) 9%, transparent),
    transparent 74%
  );
}
:root[data-theme='dark'] .house {
  background: radial-gradient(
    ellipse 48% 60% at 26% 52%,
    color-mix(in srgb, var(--pforest) 38%, transparent),
    transparent 74%
  );
}
:root[data-theme='dark'] .teams {
  background: radial-gradient(
    ellipse 64% 48% at 50% 48%,
    color-mix(in srgb, var(--pv) 8%, transparent),
    transparent 76%
  );
}
.panel.flip .art {
  order: 2;
}
.art {
  position: relative;
  width: 96%;
  max-width: 650px;
  justify-self: center;
}
/* Warm lantern-lit rim around painted figures sitting on the midnight forest ground (dark mode only) */
:root[data-theme='dark'] .panel .art::before {
  content: '';
  position: absolute;
  inset: -6%;
  z-index: 0;
  border-radius: 50%;
  pointer-events: none;
  background: radial-gradient(
    ellipse 52% 46% at 50% 54%,
    color-mix(in srgb, var(--pv) 18%, transparent) 0%,
    color-mix(in srgb, var(--pforest) 22%, transparent) 46%,
    transparent 74%
  );
}
:root[data-theme='dark'] .panel .art > :not(.marker):not(.beat) {
  position: relative;
  z-index: 1;
}
:root[data-theme='dark'] .panel .art > .marker,
:root[data-theme='dark'] .panel .art > .beat {
  z-index: 2;
}
:root[data-theme='dark'] .panel .art :deep(.fig .ink) {
  filter: url(#pat-ink) invert(0.86) sepia(0.35) saturate(1.1);
}
.copy {
  max-width: 600px;
}
.copy {
  display: grid;
  justify-items: start;
  gap: 18px;
}
h2 {
  margin: 0 0 -6px -0.06em;
  font-size: clamp(40px, 4.6vw, 66px);
  font-weight: 800;
  line-height: 0.95;
  letter-spacing: -0.035em;
  color: var(--pi);
}
h2::after {
  content: '';
  display: block;
  width: 1.3em;
  height: 0.14em;
  margin-top: 0.1em;
  border-radius: 99px;
  background:
    radial-gradient(circle, var(--pi) 0.045em, transparent 0.05em) 0 50% / 0.2em 100% repeat-x,
    transparent;
  opacity: 0.8;
}
.panel .brushed {
  -webkit-mask: var(--brush) no-repeat 100% 0 / 250% 100%;
  mask: var(--brush) no-repeat 100% 0 / 250% 100%;
}
.panel.seen .brushed {
  animation: wipe-h 0.8s cubic-bezier(0.5, 0.05, 0.35, 1) 0.25s both;
}
.rm .panel .brushed {
  -webkit-mask: none;
  mask: none;
  animation: none;
}
.lede {
  max-width: 30ch;
  margin: 0;
  font-size: clamp(18px, 1.6vw, 22px);
  font-weight: 550;
  line-height: 1.35;
  color: var(--pi);
}
.stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 30px;
  margin: 2px 0 4px;
}
.stats div {
  display: flex;
  flex-direction: column-reverse;
}
.stats dd {
  margin: 0;
  font-size: clamp(30px, 3vw, 40px);
  font-weight: 750;
  line-height: 1;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  color: var(--pv);
}
.stats dt {
  margin-top: 4px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--pi2);
}
.copy > * {
  transition:
    opacity 0.6s var(--ease-out),
    transform 0.6s var(--ease-out);
}
.panel:not(.seen) .copy > :not(h2) {
  opacity: 0;
  transform: translateY(12px);
}
.panel.seen .copy > :nth-child(2) {
  transition-delay: 0.35s;
}
.panel.seen .copy > :nth-child(3) {
  transition-delay: 0.45s;
}
.panel.seen .copy > :nth-child(n + 4) {
  transition-delay: 0.55s;
}
.res .find {
  width: 100%;
  max-width: 520px;
}

/* Painted button in light mode; lantern-amber button with soft glow in dark mode. */
.cta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 50px;
  padding: 0 22px 0 24px;
  border: 2px solid var(--pi);
  border-radius: 99px;
  background: var(--pmari);
  color: var(--pdark);
  font-size: 16px;
  font-weight: 700;
  text-decoration: none;
  box-shadow: 3px 4px 0 var(--pi);
  transition:
    transform 0.2s var(--ease-spring),
    box-shadow 0.2s var(--ease-spring),
    background 0.2s;
}
:root[data-theme='dark'] .cta {
  border: 1.5px solid var(--pmari);
  box-shadow:
    0 10px 24px -10px color-mix(in srgb, var(--pmari) 48%, transparent),
    0 4px 12px color-mix(in srgb, var(--pdark) 75%, transparent);
}
.cta .ic {
  transition: transform 0.25s var(--ease-spring);
}
.cta:hover {
  transform: translate(-1px, -2px);
  box-shadow: 5px 7px 0 var(--pi);
}
:root[data-theme='dark'] .cta:hover {
  background: var(--pv);
  border-color: var(--pv);
  box-shadow:
    0 14px 28px -10px color-mix(in srgb, var(--pmari) 58%, transparent),
    0 6px 18px color-mix(in srgb, var(--pdark) 82%, transparent);
}
.cta:hover .ic {
  transform: translateX(4px);
}
.cta:active {
  transform: translate(2px, 3px);
  box-shadow: 1px 1px 0 var(--pi);
}
:root[data-theme='dark'] .cta:active {
  transform: translate(0, 1px);
  box-shadow: 0 4px 12px color-mix(in srgb, var(--pdark) 80%, transparent);
}
.cta:focus-visible {
  outline: 3px solid var(--pv);
  outline-offset: 3px;
}
:root[data-theme='dark'] .cta:focus-visible {
  outline-color: var(--pmari);
}

/* Events: the dhak's rings keep the beat; the poster line hangs across the panel. */
.beat {
  position: absolute;
  left: 27.2%;
  top: 53%;
  width: 34%;
  translate: -50% -50%;
  overflow: visible;
  pointer-events: none;
}
.beat circle {
  fill: none;
  stroke: var(--pv);
  stroke-width: 2.5;
  stroke-dasharray: 5 7;
  opacity: 0;
  transform-origin: 50% 50%;
  filter: var(--art-filter);
}
:root[data-theme='dark'] .beat circle {
  stroke: var(--pmari);
  stroke-width: 2.2;
  filter: none;
}
.ev.live .beat circle {
  animation: ring calc(var(--beat) * 2) cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
  animation-delay: calc(var(--k) * var(--beat) * 0.66 - var(--beat) * 0.66);
}
@keyframes ring {
  0% {
    opacity: 0.85;
    transform: scale(0.35);
  }
  60%,
  100% {
    opacity: 0;
    transform: scale(1.25);
  }
}
.ev {
  padding-bottom: clamp(32px, 3.5vw, 56px);
}
/* Last in order, so the flipped art stays beside the copy instead of wrapping under the line. */
.posters {
  order: 3;
  grid-column: 1 / -1;
  margin: 10px calc(var(--edge-w) - var(--panel-gut)) 0;
}

/* House */
.house {
  --arrive: 1;
}
h3 {
  margin: 8px 0 -6px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--pv);
}
.places {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.house .places li {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 5px 11px 6px;
  border: 1.5px solid var(--pi);
  border-radius: 6px 14px 6px 14px;
  background: var(--pcard);
  color: var(--pi);
  font-size: 14.5px;
  font-weight: 600;
}
:root[data-theme='dark'] .house .places li {
  border: 1px solid var(--pline);
  box-shadow: 0 6px 14px -8px color-mix(in srgb, var(--pdark) 82%, transparent);
}
.house .places small {
  font-size: 12px;
  color: var(--pv);
}
.council {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.council li {
  display: grid;
  justify-items: center;
  gap: 2px;
  width: 112px;
  text-align: center;
}
.roundel {
  position: relative;
  width: 86px;
  height: 86px;
  margin-bottom: 6px;
  padding: 7px;
  border-radius: 50%;
  border: 2.5px solid var(--pi);
  background:
    radial-gradient(circle, var(--pv) 1.6px, transparent 2px) 0 0 / 8px 8px,
    var(--pmari);
}
:root[data-theme='dark'] .roundel {
  border: 2px solid var(--pv);
  background:
    radial-gradient(
        circle,
        color-mix(in srgb, var(--pmari) 45%, transparent) 1.4px,
        transparent 1.8px
      )
      0 0 / 8px 8px,
    var(--pcard);
  box-shadow: 0 10px 22px -10px color-mix(in srgb, var(--pdark) 90%, transparent);
}
.roundel img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 2px solid var(--pi);
  object-fit: cover;
  object-position: 50% 28%;
  background: var(--pcard);
}
:root[data-theme='dark'] .roundel img {
  border: 1.5px solid color-mix(in srgb, var(--pv) 65%, transparent);
  background: var(--pp2);
}
.roundel svg {
  position: absolute;
  inset: -9px;
  width: calc(100% + 18px);
  height: calc(100% + 18px);
  overflow: visible;
}
.roundel circle {
  fill: none;
  stroke: var(--pi);
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-dasharray: 0 7.4;
}
:root[data-theme='dark'] .roundel circle {
  stroke: color-mix(in srgb, var(--pv) 65%, transparent);
  stroke-width: 2;
}
.council b {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.2;
}
.council small {
  font-size: 12.5px;
  color: var(--pi2);
}

/* Teams: the whole house in one boat. */
.teams {
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  text-align: center;
}
.teams .copy {
  justify-items: center;
}
.teams .lede {
  max-width: 36ch;
}
.teams .art {
  width: min(100%, 1000px);
  margin-top: 6px;
}
.teams h2::after {
  margin-inline: auto;
}
.marker {
  position: absolute;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  margin: -15px 0 0 -15px;
  border: 2px solid var(--pi);
  border-radius: 50%;
  background: var(--pmari);
  color: var(--pdark);
  font-size: 14px;
  font-weight: 800;
  box-shadow: 2px 3px 0 var(--pi);
  opacity: 0;
  transform: scale(0.4);
  transition:
    opacity 0.4s,
    transform 0.5s var(--ease-spring);
}
:root[data-theme='dark'] .marker {
  border-color: var(--pdark);
  box-shadow:
    0 6px 14px color-mix(in srgb, var(--pdark) 82%, transparent),
    0 0 12px color-mix(in srgb, var(--pmari) 45%, transparent);
}
.teams.seen .marker {
  opacity: 1;
  transform: none;
  transition-delay: 1.4s;
}
.teams .places {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px 26px;
  width: 100%;
  margin: 8px 0 6px;
  padding: 0;
  list-style: none;
  text-align: left;
}
.teams .places li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-content: start;
  column-gap: 12px;
  transition:
    opacity 0.6s var(--ease-out),
    transform 0.6s var(--ease-out),
    border-color 0.25s;
  transition-delay: calc(0.6s + var(--i) * 90ms);
}
:root[data-theme='dark'] .teams .places li {
  padding: 16px;
  border: 1px solid var(--pline);
  border-radius: var(--r);
  background: color-mix(in srgb, var(--pcard) 82%, transparent);
  box-shadow: var(--pshadow);
}
:root[data-theme='dark'] .teams .places li:hover {
  border-color: color-mix(in srgb, var(--pv) 52%, transparent);
}
.teams:not(.seen) .places li {
  opacity: 0;
  transform: translateY(12px);
}
.teams .places .num {
  grid-row: span 3;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 2px solid var(--pi);
  border-radius: 50%;
  background: var(--pmari);
  color: var(--pdark);
  font-size: 14px;
  font-weight: 800;
}
:root[data-theme='dark'] .teams .places .num {
  border: 1.5px solid var(--pmari);
}
.teams .places small {
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pv);
}
.teams .places b {
  font-size: 17px;
  font-weight: 750;
  line-height: 1.25;
  color: var(--pi);
}
.teams .places b .mono {
  font-size: 14px;
  color: var(--pv);
}
.teams .places p {
  margin: 4px 0 0;
  font-size: 14.5px;
  line-height: 1.45;
  color: var(--pi2);
}

/* Close: the last panel before the roll. */
.close {
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: 18px;
  padding-block: 56px 96px;
  text-align: center;
}
:root[data-theme='dark'] .close {
  padding-block: 64px 104px;
  background: radial-gradient(
    ellipse 48% 72% at 50% 48%,
    color-mix(in srgb, var(--pforest) 36%, transparent),
    transparent 74%
  );
}
.close p {
  max-width: 26ch;
  margin: 0;
  font-size: clamp(22px, 2.2vw, 30px);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--pi);
}
.cta.wa .ic {
  width: 20px;
  height: 20px;
}

/* ============ Phones ============ */
@media (max-width: 1020px) {
  .panel {
    padding-inline: calc(var(--edge-w) + 28px);
    column-gap: 36px;
  }
  .teams .places {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .posters {
    margin-inline: -28px;
  }
}
@media (max-width: 760px) {
  .pat {
    --edge-w: 6px;
    --tab-h: calc(64px + env(safe-area-inset-bottom));
    --rod-h: 16px;
    --roll-h: 34px;
    --band-h: 16px;
    padding-bottom: 100px;
  }
  .rod,
  .roll {
    margin: 0;
  }
  .rod::before,
  .rod::after,
  .roll::before,
  .roll::after {
    width: 12px;
    border-width: 1.5px;
    background:
      linear-gradient(90deg, transparent 3px, var(--pdark) 3px 5px, transparent 5px),
      linear-gradient(#7d1e0c, #c9391d 35%, #f06a3f 50%, #b8341b 70%, #6a1a0a);
  }
  :root[data-theme='dark'] .rod::before,
  :root[data-theme='dark'] .rod::after,
  :root[data-theme='dark'] .roll::before,
  :root[data-theme='dark'] .roll::after {
    background:
      linear-gradient(90deg, transparent 3px, var(--pdark) 3px 5px, transparent 5px),
      linear-gradient(#241317, #5b3036 35%, #8b555c 50%, #4a252a 72%, #1a0d10);
  }
  .roll {
    background-size:
      100% 100%,
      100% 100%,
      100% 11px,
      auto;
  }
  .cue {
    font-size: 10.5px;
  }
  .hero {
    grid-template-rows: var(--band-h) auto minmax(0, 1fr) var(--band-h);
  }
  .hero > .band:last-child {
    grid-row: 4;
  }
  .title {
    grid-row: 2;
    margin-top: 22px;
    gap: 8px;
  }
  .seal {
    width: 68px;
    height: 68px;
  }
  .seal img {
    width: 52px;
    height: 52px;
  }
  h1 {
    font-size: clamp(40px, 12.4vw, 54px);
    flex-direction: column;
    align-items: center;
  }
  .scene::after {
    background: none;
  }
  :root[data-theme='dark'] .scene::after {
    background: none;
  }
  .scene {
    grid-row: 3;
    margin-top: 12px;
  }
  .stage {
    left: auto;
    right: 8%;
    width: 24%;
    bottom: 14%;
  }
  .panel {
    /* minmax(0, …): a bare 1fr grows to the poster line's scroll width and pushes the art off-screen. */
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
    padding: 44px calc(var(--edge-w) + 16px) 52px;
  }
  .panel.flip .art {
    order: 0;
  }
  .ev .art {
    order: 0;
  }
  .posters {
    margin-inline: -16px;
  }
  .teams .places {
    grid-template-columns: minmax(0, 1fr);
  }
  .marker {
    width: 24px;
    height: 24px;
    margin: -12px 0 0 -12px;
    font-size: 12px;
  }
  .close {
    padding-block: 40px 72px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .boat,
  .boat-art,
  .boat-lantern-glow,
  .boat-lantern-water,
  .snow i,
  .fireflies i {
    animation: none;
  }
  .snow,
  .fireflies {
    display: none;
  }
  .stage,
  .drift {
    transform: none;
    transition: none;
  }
  .copy > *,
  .places li,
  .marker {
    transition: none;
  }
  .ev.live .beat circle,
  .panel.seen .brushed {
    animation: none;
  }
  .panel .brushed {
    -webkit-mask: none;
    mask: none;
  }
}
</style>
