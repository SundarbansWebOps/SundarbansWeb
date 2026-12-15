<!--
  Christmas dress for Home's painted sprites, laid over each one in its own pixel space so it
  moves with it (bob, sway, spin, rock). Rendered through a slot of the sprite's component:
    kind="lantern"  holly crown on the cap, a ring of lights round the foot (lit by night)
    kind="kite"     a pine wreath round the diamond, bows top and bottom, a bell on a tassel
    kind="boat"     Santa's hat on the boatman, garland swags and bows along the gunwale
    kind="mangrove" bows, baubles and warm lights across the canopy
  Static art: the only loop is the lights’ slow twinkle by night (paused off screen
  with the hero, off for reduced motion and lite).
-->
<template>
  <svg
    class="xt"
    :class="`k-${kind}`"
    :viewBox="box"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
  >
    <!-- Pine garland: needles, then berries. -->
    <g v-if="pine.needles.length" class="xt-pine">
      <ellipse
        v-for="(n, i) in pine.needles"
        :key="i"
        :class="`n${n.c}`"
        :cx="n.x"
        :cy="n.y"
        :rx="13 * n.s"
        :ry="4.2 * n.s"
        :transform="`rotate(${n.r} ${n.x} ${n.y}) translate(${9 * n.s} 0)`"
      />
      <circle
        v-for="(b, i) in pine.berries"
        :key="`b${i}`"
        class="xt-berry"
        :cx="b.x"
        :cy="b.y"
        :r="4.2"
      />
    </g>

    <template v-if="kind === 'lantern'">
      <HollySprig :x="132" :y="20" :r="-18" :s="1.9" />
      <HollySprig :x="240" :y="4" :r="0" :s="2.1" />
      <HollySprig :x="348" :y="20" :r="18" :s="1.9" />
      <g class="xt-lights">
        <g v-for="(b, i) in ringLights" :key="i" :class="`c${i % 4}`" :style="{ '--i': i }">
          <circle class="xt-glow" :cx="b[0]" :cy="b[1]" r="15" />
          <rect class="xt-cap" :x="b[0] - 3" :y="b[1] - 11" width="6" height="5" rx="1" />
          <ellipse class="xt-bulb" :cx="b[0]" :cy="b[1]" rx="5.5" ry="7.5" />
        </g>
      </g>
    </template>

    <template v-else-if="kind === 'kite'">
      <g transform="translate(262 10) scale(1.5)">
        <path class="xt-bow" :d="BOW" />
        <circle class="xt-knot" r="2.8" />
      </g>
      <path class="xt-tassel" d="M262 470 L258 520 M262 470 L266 522" />
      <g transform="translate(262 470)">
        <path
          class="xt-bell"
          d="M0 6C-9 6-10 16-11 26C-12 33-16 36-17 40L17 40C16 36 12 33 11 26C10 16 9 6 0 6Z"
        />
        <path class="xt-bell-band" d="M-12 32Q0 36 12 32" />
        <circle class="xt-clap" cy="43" r="4" />
      </g>
      <g transform="translate(262 466) scale(1.6)">
        <path class="xt-bow" :d="BOW" />
        <circle class="xt-knot" r="2.8" />
      </g>
      <circle
        v-for="(o, i) in kiteBaubles"
        :key="`o${i}`"
        :class="['xt-ball', o[2]]"
        :cx="o[0]"
        :cy="o[1]"
        r="9"
      />
    </template>

    <template v-else-if="kind === 'boat'">
      <g v-for="(p, i) in BOWS_BOAT" :key="i" :transform="`translate(${p[0]} ${p[1]}) scale(0.9)`">
        <path class="xt-bow" :d="BOW" />
        <circle class="xt-knot" r="2.8" />
      </g>
      <!-- Santa's hat over the boatman's gamchha; the tip flops back in the breeze. -->
      <g class="xt-hat">
        <path
          class="xt-hat-red"
          d="M418 13C414-14 396-36 364-30C356-28 352-22 356-18C374-22 386-6 366 15Z"
        />
        <rect class="xt-fur" x="360" y="5" width="64" height="15" rx="7.5" />
        <circle class="xt-fur" cx="356" cy="-22" r="8.5" />
      </g>
    </template>

    <template v-else-if="kind === 'mangrove'">
      <g v-for="(strand, row) in treeLights" :key="row">
        <polyline :points="strand.join(' ')" fill="none" stroke="#653c1a" stroke-width="5" />
        <g v-for="([x, y], i) in strand" :key="i" :transform="`translate(${x} ${y})`">
          <path
            v-if="i === 0 || i === strand.length - 1"
            :d="BOW"
            class="xt-bow"
            transform="scale(2.6)"
          />
          <g v-else class="c2">
            <circle class="xt-glow" r="31" :style="{ '--i': i }" />
            <circle class="xt-bulb" r="10" />
            <circle r="6" fill="#fff6ca" />
          </g>
        </g>
      </g>
      <g
        v-for="(b, i) in TREE_BAUBLES"
        :key="i"
        :transform="`translate(${b[0]} ${b[1]}) scale(1.5)`"
      >
        <path class="xt-thread" d="M0 -26V-12" />
        <rect class="xt-cap" x="-4" y="-14" width="8" height="5" rx="1" />
        <circle :class="['xt-ball', b[2]]" r="13" />
        <path class="xt-shine" d="M-6 -5Q-5 -9 -1 -10" />
      </g>
    </template>
  </svg>
</template>

<script setup>
import { computed } from 'vue';
import HollySprig from './HollySprig.vue';
import { BOW, garland, swag } from './xmas-art.js';

const props = defineProps({
  kind: { type: String, required: true },
});

