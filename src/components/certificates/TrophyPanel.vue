<!--
  The Winner's panel, 68 x 185.5 mm from 0,0: the house tiger on a pillar of gold, silver or bronze,
  with the community's six activities on either side. A custom award gets gold and an emblem.
-->
<template>
  <g class="panel" :class="tone">
    <defs>
      <clipPath :id="`${uid}-pillar`"><rect width="34" height="24" y="-2" /></clipPath>
    </defs>
    <rect class="ground" width="68" height="185.5" />

    <circle class="halo" cx="34" cy="46" r="31" />
    <circle class="halo-rule" cx="34" cy="46" r="29.4" />
    <svg x="17.2" y="19" width="33.6" height="54.2" :viewBox="TIGER.viewBox">
      <path class="metal" :d="TIGER.d" :transform="TIGER.transform" />
    </svg>

    <svg
      v-for="(e, i) in community.emblems"
      :key="i"
      :x="i % 2 ? 51.9 : 0.9"
      :y="92 + Math.floor(i / 2) * 29"
      width="15.2"
      height="15.9"
      :viewBox="e.viewBox"
    >
      <path class="emblem" :d="e.d" :transform="e.transform" />
    </svg>

    <rect class="metal" x="14.5" y="72.8" width="39" height="4" />
    <rect class="metal" x="17" y="78" width="34" height="107.5" />

    <g v-if="mark" class="on-metal">
      <text class="digit" text-anchor="middle" x="34" y="121"
        >{{ mark }}<tspan class="suffix" dx="0.6" dy="-14.5">{{ suffix }}</tspan></text
      >
      <text class="title" text-anchor="middle" x="34" y="135" font-size="7">Place</text>
    </g>
    <g v-else class="on-metal">
      <svg x="21.5" y="90" width="25" height="26.1" :viewBox="community.emblems[5].viewBox">
        <path :d="community.emblems[5].d" :transform="community.emblems[5].transform" />
      </svg>
      <text
        v-for="(line, i) in title.lines"
        :key="i"
        class="title"
        text-anchor="middle"
        x="34"
        :y="125 + i * title.size * 1.12"
        :font-size="title.size"
      >
        {{ line }}
      </text>
    </g>

    <g transform="translate(17 161)" :clip-path="`url(#${uid}-pillar)`">
      <path class="carving" :d="community.border.lines" />
      <path class="on-metal" :d="community.border.dots" />
      <path class="carving" d="M 0 -1 H 34 M 0 21 H 34" />
    </g>
  </g>
</template>

<script setup>
import { useId } from 'vue';
import { TIGER } from './communities.js';

defineProps({
  community: { type: Object, required: true },
  mark: { type: String, default: '' },
  suffix: { type: String, default: '' },
  title: { type: Object, required: true }, // fitted: { lines, size }
  tone: { type: String, default: 'first' },
});
const uid = useId();
</script>

<style scoped>
.panel {
  --metal: var(--mari);
}
.second {
  --metal: color-mix(in srgb, color-mix(in srgb, var(--poster-tech) 30%, black) 24%, white);
}
.third {
  --copper: color-mix(in srgb, var(--poster-games) 35%, var(--poster-cultural));
  --metal: color-mix(in srgb, color-mix(in srgb, var(--copper) 72%, var(--mari)) 84%, white);
}
.ground {
  fill: var(--c-deep);
}
.halo {
  fill: color-mix(in srgb, var(--c-award) 52%, black);
}
.halo-rule {
  fill: none;
  stroke: var(--metal);
  stroke-width: 0.45;
}
.metal {
  fill: var(--metal);
}
.emblem {
  fill: color-mix(in srgb, var(--c-paper) 76%, var(--c-deep));
}
.on-metal {
  fill: color-mix(in srgb, var(--c-award) 42%, black);
}
.carving {
  fill: none;
  stroke: color-mix(in srgb, var(--c-award) 42%, black);
  stroke-width: 0.4;
}
.digit {
  font-size: 36px;
  font-weight: 750;
}
.suffix {
  font-size: 9px;
  font-weight: 700;
}
.title {
  font-weight: 700;
  letter-spacing: -0.01em;
}
</style>
