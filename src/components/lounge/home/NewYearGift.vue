<!--
  The gift Santa forgot, on the boat's deck. Rendered through RiverBoat's slot, so it bobs and
  rocks with the boat. Art only: its tap target and its words for screen readers are in
  NewYearLayer.vue, outside the scene (which is aria-hidden). Its state: newyear/moment.js.
    wait     closed; a tap shakes it and the tag says how long is left
    peek     the evening before: it can be opened in advance, and looks it (as ready)
    ready    trembling now and then, light at the lid
    opening  shaking hard, the light growing, until the lid goes
    open     the lid off beside it, the last of the light inside
-->
<template>
  <span ref="root" class="ng" :class="[phase, { rest }]">
    <span class="ng-aura"></span>
    <span ref="body" class="ng-body">
      <span class="ng-beam"></span>
      <picture>
        <source type="image/avif" :srcset="boxAvif" />
        <img class="ng-box" :src="box" alt="" draggable="false" />
      </picture>
      <span class="ng-seam"></span>
      <picture>
        <source type="image/avif" :srcset="lidAvif" />
        <img class="ng-lid" :src="lid" alt="" draggable="false" />
      </picture>
    </span>
    <span v-if="tag" class="ng-tag"
      ><b v-if="tag.big">{{ tag.big }}</b
      >{{ tag.small }}</span
    >
  </span>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { animate, reduced } from './motion.js';
import { giftEl, phase, shakes, tag } from './newyear/moment.js';
import box from './newyear/gift-box.webp';
import boxAvif from './newyear/gift-box.avif';
import lid from './newyear/gift-lid.webp';
import lidAvif from './newyear/gift-lid.avif';

const root = ref(null);
const body = ref(null);
/* Already open when Home appears: the lid is simply lying there. */
const rest = ref(phase.value === 'open');
watch(phase, () => (rest.value = false));

onMounted(() => (giftEl.value = root.value));
onBeforeUnmount(() => (giftEl.value = null));

/* Tapped too early: a shake, and it settles. */
watch(shakes, () => {
  if (reduced() || !body.value) return;
  const turn = (deg, y = 0) => ({ transform: `translateY(${y}%) rotate(${deg}deg)` });
  animate(
    body.value,
    [turn(0), turn(-7, -5), turn(6, -3), turn(-5), turn(3.5), turn(-2), turn(0)],
    { duration: 620, easing: 'ease-out' }
  );
});
</script>

<style scoped>
.ng {
  position: absolute;
  left: 60%;
  bottom: 27.5%;
  width: 25%;
  aspect-ratio: 380 / 229;
  pointer-events: none;
}
.ng-body,
.ng-aura,
.ng-beam {
  position: absolute;
  inset: 0;
}
.ng-body {
  transform-origin: 50% 100%;
}
.ng-box,
.ng-lid {
  position: absolute;
  left: 0;
  width: 100%;
  height: auto;
  user-select: none;
}
.ng-box {
  top: 0;
}
.ng-lid {
  top: -57.2%;
  /* Played again: it hops back on before it goes. */
  transition: transform 320ms ease-in-out;
}

