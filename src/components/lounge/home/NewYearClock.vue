<!--
  The countdown on the last day of the year (moment.js lastDay): paper flags on a string across
  the sky, like the ones over a village street before a fair. The last ten seconds leave the
  string and take the whole sky, then the new year itself has it for a moment before the gift
  opens (NewYearLayer.vue strike, which also keeps `left` ticking).
-->
<template>
  <div v-if="!playing" class="nc-host" :class="{ on: struck || lastDay() }">
    <div v-if="lastDay() && left > FINAL_MS" class="nc" role="timer" :aria-label="spoken">
      <svg class="nc-string" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 -4 Q50 24 100 -4" />
      </svg>
      <span
        v-for="(f, i) in flags"
        :key="f.unit"
        class="nc-flag"
        :style="{ '--i': i }"
        aria-hidden="true"
      >
        <svg viewBox="0 0 72 88" preserveAspectRatio="none">
          <path d="M2 2H70V86L36 72L2 86Z" />
        </svg>
        <b :key="f.n">{{ f.n }}</b>
        <i v-if="f.unit">{{ f.unit }}</i>
      </span>
    </div>
    <p v-else-if="big" :key="big" class="nc-big" :class="{ year: big === year }" aria-hidden="true">
      {{ big }}
    </p>
    <p class="visually-hidden" role="status">{{ big === 10 ? `Ten seconds to ${year}` : '' }}</p>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { lastDay, left, playing, year } from './newyear/moment.js';

const FINAL_MS = 10e3;

const two = (n) => String(n).padStart(2, '0');
const flags = computed(() => {
  const s = Math.ceil(left.value / 1000);
  return [
    { n: two(Math.floor(s / 3600)), unit: 'hours' },
    { n: two(Math.floor(s / 60) % 60), unit: 'min' },
    { n: two(s % 60), unit: 'sec' },
    { n: String(year), unit: '' },
  ];
});
const spoken = computed(() => {
  const min = Math.ceil(left.value / 6e4);
  return `${Math.floor(min / 60)} hours ${min % 60} minutes to ${year}`;
});

/* The year, for as long as the gift takes to go off. */
const struck = ref(false);
watch(left, (now, before) => {
  if (now || !before) return;
  struck.value = true;
  setTimeout(() => (struck.value = false), 2600);
});
const big = computed(() => {
  if (struck.value) return year;
  return left.value > 0 && left.value <= FINAL_MS ? Math.ceil(left.value / 1000) : 0;
});
</script>

<style scoped>
.nc-host {
  position: absolute;
  z-index: 1;
  inset: 0;
  pointer-events: none;
}
.nc {
  --w: clamp(56px, 5vw, 72px);
  position: absolute;
  top: 0;
  left: 48%;
  display: flex;
  gap: calc(var(--w) * 0.14);
  padding: 14px calc(var(--w) * 0.5) 0;
}
.nc-string {
  position: absolute;
  inset: 0 0 auto;
  width: 100%;
  height: 66px;
  overflow: visible;
}
.nc-string path {
  fill: none;
  stroke: #6a2413;
  stroke-width: 2px;
  vector-effect: non-scaling-stroke;
}
:root[data-theme='dark'] .nc-string path {
  stroke: #e7c98f;
}
.nc-flag {
  position: relative;
  display: grid;
  justify-items: center;
  align-content: start;
  width: var(--w);
  height: calc(var(--w) * 1.22);
  padding-top: calc(var(--w) * 0.17);
  color: #6a2413;
  transform-origin: 50% 0;
  animation: nc-sway 4.6s ease-in-out calc(var(--i) * -1.1s) infinite alternate;
}
/* Each hangs from the string, which sags in the middle. */
.nc-flag:is(:nth-of-type(2), :nth-of-type(3)) {
  top: 15px;
}
.nc-flag svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  filter: drop-shadow(0 5px 7px rgb(20 10 0 / 0.3));
}
.nc-flag path {
  fill: #fff3d6;
  stroke: #6a2413;
  stroke-width: 1.5px;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.nc-flag b {
  position: relative;
  font-size: calc(var(--w) * 0.5);
  font-weight: 750;
  font-stretch: 87.5%;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  animation: nc-turn 260ms ease-out;
}
.nc-flag i {
  position: relative;
  font-size: max(11px, calc(var(--w) * 0.17));
  font-style: normal;
  font-weight: 600;
  line-height: 1.1;
}
/* The year itself, in the gift's red. */
.nc-flag:last-child {
  align-content: center;
  padding: 0 0 calc(var(--w) * 0.14);
  color: #fff3d6;
}
.nc-flag:last-child path {
  fill: #b6351b;
}
.nc-flag:last-child b {
  font-size: calc(var(--w) * 0.42);
}
@keyframes nc-sway {
  from {
    transform: rotate(-2.2deg);
  }
  to {
    transform: rotate(2.2deg);
  }
}
@keyframes nc-turn {
  from {
    transform: translateY(-16%);
  }
}

/* ---------- The last ten seconds ---------- */
.nc-big {
  position: absolute;
  inset: 0 0 auto;
  height: var(--hz);
  margin: 0;
  display: grid;
  place-items: start center;
  padding-top: calc(var(--hz) * 0.07);
  font-size: min(calc(var(--hz) * 0.78), 46vw);
  font-weight: 800;
  font-stretch: 87.5%;
  line-height: 1;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  color: #b6351b;
  -webkit-text-stroke: 3px #fff3d6;
  paint-order: stroke fill;
  animation: nc-beat 1s cubic-bezier(0.2, 0.9, 0.3, 1) both;
}
/* In front of the lantern or kite. */
.nc-host:has(.nc-big) {
  z-index: 3;
}
.nc-big.year {
  font-size: min(calc(var(--hz) * 0.72), 36vw);
  animation: nc-year 2.6s cubic-bezier(0.2, 0.9, 0.3, 1) both;
}
:root[data-theme='dark'] .nc-big {
  color: #ffe2a0;
  -webkit-text-stroke: 0;
  text-shadow:
    0 0 14px rgb(255 190 90 / 0.8),
    0 0 60px rgb(255 160 50 / 0.55);
}
@keyframes nc-beat {
  from {
    opacity: 0;
    transform: scale(1.5);
  }
  22%,
  70% {
    opacity: 1;
    transform: none;
  }
  to {
    opacity: 0;
    transform: scale(0.94);
  }
}
@keyframes nc-year {
  from {
    opacity: 0;
    transform: scale(0.5);
  }
  16%,
  72% {
    opacity: 1;
    transform: none;
  }
  to {
    opacity: 0;
    transform: scale(1.12);
  }
}

@media (max-width: 760px) {
  .nc {
    --w: 52px;
    left: 0;
    gap: 6px;
    padding: 10px 14px 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .nc *,
  .nc-big,
  .nc-big.year {
    animation: none;
  }
}
</style>
<style>
/* By day on a phone, your kite flies lower to leave the flags their sky. */
@media (max-width: 760px) {
  :root[data-theme='light'] .home:has(.nc-host.on) .h-mine {
    top: 202px;
  }
}
</style>
