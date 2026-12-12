<!--
  A sprig of holly: three spiked leaves and three berries, drawn inside a parent <svg>.
  <HollySprig :x="0" :y="0" :r="-20" :s="1.4" />
-->
<template>
  <g class="hs" :transform="`translate(${x} ${y}) rotate(${r}) scale(${s})`">
    <path class="hs-l" :d="LEAF" transform="rotate(-155)" />
    <path class="hs-l hs-l2" :d="LEAF" transform="rotate(-25)" />
    <path class="hs-l" :d="LEAF" transform="rotate(95) scale(0.8)" />
    <circle class="hs-b" cx="-3.2" cy="-1" r="3.4" />
    <circle class="hs-b" cx="3.4" cy="-1.6" r="3.4" />
    <circle class="hs-b" cx="0" cy="3.6" r="3.4" />
    <circle class="hs-g" cx="-4.2" cy="-2.2" r="1" />
    <circle class="hs-g" cx="2.4" cy="-2.8" r="1" />
  </g>
</template>

<script setup>
import { LEAF } from './xmas-art.js';

defineProps({
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
  r: { type: Number, default: 0 },
  s: { type: Number, default: 1 },
});
</script>

<style scoped>
.hs-l {
  fill: #2f6b2e;
  stroke: #1b3a1c;
  stroke-width: 1.1;
  stroke-linejoin: round;
}
.hs-l2 {
  fill: #3d8638;
}
.hs-b {
  fill: #c8321f;
  stroke: #6e170e;
  stroke-width: 0.9;
}
.hs-g {
  fill: #ffd9c9;
}
</style>
