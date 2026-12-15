<!--
  Christmas on Lounge Home (festival.js christmasOn), laid over the painted scene without
  changing it, inside the scene: over the sky and the water, under the boat, the mangrove and
  your lantern or kite. Five pieces:
  - A plain golden winter sun by day, in place of the painted sun face (HomeWorld hides the
    sprite and everyone's kites over Christmas; its glow and turning rays stay).
  - A full moon for Christmas Eve, painted over the year-round crescent (HomeWorld's moon and
    the plate's): a cream disc with soft seas and craters and a wide glow. Night only; it
    swings away with the moon at daybreak and returns at nightfall.
  - Santa's sleigh and four reindeer, by night only (Santa does not fly by day): dark against
    the moon, with a trail of gold dust. It glides in across the sky once per page load (at
    the first nightfall when the page opens by day), then
    rides at the moon on a slow bob; the reindeer's legs gallop, through a few moonlit cloud
    wisps (behind it and in front of the runners) drifting on their own. It fades at daybreak
    and comes back at nightfall, like the stars.
  - Fairy lights strung across the river in shallow swags: they glow and twinkle by night and
    hang as painted beads by day.
  - By day, ornaments on long threads from the top of the sky (baubles, bells, stars), each
    swinging gently; they go with the clouds at nightfall.
  Motion budget: CSS transform/opacity loops only, paused with the hero off screen and in
  hidden tabs (motion.css); none for reduced motion; lite keeps the art and drops the
  gallop, the twinkle and the sway. Snow comes from WinterLayer: December is winter.
-->
<template>
  <div class="xm" :style="{ '--xm-d': `${delay}ms` }" aria-hidden="true">
    <!-- The winter sun (day) -->
    <div class="xm-sun">
      <svg viewBox="-50 -50 100 100">
        <defs>
          <radialGradient id="xm-sun-face" cx="0.45" cy="0.42" r="0.6">
            <stop offset="0" stop-color="#fff6cf" />
            <stop offset="0.55" stop-color="#fbd466" />
            <stop offset="1" stop-color="#f0a62e" />
          </radialGradient>
        </defs>
        <path class="sn-ray long" :d="sunRays(16, 27, 49, 5.2, 0)" />
        <path class="sn-ray short" :d="sunRays(16, 27, 39, 4.4, 11.25)" />
        <circle r="26" fill="url(#xm-sun-face)" class="sn-face" />
      </svg>
    </div>

    <!-- The full moon, over the crescent -->
    <div class="xm-moon" :class="{ rise: firstVisit }">
      <svg viewBox="-50 -50 100 100">
        <defs>
          <radialGradient id="xm-moon-face" cx="0.42" cy="0.38" r="0.62">
            <stop offset="0" stop-color="#fdf4dc" />
            <stop offset="0.68" stop-color="#f0e0b6" />
            <stop offset="1" stop-color="#d6bd8a" />
          </radialGradient>
        </defs>
        <circle class="mn-face" r="49" fill="url(#xm-moon-face)" />
        <g class="mn-sea">
          <ellipse cx="-14" cy="-12" rx="16" ry="11" transform="rotate(-20 -14 -12)" />
          <ellipse cx="12" cy="-19" rx="10" ry="7.5" />
          <ellipse cx="16" cy="9" rx="14" ry="9.5" transform="rotate(25 16 9)" />
          <ellipse cx="-8" cy="17" rx="12" ry="7.5" />
          <ellipse cx="-29" cy="6" rx="6.5" ry="9" />
        </g>
        <g class="mn-crater">
          <circle cx="23" cy="-4" r="4" />
          <circle cx="-20" cy="-24" r="3" />
          <circle cx="4" cy="27" r="3.4" />
          <circle cx="-31" cy="19" r="2.4" />
          <circle cx="31" cy="21" r="2.2" />
          <circle cx="7" cy="-35" r="2.6" />
          <circle cx="-3" cy="2" r="1.8" />
        </g>
      </svg>
    </div>

    <!-- Fairy lights across the water -->
    <div class="xm-lights">
      <svg class="xm-wire" viewBox="0 0 1000 40" preserveAspectRatio="none">
        <path :d="wire" />
      </svg>
      <i
        v-for="(b, i) in bulbs"
        :key="i"
        class="xm-bulb"
        :class="`c${b.c}`"
        :style="{
          left: `${b.x}%`,
          top: `${b.y}%`,
          '--r': `${b.r}deg`,
          '--d': `${b.d}s`,
          '--o': `${b.o}s`,
        }"
      ></i>
    </div>

    <!-- Ornaments on threads (day) -->
    <div class="xm-hang">
      <svg width="100%" height="36" class="xm-pine">
        <defs>
          <pattern id="xm-festoon" width="180" height="36" patternUnits="userSpaceOnUse">
            <path d="M0 0Q90 40 180 0" fill="none" stroke="#173e26" stroke-width="10" />
            <g
              v-for="n in 30"
              :key="n"
              :transform="`translate(${n * 6 - 3} ${20 * (1 - ((n - 15.5) / 15) ** 2)}) rotate(${(15 - n) * 1.6})`"
            >
              <path
                d="M-10-10Q-7 1 7 2Q-1-9-10-10ZM-9 10Q-7 0 7 0Q1 10-9 10Z"
                :fill="n % 2 ? '#547b34' : '#295534'"
                stroke="#143626"
              />
              <circle v-if="n % 3 === 0" r="2.6" fill="#ffcf51" stroke="#663413" />
            </g>
            <path :d="BOW" transform="translate(90 19) scale(1.2)" class="o-red" />
            <circle cx="90" cy="19" r="3" fill="#ffca51" />
          </pattern>
        </defs>
        <rect width="100%" height="36" fill="url(#xm-festoon)" />
      </svg>
      <span
        v-for="(o, i) in hangs"
        :key="i"
        class="xm-orn"
        :class="`is-${o.k}`"
        :style="{ left: `${o.x}%`, '--len': o.len, '--i': i, '--sd': `${o.sd}s` }"
      >
        <i class="xm-thread"></i>
        <svg v-if="o.k === 'bell'" viewBox="-20 -4 40 54">
          <path
            class="o-gold"
            d="M0 6C-9 6-10 16-11 26C-12 33-16 36-17 40L17 40C16 36 12 33 11 26C10 16 9 6 0 6Z"
          />
          <path class="o-hl" d="M-12 32Q0 36 12 32" />
          <circle class="o-clap" cy="44" r="4.2" />
          <g transform="translate(0 5)"><path class="o-red" :d="BOW" /></g>
        </svg>
        <svg v-else-if="o.k === 'drop'" viewBox="-14 -2 28 58">
          <defs>
            <clipPath id="xm-drop"><path :d="DROP" /></clipPath>
          </defs>
          <path class="o-snow" :d="DROP" />
          <g clip-path="url(#xm-drop)">
            <path
              v-for="y in [8, 20, 32, 44]"
              :key="y"
              class="o-stripe"
              :d="`M-16 ${y + 6}L16 ${y - 4}L16 ${y + 2}L-16 ${y + 12}Z`"
            />
          </g>
          <path class="o-line" :d="DROP" />
          <rect class="o-cap" x="-3.5" y="-1" width="7" height="5" rx="1" />
        </svg>
        <svg v-else-if="o.k === 'star'" viewBox="-20 -2 40 42">
          <path
            class="o-gold"
            d="M0 0L5.3 13.7L19 14.5L8.4 23.2L12 37L0 29.3L-12 37L-8.4 23.2L-19 14.5L-5.3 13.7Z"
          />
          <circle class="o-dot" cy="20" r="2.4" />
        </svg>
        <svg v-else viewBox="-20 -1 40 50">
          <rect class="o-cap" x="-5" y="0" width="10" height="7" rx="1.5" />
          <circle :class="o.k === 'green' ? 'o-green' : 'o-red'" cy="28" r="18" />
          <path class="o-band" d="M-17 25Q0 32 17 25L17.6 30Q0 37-17.6 30Z" />
          <circle
            v-for="d in [-12, -6, 0, 6, 12]"
            :key="d"
            class="o-dot"
            :cx="d"
            :cy="30 + Math.abs(d) * -0.12"
            r="1.4"
          />
          <path class="o-shine" d="M-10 18Q-9 12-4 10" />
        </svg>
      </span>
    </div>

    <!-- Santa's sleigh at the moon (night only) -->
    <div class="xm-sleigh" :class="{ fly: firstVisit }">
      <i class="xm-cloud c-back c-a"></i>
      <i class="xm-cloud c-back c-b"></i>
      <div class="xm-bob">
        <svg viewBox="-150 0 450 120">
          <g class="xm-dust">
            <circle
              v-for="(d, i) in dust"
              :key="i"
              :cx="d.x"
              :cy="d.y"
              :r="d.r"
              :style="{ '--o': `${d.o}s` }"
            />
          </g>
          <g class="xm-sil">
            <!-- reins -->
            <path class="xm-rein" d="M72 46Q110 60 152 60L190 52L228 44L266 36" />
            <!-- sleigh -->
            <path
              d="M8 66C5 52 11 44 22 44C27 44 29 48 29 54L96 54C102 54 104 50 106 46L113 47C111 62 101 74 83 74L22 74C13 74 9 72 8 66Z"
            />
            <path class="xm-line" d="M8 66C3 56 7 42 19 41" />
            <path
              class="xm-line"
              d="M0 86L96 86C108 86 117 80 114 71M24 74L22 86M60 74L60 86M92 74L95 86"
            />
            <!-- sack and Santa -->
            <circle cx="33" cy="42" r="11" />
            <path d="M29 33L33 27L37 33Z" />
            <circle cx="56" cy="44" r="12" />
            <circle cx="59" cy="28" r="7.5" />
            <path d="M52 25L67 23L60 11L47 17Z" />
            <circle cx="46" cy="18" r="3.2" />
            <path class="xm-line xm-arm" d="M61 42L73 46" />
            <!-- reindeer, leader last -->
            <g
              v-for="(p, i) in DEER"
              :key="i"
              :transform="`translate(${p[0]} ${p[1]})`"
              :style="{ '--g': `${i * -0.13}s` }"
            >
              <ellipse rx="13" ry="5.6" />
              <path d="M8-2L15-11L17-13L23-13L25.5-10L20-9L16-5L12 2Z" />
              <path d="M17-13L15-17L18.5-14Z" />
              <path d="M-13-2L-17.5-6L-15-1Z" />
              <path
                class="xm-line xm-antler"
                d="M17-13L14-22M15.3-18.6L11-21M19-13L20-23M19.6-19L24-21.5"
              />
              <g class="xm-legs f"><path class="xm-line" d="M9 3L16 9L21 8M7 4L11 12L15 13" /></g>
              <g class="xm-legs b">
                <path class="xm-line" d="M-9 3L-18 7L-24 4M-7 4L-13 12L-18 13" />
              </g>
            </g>
          </g>
          <circle class="xm-nose-glow" cx="280" cy="28" r="6" />
          <circle class="xm-nose" cx="280" cy="28" r="2.4" />
        </svg>
      </div>
      <i class="xm-cloud c-front c-c"></i>
      <i class="xm-cloud c-front c-d"></i>
    </div>
  </div>
</template>

<script>
/* Once per page load: the sleigh's glide in (Home remounts when you come back from Events). */
let glided = false;
</script>

<script setup>
import { computed } from 'vue';
import { BOW, seq } from './xmas-art.js';

const props = defineProps({
  phone: { type: Boolean, default: false },
  /* ms before the sleigh glides in: after Home's own arrival choreography has settled. */
  delay: { type: Number, default: 600 },
});

/* A striped glass drop, hung from its cap at the top. */
const DROP = 'M0 3C9 3 12 16 12 26C12 38 5 46 0 55C-5 46-12 38-12 26C-12 16-9 3 0 3Z';

/* n pointed rays from radius r0 to r1, w wide at the base, turned by `turn` degrees. */
function sunRays(n, r0, r1, w, turn) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = ((i * 360) / n + turn) * (Math.PI / 180);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (r, o) => `${(c * r - s * o).toFixed(2)} ${(s * r + c * o).toFixed(2)}`;
    d += `M${p(r0, -w)}L${p(r1, 0)}L${p(r0, w)}Z`;
  }
  return d;
}