/* Each sprite's own pixel box (art.js / the r6 manifest), so the dress lands on the art. */
const BOXES = {
  lantern: '0 0 480 621',
  kite: '0 0 520 650',
  boat: '0 0 800 328',
  mangrove: '0 0 640 1047',
};
const box = BOXES[props.kind];

/* Kite diamond corners (kite-mine.webp): top, right, bottom, left. */
const KITE = [
  [262, 6],
  [514, 268],
  [262, 462],
  [6, 268],
  [262, 6],
];
/* The boat's gunwale where the garland is tied, bow to stern (boat-*.webp). */
const BOWS_BOAT = [
  [44, 205],
  [222, 218],
  [400, 223],
  [578, 214],
  [736, 192],
];

const pine = computed(() => {
  if (props.kind === 'kite') return garland(KITE, { step: 19, out: 2, seed: 17, size: 1.05 });
  if (props.kind === 'lantern')
    return garland(
      [
        [118, 30],
        [180, 16],
        [240, 13],
        [300, 16],
        [362, 30],
      ],
      { step: 14, out: 0, seed: 23, size: 1 }
    );
  if (props.kind === 'boat') {
    const pts = [];
    for (let i = 0; i < BOWS_BOAT.length - 1; i++) {
      pts.push(...swag(BOWS_BOAT[i], BOWS_BOAT[i + 1], 9, 8).slice(i ? 1 : 0));
    }
    return garland(pts, { step: 15, out: 0, seed: 29, size: 0.72 });
  }
  return { needles: [], berries: [] };
});

/* Lights round the lantern's foot, following the ring's front curve. */
const ringLights = Array.from({ length: 11 }, (_, i) => {
  const x = 112 + i * 25.6;
  const u = (x - 240) / 140;
  return [+x.toFixed(1), +(546 + 13 * (1 - u * u)).toFixed(1)];
});

const kiteBaubles = [
  [134, 142, 'gold'],
  [390, 142, 'red'],
  [70, 300, 'red'],
  [454, 300, 'gold'],
];

/* Branch tips of the sundari (mangrove-*.webp, in its 640 x 1047 box). */
const treeLights = [swag([152, 90], [488, 60], 94, 9), swag([62, 238], [568, 213], 100, 13)];
const TREE_BAUBLES = [
  [84, 352, 'red'],
  [186, 232, 'gold'],
  [282, 350, 'red'],
  [392, 262, 'gold'],
  [512, 196, 'red'],
  [584, 410, 'gold'],
  [430, 440, 'red'],
  [128, 448, 'gold'],
];
</script>

<style scoped>
.xt {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

/* Pine: three greens, inked like the plates. */
.xt-pine ellipse {
  stroke: #173a1a;
  stroke-width: 0.8;
}
.n0 {
  fill: #24552a;
}
.n1 {
  fill: #2f6b2e;
}
.n2 {
  fill: #4a9441;
}
.xt-berry {
  fill: #c8321f;
  stroke: #6e170e;
  stroke-width: 0.9;
}

.xt-bow {
  fill: #c8321f;
  stroke: #6e170e;
  stroke-width: 1.1;
  stroke-linejoin: round;
}
.xt-knot {
  fill: #e04a32;
  stroke: #6e170e;
  stroke-width: 1;
}

.xt-bell {
  fill: #e9b23c;
  stroke: #2a1a0f;
  stroke-width: 1.6;
}
.xt-bell-band {
  fill: none;
  stroke: #fff1c2;
  stroke-width: 2;
  stroke-linecap: round;
}
.xt-clap {
  fill: #b9801f;
  stroke: #2a1a0f;
  stroke-width: 1.2;
}
.xt-tassel {
  stroke: #c8321f;
  stroke-width: 3;
  stroke-linecap: round;
}

.xt-ball {
  stroke: #2a1a0f;
  stroke-width: 1.6;
}
.xt-ball.red {
  fill: #c8321f;
}
.xt-ball.gold {
  fill: #e9b23c;
}
.xt-cap {
  fill: #d7a43a;
  stroke: #2a1a0f;
  stroke-width: 1;
}
.xt-thread {
  stroke: #3a2414;
  stroke-opacity: 0.6;
  stroke-width: 1.4;
}
.xt-shine {
  fill: none;
  stroke: #fff4dc;
  stroke-width: 2.4;
  stroke-linecap: round;
  opacity: 0.8;
}

/* Santa's hat: red felt and snowy fur, inked. */
.xt-hat-red {
  fill: #c8321f;
  stroke: #2a1a0f;
  stroke-width: 2;
  stroke-linejoin: round;
}
.xt-fur {
  fill: #fbf6ea;
  stroke: #2a1a0f;
  stroke-width: 1.8;
}

/* Lantern and tree lights: red, green, gold, ice. Lit by night; painted beads by day. */
.c0 {
  --c: #e2412f;
}
.c1 {
  --c: #46b04e;
}
.c2 {
  --c: #f6c343;
}
.c3 {
  --c: #a9dcff;
}
.xt-bulb {
  fill: var(--c);
  stroke: #2a1a0f;
  stroke-width: 1.2;
}
.xt-glow {
  fill: var(--c);
  opacity: 0;
  transition: opacity 600ms linear;
}
:root[data-theme='dark'] .xt-glow {
  opacity: 0.32;
  animation: xt-twinkle 2.8s ease-in-out infinite alternate;
  animation-delay: calc(var(--i) * -0.45s);
}
@keyframes xt-twinkle {
  from {
    opacity: 0.12;
  }
  to {
    opacity: 0.42;
  }
}
:root.lite .xt-glow {
  animation: none;
}
@media (prefers-reduced-motion: reduce) {
  .xt-glow {
    animation: none !important;
  }
}
</style>
