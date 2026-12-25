<!--
  The Winner's panel, 81.6 x 183 mm from 0,0: the house tiger on the top step of a podium, in gold,
  silver or bronze. A custom award keeps the gold and swaps the number for an emblem.
-->
<template>
  <g class="panel" :class="tone">
    <svg width="81.6" height="183">
      <rect class="ground" width="81.6" height="183" />
      <path class="contours" :d="CONTOURS" />
      <circle class="orbit" cx="40.8" cy="53" r="49.2" />
      <circle class="orbit" cx="40.8" cy="53" r="68.7" />
    </svg>

    <circle class="disc" cx="40.8" cy="53" r="33.6" />
    <path class="ticks" :d="TICKS" transform="translate(40.8 53)" />

    <rect class="step-left" y="120.4" width="28" height="62.6" />
    <rect class="step-right" x="54" y="139.7" width="27.6" height="43.3" />
    <path class="grooves" :d="GROOVES" />

    <svg x="25" y="27.8" width="31.6" height="50.6" :viewBox="TIGER.viewBox">
      <path class="metal" :d="TIGER.d" :transform="TIGER.transform" />
    </svg>
    <rect class="metal" x="27.2" y="77.5" width="27.2" height="105.5" />

    <g class="on-metal" text-anchor="middle">
      <text v-if="mark" class="digit" x="40.8" y="106"
        >{{ mark }}<tspan class="suffix" dx="0.4" dy="-11.8">{{ suffix }}</tspan></text
      >
      <svg v-else x="31.3" y="80" width="19" height="19.9" :viewBox="community.emblems[5].viewBox">
        <path :d="community.emblems[5].d" :transform="community.emblems[5].transform" />
      </svg>
      <text
        v-for="(line, i) in title.lines"
        :key="i"
        x="40.8"
        :y="(mark ? 113.8 : 104.6) + i * title.size * 1.1"
        :font-size="title.size"
      >
        {{ line }}
      </text>
    </g>

    <!-- The event reads up the pillar, from its foot. -->
    <g class="on-metal" transform="translate(40.8 176.8) rotate(-90)">
      <text
        v-for="(line, i) in event.lines"
        :key="i"
        :y="event.size * (0.34 + (i - (event.lines.length - 1) / 2) * 1.1)"
        :font-size="event.size"
      >
        {{ line }}
      </text>
    </g>
  </g>
</template>

<script setup>
import { TIGER } from './communities.js';
import { CONTOURS, GROOVES, TICKS } from './texture.js';

defineProps({
  community: { type: Object, required: true },
  mark: { type: String, default: '' },
  suffix: { type: String, default: '' },
  title: { type: Object, required: true }, // fitted: { lines, size }
  event: { type: Object, required: true }, // fitted: { lines, size }
  tone: { type: String, default: 'first' },
});
</script>

<style scoped>
.panel {
  --metal: var(--mari);
  --c-night: color-mix(in srgb, var(--c-award) 43%, black);
}
.second {
  --metal: color-mix(in srgb, color-mix(in srgb, var(--poster-tech) 30%, black) 24%, white);
}
.third {
  --copper: color-mix(in srgb, var(--poster-games) 35%, var(--poster-cultural));
  --metal: color-mix(in srgb, color-mix(in srgb, var(--copper) 72%, var(--mari)) 84%, white);
}
.ground {
  fill: var(--c-night);
}
.contours,
.orbit,
.ticks,
.grooves {
  fill: none;
}
.contours {
  stroke: color-mix(in srgb, white 17%, var(--c-night));
  stroke-width: 0.16;
  stroke-linecap: round;
}
.orbit {
  stroke: color-mix(in srgb, white 22%, var(--c-deep));
  stroke-width: 0.18;
}
.disc {
  fill: color-mix(in srgb, var(--c-award) 57%, black);
  stroke: var(--metal);
  stroke-width: 0.4;
}
.ticks {
  stroke: var(--metal);
  stroke-width: 0.25;
}
.step-left {
  fill: var(--c-deep);
}
.step-right {
  fill: color-mix(in srgb, var(--c-award) 63%, black);
}
.grooves {
  stroke: color-mix(in srgb, white 13%, var(--c-deep));
  stroke-width: 0.12;
}
.metal {
  fill: var(--metal);
}
.on-metal {
  fill: var(--c-night);
  font-weight: 700;
}
.digit {
  font-size: 29px;
  font-weight: 750;
}
.suffix {
  font-size: 7.6px;
  font-weight: 700;
}
</style>