const firstVisit = !glided;
glided = true;

/* Reindeer body centres, climbing towards the leader. */
const DEER = [
  [140, 62],
  [178, 54],
  [216, 46],
  [254, 38],
];

/* Gold dust behind the runners, widening and fading back along the way it came. */
const dust = (() => {
  const r = seq(61);
  return Array.from({ length: 22 }, (_, k) => ({
    x: +(-k * 6.6 - r() * 3).toFixed(1),
    y: +(84 + k * k * 0.045 + (r() - 0.5) * (4 + k * 0.7)).toFixed(1),
    r: +(2.6 - k * 0.08 + r() * 0.4).toFixed(2),
    o: -(r() * 3).toFixed(2),
  }));
})();

/* The string of lights: swags hung between posts at y 4 in a 1000 x 40 box. */
const SPANS = computed(() => (props.phone ? 3 : 6));
const PER = computed(() => (props.phone ? 6 : 8));
const SAG = 26;
const yAt = (t) => 4 + SAG * 4 * t * (1 - t);
const wire = computed(() => {
  const n = SPANS.value;
  const w = 1000 / n;
  let d = 'M0 4';
  for (let i = 0; i < n; i++) d += `Q${(i + 0.5) * w} ${4 + SAG * 2} ${(i + 1) * w} 4`;
  return d;
});
const bulbs = computed(() => {
  const r = seq(43);
  const out = [];
  const n = SPANS.value;
  for (let s = 0; s < n; s++) {
    for (let j = 0; j < PER.value; j++) {
      const t = (j + 0.5) / PER.value;
      out.push({
        x: +(((s + t) / n) * 100).toFixed(2),
        y: +((yAt(t) / 40) * 100).toFixed(2),
        r: Math.round((r() - 0.5) * 24),
        c: (s * PER.value + j) % 4,
        d: +(1.8 + r() * 2.2).toFixed(2),
        o: -(r() * 4).toFixed(2),
      });
    }
  }
  return out;
});

