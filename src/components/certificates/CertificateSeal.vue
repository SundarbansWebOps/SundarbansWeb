<!-- The Winner's medallion: a painted lotus seal holding the placement. Drawn around 0,0. -->
<template>
  <g class="seal" :class="tone">
    <path
      v-for="a in outer"
      :key="`o${a}`"
      class="petal back"
      :d="PETAL"
      :transform="`rotate(${a})`"
    />
    <path v-for="a in inner" :key="`i${a}`" class="petal" :d="PETAL" :transform="`rotate(${a})`" />
    <circle class="ring" r="20.4" />
    <circle
      v-for="a in beads"
      :key="`b${a}`"
      class="bead"
      cy="-19"
      r="0.42"
      :transform="`rotate(${a})`"
    />
    <circle class="face" r="13" />
    <circle class="hair" r="12" />
    <path :id="pathId" class="track" d="M 0 15 A 15 15 0 1 1 0.01 15" />
    <!-- Stretched to close the ring whatever the community's name. -->
    <text class="legend" textLength="92" lengthAdjust="spacing">
      <textPath :href="`#${pathId}`" textLength="92" lengthAdjust="spacing">{{ legend }}</textPath>
    </text>
    <g v-if="mark" class="mark">
      <text class="digit" text-anchor="middle" x="-2" y="5.9">{{ mark }}</text>
      <text class="suffix" x="3.2" y="-1.6">{{ suffix }}</text>
    </g>
    <!-- A named award has no number: an open lotus stands in for it. -->
    <g v-else class="lotus" transform="translate(0 5)">
      <path v-for="a in [-62, 62, -34, 34, 0]" :key="a" :d="BLOOM" :transform="`rotate(${a})`" />
    </g>
  </g>
</template>

<script setup>
import { useId } from 'vue';

defineProps({
  legend: { type: String, required: true },
  mark: { type: String, default: '' },
  suffix: { type: String, default: '' },
  tone: { type: String, default: 'first' },
});

const PETAL = 'M -3.3 -19.5 C -4.2 -23.5 -1.6 -25.6 0 -27.6 C 1.6 -25.6 4.2 -23.5 3.3 -19.5 Z';
const BLOOM = 'M 0 0 C -4 -4 -3 -8.6 0 -11.6 C 3 -8.6 4 -4 0 0 Z';
const every = (n, from = 0) => Array.from({ length: n }, (_, i) => from + (i * 360) / n);
const outer = every(20, 9);
const inner = every(20);
const beads = every(60);
const pathId = useId();
</script>

<style scoped>
.petal {
  fill: var(--mari);
  stroke: var(--c-ink);
  stroke-width: 0.32;
}
.back {
  fill: var(--c-award);
}
.ring {
  fill: var(--c-deep);
  stroke: var(--c-ink);
  stroke-width: 0.4;
}
.bead {
  fill: var(--c-paper);
}
.face {
  fill: var(--c-paper);
  stroke: var(--mari);
  stroke-width: 0.9;
}
.hair {
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 0.18;
}
.track {
  fill: none;
}
.legend {
  fill: var(--c-paper);
  font-size: 2.5px;
  font-weight: 650;
}
.digit {
  fill: var(--c-ink);
  font-size: 18px;
  font-weight: 750;
}
.suffix {
  fill: var(--c-ink);
  font-size: 5.4px;
  font-weight: 650;
}
.lotus path {
  fill: var(--mari);
  stroke: var(--c-ink);
  stroke-width: 0.35;
}
/* Lower placements carry less gold; the number and the words still say which is which. */
.second .petal:not(.back) {
  fill: var(--c-wash);
}
.third .petal:not(.back) {
  fill: var(--c-paper);
}
.third .back {
  fill: var(--c-wash);
}
</style>