/* ---------- Light ---------- */
.ng-aura {
  inset: -95% -60% -40%;
  background: radial-gradient(
    closest-side,
    rgb(255 208 120 / 0.55),
    rgb(255 170 70 / 0.18) 50%,
    transparent
  );
  opacity: 0;
  transition: opacity 900ms linear;
}
/* A line of light where the lid sits. */
.ng-seam {
  position: absolute;
  left: 1%;
  right: 1%;
  top: 23%;
  height: 7%;
  border-radius: 50%;
  background: #fff1c4;
  box-shadow:
    0 0 6px 2px #ffd27a,
    0 0 18px 6px rgb(255 170 60 / 0.8);
  opacity: 0;
}
.ng-beam {
  inset: -230% -45% 72%;
  background: linear-gradient(
    to top,
    rgb(255 226 150 / 0.85),
    rgb(255 190 90 / 0.25) 45%,
    transparent
  );
  clip-path: polygon(0 0, 100% 0, 72% 100%, 28% 100%);
  mask-image: linear-gradient(90deg, transparent 6%, #000 42% 58%, transparent 94%);
  opacity: 0;
}
:is(.peek, .ready) .ng-aura {
  opacity: 0.55;
}
:is(.peek, .ready) .ng-seam {
  opacity: 0.55;
}
.opening .ng-aura {
  opacity: 1;
}
.opening .ng-seam {
  opacity: 1;
  transition: opacity 700ms linear;
}
.open .ng-aura {
  opacity: 0.4;
}

:is(.peek, .ready) .ng-body {
  animation: ng-tremble 2.6s linear infinite;
}
.opening .ng-body {
  animation: ng-rattle 1.25s linear both;
}
@keyframes ng-tremble {
  0%,
  62%,
  100% {
    transform: none;
  }
  66%,
  78% {
    transform: rotate(-3deg);
  }
  72%,
  84% {
    transform: rotate(3deg);
  }
  90% {
    transform: rotate(-1.4deg);
  }
}
@keyframes ng-rattle {
  0% {
    transform: none;
  }
  8%,
  30%,
  47%,
  61%,
  73%,
  84% {
    transform: rotate(-4.5deg) translateY(-1%);
  }
  18%,
  39%,
  54%,
  67%,
  79% {
    transform: rotate(4.5deg) translateY(-2%);
  }
  /* It gathers itself before it goes. */
  94%,
  100% {
    transform: scale(1.1, 0.84);
  }
}

/* The lid flies up, turns over and comes to rest against the box. */
.open .ng-lid {
  transform: translate(62%, 32%) rotate(64deg) scale(0.94);
  animation: ng-lid 1150ms cubic-bezier(0.3, 0.1, 0.5, 1) backwards;
}
.open .ng-body {
  animation: ng-recoil 520ms ease-out;
}
.open .ng-beam {
  animation: ng-beam 1900ms ease-out;
}
/* Already open when the page loads: no flight. */
.open.rest .ng-lid,
.open.rest .ng-body,
.open.rest .ng-beam {
  animation: none;
}
@keyframes ng-lid {
  0% {
    transform: none;
    animation-timing-function: cubic-bezier(0.1, 0.6, 0.4, 1);
  }
  45% {
    transform: translate(26%, -210%) rotate(-150deg);
    animation-timing-function: cubic-bezier(0.6, 0, 0.9, 0.5);
  }
  80% {
    transform: translate(64%, 24%) rotate(-290deg) scale(0.94);
    animation-timing-function: ease-out;
  }
  90% {
    transform: translate(66%, 6%) rotate(-301deg) scale(0.94);
    animation-timing-function: ease-in;
  }
  100% {
    transform: translate(62%, 32%) rotate(-296deg) scale(0.94);
  }
}
@keyframes ng-recoil {
  0% {
    transform: scale(1.1, 0.84);
  }
  35% {
    transform: scale(0.94, 1.1);
  }
  65% {
    transform: scale(1.03, 0.97);
  }
}
@keyframes ng-beam {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

/* ---------- The tag: paper on a thread, tied to the bow ---------- */
.ng-tag {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 57% * 229 / 380 + 12px);
  padding: 5px 11px 5px;
  transform: translateX(-50%) rotate(-3deg);
  border-radius: 5px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  white-space: nowrap;
  color: #6a2413;
  background: #fff3d6;
  box-shadow:
    0 0 0 1.5px #6a2413,
    0 5px 14px rgb(20 10 0 / 0.35);
}
.ng-tag b {
  display: block;
  max-width: 15ch;
  overflow-wrap: break-word;
  white-space: normal;
  font-size: 15px;
  font-weight: 700;
}
.ng-tag::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 100%;
  width: 1.5px;
  height: 15px;
  background: #6a2413;
  transform: rotate(3deg);
  transform-origin: 50% 0;
}
:root[data-theme='dark'] .ng-tag::after {
  background: #e7c98f;
}
.open .ng-tag {
  bottom: calc(100% + 14px);
}

/* Phone: your lantern hangs right above, so the tag is tied to the side, over open water. */
@media (max-width: 760px) {
  .ng-tag,
  .open .ng-tag {
    left: calc(100% + 14px);
    bottom: 48%;
    padding: 4px 9px;
    font-size: 12px;
    transform: rotate(-3deg);
  }
  .open .ng-tag {
    left: calc(100% + 34px);
    bottom: 40%;
  }
  .ng-tag b {
    font-size: 14px;
  }
  .ng-tag::after {
    left: -15px;
    top: 50%;
    width: 15px;
    height: 1.5px;
    transform: rotate(3deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ng * {
    animation: none !important;
    transition: none !important;
  }
}
</style>