/* [x % of the hero, thread length as a fraction of the sky, kind, sway period]: clear of your
   kite, the sun and the ticket. */
const DESK = [
  [5.5, 0.5, 'red', 5.2],
  [12, 0.24, 'star', 6.1],
  [19, 0.66, 'bell', 5.6],
  [24, 0.34, 'star', 6.6],
  [50, 0.2, 'green', 5.9],
  [56, 0.4, 'star', 6.3],
  [72.5, 0.42, 'drop', 5.5],
  [92, 0.64, 'bell', 6.0],
  [95.5, 0.28, 'star', 5.7],
];
const PHONE = [
  [7, 0.42, 'red', 5.2],
  [17, 0.22, 'star', 6.1],
  [93, 0.62, 'star', 5.6],
];
const hangs = computed(() =>
  (props.phone ? PHONE : DESK).map(([x, len, k, sd]) => ({ x, len, k, sd }))
);
</script>

<style scoped>
.xm {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/* ---------- The winter sun (day) ---------- */
/* On HomeWorld's sky body, at the painted sun's size; it spins in like the sprite did. */
.xm-sun {
  position: absolute;
  left: var(--sx, 80%);
  top: var(--sy, 90px);
  width: var(--ss, 150px);
  height: var(--ss, 150px);
  margin: calc(var(--ss, 150px) / -2) 0 0 calc(var(--ss, 150px) / -2);
  opacity: 0;
  transform: rotate(-160deg) scale(0.15);
  transition:
    transform 600ms var(--ease-in),
    opacity 400ms linear 200ms;
}
:root[data-theme='light'] .xm-sun {
  opacity: 1;
  transform: none;
  transition:
    transform 1500ms var(--ease-spring) 300ms,
    opacity 400ms linear 300ms;
}
.xm-sun svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  filter: drop-shadow(0 0 10px rgb(255 214 120 / 0.55));
}
.sn-ray.long {
  fill: #f6bd3e;
}
.sn-ray.short {
  fill: #f9d26a;
}
.sn-ray {
  stroke: #e39a2a;
  stroke-width: 0.5;
  stroke-linejoin: round;
}
.sn-face {
  stroke: #e9a332;
  stroke-width: 0.8;
}

/* ---------- The full moon (night) ---------- */
/* Centred on HomeWorld's sky body (--sx/--sy/--ss), a quarter larger than it, covering the
   crescent sprite and the plate's painted one; pushed down if it would leave the top of the sky. */
.xm-moon {
  position: absolute;
  left: var(--sx, 80%);
  top: max(var(--sy, 90px), calc(var(--ss, 150px) * 0.625 + 8px));
  width: calc(var(--ss, 150px) * 1.25);
  aspect-ratio: 1;
  margin: calc(var(--ss, 150px) * -0.625) 0 0 calc(var(--ss, 150px) * -0.625);
  transition:
    opacity 600ms linear 350ms,
    transform 900ms var(--ease-swing) 350ms;
}
.xm-moon::before {
  content: '';
  position: absolute;
  inset: -55%;
  border-radius: 50%;
  background: radial-gradient(
    closest-side,
    rgb(255 240 204 / 0.34),
    rgb(244 226 186 / 0.12) 50%,
    transparent
  );
}
.xm-moon svg {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.mn-face {
  stroke: #c9ad78;
  stroke-width: 0.8;
}
.mn-sea ellipse {
  fill: #c7ae82;
  opacity: 0.5;
}
.mn-crater circle {
  fill: #e6d4a8;
  stroke: #bfa271;
  stroke-width: 0.7;
}
/* Daybreak: it goes with the moon (HomeWorld's spin-away), quickly. */
:root[data-theme='light'] .xm-moon {
  opacity: 0;
  transform: rotate(200deg) scale(0.2);
  transition:
    transform 700ms var(--ease-in),
    opacity 350ms linear 300ms;
}
/* First load: it comes up with the sky (HomeWorld's .is-intro .sky, 500ms in). */
.xm-moon.rise {
  animation: xm-moon-in 1200ms 500ms var(--ease-out) backwards;
}
@keyframes xm-moon-in {
  from {
    opacity: 0;
    transform: translate3d(0, 14px, 0) scale(0.92);
  }
}

/* ---------- Fairy lights ---------- */
.xm-lights {
  position: absolute;
  left: -1%;
  right: -1%;
  top: calc(var(--hz, 40%) + (var(--hh, 700px) - var(--hz, 40%)) * 0.6);
  height: 38px;
}
.phone .xm-lights {
  top: calc(var(--hz, 40%) + (var(--hh, 700px) - var(--hz, 40%)) * 0.66);
}
.xm-wire {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.xm-wire path {
  fill: none;
  stroke: #1c2a1a;
  stroke-opacity: 0.75;
  stroke-width: 1.3;
  vector-effect: non-scaling-stroke;
}
:root[data-theme='light'] .xm-wire path {
  stroke: #3a2414;
  stroke-opacity: 0.55;
}
.c0 {
  --c: #ff5a3c;
}
.c1 {
  --c: #4fd062;
}
.c2 {
  --c: #ffd24d;
}
.c3 {
  --c: #b8e4ff;
}
/* A bulb hangs from the wire: a dark socket, the glass, and (by night) its light. */
.xm-bulb {
  position: absolute;
  width: 6px;
  height: 9px;
  margin-left: -3px;
  margin-top: 2px;
  border-radius: 50% 50% 46% 46% / 38% 38% 62% 62%;
  background: var(--c);
  transform: rotate(var(--r));
  transform-origin: 50% -2px;
}
.xm-bulb::before {
  content: '';
  position: absolute;
  left: 1px;
  right: 1px;
  top: -3px;
  height: 3px;
  border-radius: 1px;
  background: #1c2a1a;
}
.xm-bulb::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 60%;
  width: 30px;
  height: 30px;
  margin: -15px 0 0 -15px;
  border-radius: 50%;
  background: radial-gradient(
    closest-side,
    color-mix(in srgb, var(--c) 60%, transparent),
    transparent
  );
  animation: xm-twinkle var(--d) ease-in-out var(--o) infinite alternate;
  transition: opacity 600ms linear;
}
:root[data-theme='dark'] .xm-bulb {
  box-shadow: 0 0 4px 1px color-mix(in srgb, var(--c) 70%, transparent);
}
:root[data-theme='light'] .xm-bulb {
  outline: 1px solid rgb(42 26 15 / 0.55);
}
:root[data-theme='light'] .xm-bulb::after {
  opacity: 0;
  animation: none;
}
@keyframes xm-twinkle {
  from {
    opacity: 0.25;
    transform: scale(0.7);
  }
  to {
    opacity: 1;
    transform: scale(1.05);
  }
}

/* ---------- Ornaments (day) ---------- */
.xm-hang {
  position: absolute;
  inset: 0 0 auto 0;
  height: var(--hz, 40%);
}
:root[data-theme='dark'] .xm-pine {
  display: none;
}
.xm-orn {
  position: absolute;
  top: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 34px;
  margin-left: -17px;
  transform-origin: 50% 0;
  opacity: 0;
  translate: 0 -40px;
  transition:
    opacity 300ms linear,
    translate 300ms var(--ease-out);
}
.xm-orn.is-bell {
  width: 38px;
  margin-left: -19px;
}
.xm-orn.is-star {
  width: 30px;
  margin-left: -15px;
}
.xm-thread {
  display: block;
  width: 1px;
  height: calc(var(--hz, 300px) * var(--len));
  background: #3a2414;
  opacity: 0.45;
}
.xm-orn svg {
  display: block;
  width: 100%;
  margin-top: -1px;
  overflow: visible;
  filter: drop-shadow(0 4px 3px rgb(90 40 0 / 0.22));
}
:root[data-theme='light'] .xm-orn {
  opacity: 1;
  translate: 0 0;
  transition:
    opacity 900ms linear calc(500ms + var(--i) * 120ms),
    translate 1300ms var(--ease-out) calc(500ms + var(--i) * 120ms);
  animation: xm-sway var(--sd) ease-in-out calc(var(--i) * -1.1s) infinite;
}
@keyframes xm-sway {
  0%,
  100% {
    transform: rotate(-2.2deg);
  }
  50% {
    transform: rotate(2.4deg);
  }
}
.o-red,
.o-green,
.o-gold,
.o-cap {
  stroke: #2a1a0f;
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.o-red {
  fill: #c8321f;
}
.o-green {
  fill: #2f6b2e;
}
.o-gold {
  fill: #e9b23c;
}
.o-cap {
  fill: #d7a43a;
}
.o-snow {
  fill: #fbf6ea;
}
.o-stripe {
  fill: #c8321f;
}
.o-line {
  fill: none;
  stroke: #2a1a0f;
  stroke-width: 1.4;
}
.o-band {
  fill: #e9b23c;
  stroke: #2a1a0f;
  stroke-width: 1;
}
.o-dot {
  fill: #fff4dc;
}
.o-clap {
  fill: #b9801f;
  stroke: #2a1a0f;
  stroke-width: 1.2;
}
.o-hl,
.o-shine {
  fill: none;
  stroke: #fff4dc;
  stroke-width: 2.2;
  stroke-linecap: round;
  opacity: 0.85;
}

/* ---------- Santa's sleigh ---------- */
/* The team crosses the face of the moon, the sleigh just behind it (--sx/--sy/--ss from LoungeHome). */
.xm-sleigh {
  position: absolute;
  left: calc(var(--sx, 80%) - var(--ss, 150px) * 2.72);
  top: calc(var(--sy, 90px) - var(--ss, 150px) * 0.34);
  width: calc(var(--ss, 150px) * 3.4);
}
.xm-sleigh {
  transition: opacity 600ms linear 100ms;
}
/* Santa flies by night: he goes quickly at daybreak and his loops rest by day. */
:root[data-theme='light'] .xm-sleigh {
  opacity: 0;
  transition-duration: 300ms;
  transition-delay: 0s;
}
:root[data-theme='light'] .xm-sleigh * {
  animation-play-state: paused;
}
/* Night only: by day the glide's keyframes would override the opacity 0 above. */
:root[data-theme='dark'] .xm-sleigh.fly {
  animation: xm-glide 3400ms var(--ease-out) var(--xm-d) backwards;
}
@keyframes xm-glide {
  from {
    opacity: 0;
    transform: translate3d(calc(var(--sx, 900px) * -0.9), 70px, 0) rotate(-4deg);
  }
  20% {
    opacity: 1;
  }
}
.xm-bob {
  animation: xm-bob 5.6s ease-in-out infinite alternate;
}
@keyframes xm-bob {
  from {
    transform: translate3d(0, -4px, 0) rotate(-1.2deg);
  }
  to {
    transform: translate3d(0, 4px, 0) rotate(0.8deg);
  }
}
.xm-sleigh svg {
  display: block;
  width: 100%;
  overflow: visible;
}
/* A silhouette against the moon. */
.xm-sil {
  --sil: #1a2140;
  fill: var(--sil);
  transition: fill 600ms linear;
}
/* Night cloud round the sleigh: soft puffs of moonlit blue-grey, each a few radial
   gradients painted once (no blur filter), lit along their tops, drifting slowly apart. */
.xm-cloud {
  --cl: rgb(58 68 112 / 0.88);
  --hi: rgb(150 164 214 / 0.55);
  position: absolute;
  background:
    radial-gradient(ellipse 16% 24% at 30% 46%, var(--hi), transparent 75%),
    radial-gradient(ellipse 14% 26% at 52% 34%, var(--hi), transparent 75%),
    radial-gradient(ellipse 16% 22% at 72% 48%, var(--hi), transparent 75%),
    radial-gradient(ellipse 50% 30% at 50% 72%, var(--cl) 30%, transparent 72%),
    radial-gradient(ellipse 26% 40% at 30% 60%, var(--cl) 34%, transparent 72%),
    radial-gradient(ellipse 22% 46% at 52% 50%, var(--cl) 34%, transparent 72%),
    radial-gradient(ellipse 26% 38% at 72% 62%, var(--cl) 34%, transparent 72%);
  animation: xm-drift var(--cd, 22s) ease-in-out infinite alternate;
}
.c-a {
  left: 18%;
  top: 48%;
  width: 52%;
  height: 52%;
  opacity: 0.8;
  --cd: 26s;
}
.c-b {
  left: 64%;
  top: 44%;
  width: 34%;
  height: 40%;
  opacity: 0.7;
  --cd: 21s;
  animation-direction: alternate-reverse;
}
.c-c {
  left: 38%;
  top: 68%;
  width: 32%;
  height: 34%;
  --cd: 18s;
}
.c-d {
  left: 4%;
  top: 70%;
  width: 26%;
  height: 30%;
  opacity: 0.75;
  --cd: 24s;
  animation-direction: alternate-reverse;
}
@keyframes xm-drift {
  from {
    transform: translate3d(-6px, 0, 0);
  }
  to {
    transform: translate3d(8px, -2px, 0);
  }
}

/* A rim of moonlight so the silhouette reads off the moon's disc too. */
:root[data-theme='dark'] .xm-sleigh svg {
  filter: drop-shadow(0 0 1.5px rgb(214 224 255 / 0.55));
}
.xm-line {
  fill: none;
  stroke: var(--sil);
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.xm-arm {
  stroke-width: 4.5;
}
.xm-antler {
  stroke-width: 1.7;
}
.xm-rein {
  fill: none;
  stroke: var(--sil);
  stroke-width: 1.1;
  opacity: 0.85;
}
.xm-legs {
  transform-box: fill-box;
  animation: xm-gallop 520ms ease-in-out var(--g) infinite alternate;
}
.xm-legs.f {
  transform-origin: 0 0;
}
.xm-legs.b {
  transform-origin: 100% 0;
  animation-direction: alternate-reverse;
}
@keyframes xm-gallop {
  from {
    transform: rotate(-12deg);
  }
  to {
    transform: rotate(10deg);
  }
}
.xm-nose {
  fill: #ff4b33;
}
.xm-nose-glow {
  fill: #ff4b33;
  opacity: 0.35;
}
.xm-dust circle {
  fill: #ffd98a;
  animation: xm-dust 1.8s ease-in-out var(--o) infinite alternate;
}
@keyframes xm-dust {
  from {
    opacity: 0.25;
  }
  to {
    opacity: 1;
  }
}

/* Lite: the art stays, the small loops go. */
:root.lite .xm-legs,
:root.lite .xm-cloud,
:root.lite .xm-dust circle,
:root.lite .xm-bulb::after,
:root.lite .xm-orn {
  animation: none;
}

@media (max-width: 760px) {
  .xm-orn {
    width: 26px;
    margin-left: -13px;
  }
  .xm-orn.is-bell {
    width: 30px;
    margin-left: -15px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .xm *,
  .xm *::after {
    animation: none !important;
  }
  .xm-orn {
    transition: none;
  }
}
</style>
