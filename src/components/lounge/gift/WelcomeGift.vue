<!--
  The welcome gift: a box with a personal letter in it (welcome_gifts). One tap and it plays by
  itself: the box rattles, the lid flies off in a burst of light, an envelope with a heart seal
  climbs out and opens, and the letter comes to the reader. A tap while it plays skips to the
  letter. Reused for every team, and for the letter to everyone: all words come from `gift`.
    sealed   closed, a nudge now and then
    opening  playing to beats.js
    open     the letter, to read; it can be played again
  A letter already read opens straight on `open`. Reduced motion goes there on the tap, silently.
  With no `gift`, it says whose account is signed in, since the link in the mail only works for
  the address it was sent to.
-->
<template>
  <dialog
    ref="dlg"
    class="wg"
    :class="phase"
    :aria-labelledby="gift && phase !== 'open' ? undefined : 'wg-h'"
    :aria-label="gift && phase !== 'open' ? 'A letter for you' : undefined"
    @cancel.prevent="close"
    @close="onClosed"
    @click="skip"
  >
    <div v-if="gift" class="wg-tools">
      <button
        type="button"
        class="wg-tool"
        :aria-pressed="sound"
        aria-label="Sound"
        @click.stop="toggleSound"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />
          <path v-if="sound" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />
          <path v-else d="m16 9.5 5 5M21 9.5l-5 5" />
        </svg>
      </button>
      <button type="button" class="wg-tool" aria-label="Close" @click.stop="close">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>

    <div v-if="gift" ref="scene" class="wg-scene">
      <span class="wg-rays" data-a="rays"></span>
      <span class="wg-aura" data-a="aura"></span>

      <template v-if="phase !== 'open'">
        <span class="wg-box back" data-a="box">
          <picture>
            <source type="image/avif" :srcset="boxAvif" />
            <img :src="box" alt="" draggable="false" />
          </picture>
          <span class="wg-beam" data-a="beam"></span>
        </span>
        <span class="wg-env" data-a="env">
          <svg viewBox="0 0 320 206" aria-hidden="true">
            <path
              class="open-flap"
              data-a="flapIn"
              d="M4 6 151 -112q9-7 18 0L316 6Z"
              fill="#c23a1e"
              stroke="#4a1a0c"
              stroke-width="3"
              stroke-linejoin="round"
            />
            <rect
              x="2"
              y="2"
              width="316"
              height="202"
              rx="7"
              fill="#a02a14"
              stroke="#4a1a0c"
              stroke-width="3"
            />
          </svg>
        </span>
      </template>

      <article
        ref="card"
        class="wg-card"
        data-a="card"
        aria-labelledby="wg-h"
        :inert="phase !== 'open'"
        @click.stop
      >
        <div class="wg-words">
          <p class="wg-kicker" data-w>{{ gift.team }}</p>
          <h2 id="wg-h" ref="heading" tabindex="-1" data-w>
            {{ gift.heading ?? 'Welcome,' }} <span>{{ gift.name }}</span>
          </h2>
          <p v-if="gift.role" class="wg-role" data-w>{{ gift.role }}</p>
          <p class="wg-letter" data-w>{{ gift.letter }}</p>
          <p class="wg-sign" data-w>
            <b>{{ gift.signed_name }}</b
            >{{ gift.signed_role }}
          </p>
          <div class="wg-acts" data-w>
            <button type="button" class="wg-go" @click="close">Go to the Lounge</button>
            <button v-if="!still" type="button" class="wg-again" @click="replay">Open again</button>
          </div>
        </div>
      </article>

      <template v-if="phase !== 'open'">
        <span class="wg-env front" data-a="env">
          <svg viewBox="0 0 320 206" aria-hidden="true">
            <g stroke="#4a1a0c" stroke-width="3" stroke-linejoin="round">
              <path d="M2 9v188q0 7 7 7h302q7 0 7-7V9L172 112q-12 9-24 0Z" fill="#fbe7bd" />
              <path d="M5 202 138 104M315 202 182 104" fill="none" stroke-width="2" />
            </g>
            <path
              d="M22 188h276"
              fill="none"
              stroke="#c23a1e"
              stroke-width="6"
              stroke-linecap="round"
              stroke-dasharray="0 14.5"
            />
            <path
              class="flap"
              data-a="flap"
              d="M4 4h312L171 124q-11 9-22 0Z"
              fill="#f6d99c"
              stroke="#4a1a0c"
              stroke-width="3"
              stroke-linejoin="round"
            />
          </svg>
          <picture>
            <source type="image/avif" :srcset="heartAvif" />
            <img class="wg-seal" data-a="seal" :src="heart" alt="" draggable="false" />
          </picture>
          <svg v-for="i in 7" :key="i" class="wg-heart" viewBox="0 0 24 22" aria-hidden="true">
            <path
              d="M12 21C5 15.5 1 11.5 1 7a5.5 5.5 0 0 1 11-1.5A5.5 5.5 0 0 1 23 7c0 4.5-4 8.5-11 14Z"
            />
          </svg>
        </span>

        <span class="wg-box front" data-a="box">
          <span class="wg-face"
            ><picture>
              <source type="image/avif" :srcset="boxAvif" />
              <img :src="box" alt="" draggable="false" /></picture
          ></span>
          <span class="wg-seam" data-a="seam"></span>
          <picture>
            <source type="image/avif" :srcset="lidAvif" />
            <img class="wg-lid" data-a="lid" :src="lid" alt="" draggable="false" />
          </picture>
        </span>
        <span v-for="i in MOTES" :key="i" class="wg-mote"></span>

        <button
          v-if="phase === 'sealed'"
          ref="tapTarget"
          type="button"
          class="wg-tap"
          @click.stop="open"
        >
          <span><small>For</small> {{ gift.name }}</span>
          <b>Tap to open</b>
        </button>
      </template>
    </div>

    <div v-else class="wg-none" @click.stop>
      <h2 id="wg-h" ref="heading" tabindex="-1">No letter on this account</h2>
      <p>
        You are signed in as <b>{{ member.email }}</b
        >. If a letter was sent to you, sign in with the address that got the mail.
      </p>
      <button type="button" class="wg-go" @click="close">Go to the Lounge</button>
    </div>
    <p class="visually-hidden" role="status">{{ said }}</p>
  </dialog>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { member } from '../fixtures.js';
import { animate, motionTimeout, reduced } from '../home/motion.js';
import { enter, leave } from '../layers.js';
import { read, store } from '../state.js';
import { BEATS as B, KNOCKS } from './beats.js';
import { playChime } from './chime.js';
import box from './art/gift-box.webp';
import boxAvif from './art/gift-box.avif';
import lid from './art/gift-lid.webp';
import lidAvif from './art/gift-lid.avif';
import heart from './art/gift-heart.webp';
import heartAvif from './art/gift-heart.avif';

const props = defineProps({ gift: { type: Object, default: null } });
const emit = defineEmits(['close', 'opened']);

const MOTES = 30;
const SOUND = 'lounge-gift-sound';
const dlg = ref(null);
const scene = ref(null);
const card = ref(null);
const heading = ref(null);
const tapTarget = ref(null);
const phase = ref(props.gift && !props.gift.opened_at ? 'sealed' : 'open');
const still = reduced();
const said = ref('');

/* ---------- Sound: on unless they switched it off here before ---------- */
const sound = ref(read(SOUND) !== 'off');
let hush = null;
function quiet() {
  hush?.();
  hush = null;
}
function toggleSound() {
  sound.value = !sound.value;
  store(SOUND, sound.value ? null : 'off');
  if (!sound.value) quiet();
}

/* ---------- The show ---------- */
let playing = [];
let finish = null;
const part = (name) => [...scene.value.querySelectorAll(`[data-a="${name}"]`)];
/* Everything is scheduled at once from the tap, so skipping is just finishing it all. */
function play(els, at, ms, frames, easing = 'linear', fill = 'both') {
  for (const el of [els].flat())
    playing.push(animate(el, frames, { delay: at, duration: ms, easing, fill }));
}
const OUT = 'cubic-bezier(0.2, 0.75, 0.25, 1)';
const IN = 'cubic-bezier(0.5, 0, 0.9, 0.4)';
const SPRING = 'cubic-bezier(0.25, 1.35, 0.45, 1)';
const move = (x, y, k = 1, r = 0) => `translate(${x}px, ${y}px) scale(${k}) rotate(${r}deg)`;

function open() {
  if (phase.value !== 'sealed') return;
  emit('opened');
  if (reduced()) {
    settle();
    return;
  }
  if (sound.value) hush = playChime();
  phase.value = 'opening';
  said.value = 'Opening your letter';

  const b = part('box')[0].offsetWidth;
  const e = part('env')[0].offsetWidth;

  /* It rattles with every knock, harder each time, then gathers itself. */
  const rattle = [{ offset: 0, transform: 'none' }];
  KNOCKS.forEach((ms, i) => {
    const deg = (i % 2 ? 1 : -1) * (2 + i * 0.35);
    rattle.push(
      { offset: ms / B.pop, transform: `rotate(${deg}deg) translateY(${-1 - i * 0.3}%)` },
      { offset: (ms + 42) / B.pop, transform: `rotate(${-deg * 0.35}deg)` }
    );
  });
  rattle.push({ offset: 1, transform: 'scale(1.07, 0.88)' });
  play(part('box'), 0, B.pop, rattle, 'linear', 'forwards');
  play(part('seam'), 150, B.pop - 150, [{ opacity: 0 }, { opacity: 1 }], 'ease-in');
  play(part('aura'), 0, B.pop, [
    { opacity: 0.25, transform: 'scale(0.7)' },
    { opacity: 0.8, transform: 'scale(1)' },
  ]);

  /* Pop: the lid goes, the box springs back, light pours out. */
  play(
    part('lid'),
    B.pop,
    1150,
    [
      { transform: 'none', opacity: 1, easing: 'cubic-bezier(0.1, 0.6, 0.4, 1)' },
      { transform: move(b * 0.28, -b * 1.2, 1, 48), opacity: 1, offset: 0.45, easing: IN },
      { transform: move(b * 0.95, b * 1.5, 0.9, 150), opacity: 0 },
    ],
    'linear',
    'forwards'
  );
  play(
    part('box'),
    B.pop,
    560,
    [
      { transform: 'scale(1.07, 0.88)' },
      { transform: 'scale(0.95, 1.08)', offset: 0.35 },
      { transform: 'scale(1.02, 0.98)', offset: 0.65 },
      { transform: 'none' },
    ],
    'ease-out',
    'forwards'
  );
  play(part('seam'), B.pop, 260, [{ opacity: 1 }, { opacity: 0 }], 'linear', 'forwards');
  play(part('beam'), B.pop, 1700, [
    { opacity: 0, transform: 'scale(0.6, 0.3)' },
    { opacity: 1, transform: 'none', offset: 0.14 },
    { opacity: 0.75, transform: 'none', offset: 0.6 },
    { opacity: 0, transform: 'none' },
  ]);
  play(
    part('aura'),
    B.pop,
    B.done - B.pop,
    [
      { opacity: 0.8, transform: 'scale(1)' },
      { opacity: 1, transform: 'scale(1.9)', offset: 0.06 },
      { opacity: 0.8, transform: 'scale(1.6)', offset: 0.3 },
      { opacity: 0.55, transform: 'scale(1.6)' },
    ],
    'linear',
    'forwards'
  );
  play(part('rays'), B.pop, B.done - B.pop, [
    { opacity: 0, transform: 'scale(0.3) rotate(0deg)' },
    { opacity: 0.75, transform: 'scale(1) rotate(8deg)', offset: 0.09 },
    { opacity: 0.5, transform: 'scale(1) rotate(40deg)', offset: 0.7 },
    { opacity: 0, transform: 'scale(1) rotate(54deg)' },
  ]);
  [...scene.value.querySelectorAll('.wg-mote')].forEach((m, i) => {
    const a = -Math.PI / 2 + (((i * 0.618) % 1) - 0.5) * 2.3;
    const far = b * (0.7 + ((i * 0.37) % 1) * 0.9);
    const k = 0.5 + ((i * 0.53) % 1);
    play(m, B.pop + (i % 6) * 28, 1500 + (i % 5) * 260, [
      { opacity: 0, transform: move(0, 0, k * 0.4), easing: OUT },
      { opacity: 1, transform: move(Math.cos(a) * far, Math.sin(a) * far, k), offset: 0.45 },
      { opacity: 0, transform: move(Math.cos(a) * far * 1.15, Math.sin(a) * far + b * 0.45, 0.2) },
    ]);
  });

  /* The letter climbs out of the box, and the box leaves. */
  const inBox = (b * 0.74) / e;
  play(
    part('env'),
    B.rise,
    1050,
    [
      { transform: move(0, b * 0.3, inBox), opacity: 0 },
      { transform: move(0, b * 0.26, inBox), opacity: 1, offset: 0.04, easing: OUT },
      { transform: move(0, -b * 0.42, inBox * 1.02, -3), offset: 0.55, easing: 'ease-in-out' },
      { transform: 'none', opacity: 1 },
    ],
    'linear'
  );
  play(
    part('box'),
    B.sink,
    620,
    [
      { transform: 'none', opacity: 1 },
      { transform: `translateY(${b * 0.75}px) scale(0.9)`, opacity: 0 },
    ],
    IN,
    'forwards'
  );

  /* The heart beats, then lifts away as smaller hearts. */
  for (const at of B.heart)
    play(
      part('seal'),
      at,
      520,
      [
        { transform: 'none' },
        { transform: 'scale(1.24)', offset: 0.14 },
        { transform: 'scale(1.03)', offset: 0.36 },
        { transform: 'scale(1.15)', offset: 0.5 },
        { transform: 'none' },
      ],
      'ease-out',
      'none'
    );
  play(
    part('seal'),
    B.unseal,
    420,
    [
      { transform: 'none', opacity: 1 },
      { transform: 'scale(1.3)', opacity: 1, offset: 0.35 },
      { transform: 'translateY(-30%) scale(1.75)', opacity: 0 },
    ],
    'ease-out',
    'forwards'
  );
  [...scene.value.querySelectorAll('.wg-heart')].forEach((h, i) => {
    const x = (i - 3) * e * 0.115;
    const y = -e * (0.42 + ((i * 0.41) % 1) * 0.3);
    play(h, B.unseal + 130 + (i % 3) * 70, 1500, [
      { opacity: 0, transform: move(0, 0, 0.3), easing: OUT },
      { opacity: 1, transform: move(x * 0.8, y * 0.7, 1, i * 7 - 21), offset: 0.4 },
      { opacity: 0, transform: move(x * 1.2, y, 0.8, 21 - i * 7) },
    ]);
  });

  /* The flap folds up: its front closes on the hinge, then its inside opens. */
  play(
    part('flap'),
    B.flap,
    200,
    [{ transform: 'none' }, { transform: 'scaleY(0)' }],
    'ease-in',
    'forwards'
  );
  play(
    part('flapIn'),
    B.flap + 200,
    280,
    [{ transform: 'scaleY(0)' }, { transform: 'none' }],
    SPRING
  );

  /* The letter: a small sheet in the envelope, its foot held at the envelope's foot while it
     slides up; then the envelope drops away and it grows to its reading size. */
  const w = card.value.offsetWidth;
  const h = card.value.offsetHeight;
  const envH = part('env')[0].offsetHeight;
  const rest = card.value.offsetTop + h / 2 - scene.value.offsetHeight / 2;
  const k = (e * 0.9) / w;
  const shown = envH * 0.9;
  const lift = Math.min(envH * 0.62, Math.max(0, h * k - shown));
  const place = (up) => {
    const top = -envH / 2 + envH * 0.05 - up;
    return {
      transform: move(0, top + (h * k) / 2 - rest, k),
      clipPath: `inset(0 0 ${Math.max(0, h - (shown + up) / k)}px 0 round 14px)`,
    };
  };
  play(card.value, B.flap, 1, [{ opacity: 0 }, { opacity: 1 }], 'linear');
  play(card.value, B.slide, B.grow - B.slide, [place(0), place(lift)], 'ease-in-out');
  play(
    card.value,
    B.grow,
    680,
    [place(lift), { transform: 'none', clipPath: 'inset(0 0 0px 0 round 14px)' }],
    OUT,
    'forwards'
  );
  play(
    part('env'),
    B.grow - 60,
    300,
    [
      { transform: 'none', opacity: 1 },
      { transform: `translateY(${e * 0.45}px) scale(0.92)`, opacity: 0 },
    ],
    'ease-in',
    'forwards'
  );
  card.value.querySelectorAll('[data-w]').forEach((el, i) =>
    play(
      el,
      B.read + i * 95,
      480,
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'none' },
      ],
      OUT
    )
  );

  finish = motionTimeout(settle, B.done);
}

/* The letter at rest. Every effect ends where the plain styles already are. */
async function settle() {
  finish?.();
  finish = null;
  phase.value = 'open';
  await nextTick();
  for (const a of playing) a.cancel();
  playing = [];
  said.value = '';
  heading.value?.focus({ preventScroll: true });
}
function skip() {
  if (phase.value !== 'opening') return;
  quiet();
  settle();
}
async function replay() {
  quiet();
  phase.value = 'sealed';
  card.value.scrollTop = 0;
  await nextTick();
  open();
}

/* ---------- The pop-up: Esc, Back and focus, like LoungeDialog ---------- */
let closed = false;
let leaving = false;
const closeNow = () => dlg.value?.open && dlg.value.close();
async function close() {
  if (leaving || closed) return;
  leaving = true;
  quiet();
  if (!reduced())
    await animate(dlg.value, [{ opacity: 1 }, { opacity: 0 }], {
      duration: 220,
      fill: 'forwards',
    }).finished.catch(() => {});
  closeNow();
}
function onClosed() {
  if (closed) return;
  closed = true;
  quiet();
  finish?.();
  leave(closeNow);
  emit('close');
}
onMounted(() => {
  dlg.value.showModal();
  enter(closeNow);
  (tapTarget.value ?? heading.value)?.focus({ preventScroll: true });
});
onBeforeUnmount(() => {
  quiet();
  finish?.();
  for (const a of playing) a.cancel();
  if (!closed && dlg.value?.open) {
    closed = true;
    dlg.value.close();
    leave(closeNow);
  }
});
</script>

<style scoped>
/* Always night in here, in both themes: the light needs the dark. The letter is print. */
.wg {
  --b: min(330px, 70vw, 44dvh, 75dvh - 165px);
  --e: min(360px, 78vw, 50dvh);
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
  color: #fcecc8;
  background: radial-gradient(circle at 50% 54%, #57200f 0, #2a0f08 42%, #120604 100%);
  font-family: var(--font);
}
.wg[open] {
  animation: wg-in 320ms linear;
}
.wg::backdrop {
  background: #120604;
}
@keyframes wg-in {
  from {
    opacity: 0;
  }
}
.wg-scene {
  position: absolute;
  inset: 0;
}
.wg-scene > * {
  position: absolute;
  left: 50%;
}
.wg img,
.wg svg {
  display: block;
  user-select: none;
}

/* ---------- Light ---------- */
.wg-aura,
.wg-rays {
  top: 54%;
  pointer-events: none;
  opacity: 0;
}
.wg-aura {
  width: calc(var(--b) * 2.2);
  aspect-ratio: 1;
  margin: calc(var(--b) * -1.1);
  border-radius: 50%;
  background: radial-gradient(
    closest-side,
    rgb(255 214 130 / 0.75),
    rgb(255 160 60 / 0.28) 45%,
    transparent
  );
}
.sealed .wg-aura {
  opacity: 0.25;
  transform: scale(0.7);
}
.open .wg-aura {
  opacity: 0.55;
  transform: scale(1.6);
}
.wg-rays {
  width: calc(var(--b) * 5);
  aspect-ratio: 1;
  margin: calc(var(--b) * -2.5);
  background: repeating-conic-gradient(
    rgb(255 205 110 / 0.34) 0deg 7deg,
    transparent 13deg 24deg,
    rgb(255 205 110 / 0.34) 30deg
  );
  mask-image: radial-gradient(closest-side, #000 8%, transparent 88%);
}
.wg-beam {
  position: absolute;
  inset: -150% -32% 84%;
  opacity: 0;
  transform-origin: 50% 100%;
  filter: blur(12px);
}
.wg-beam::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to top,
    rgb(255 236 170 / 0.95),
    rgb(255 196 90 / 0.35) 50%,
    transparent
  );
  clip-path: polygon(0 0, 100% 0, 76% 100%, 24% 100%);
}
.wg-mote {
  top: calc(50% + var(--b) * 0.02);
  width: 9px;
  height: 9px;
  margin-left: -4.5px;
  border-radius: 50%;
  opacity: 0;
  pointer-events: none;
  background: #ffe9ad;
  box-shadow: 0 0 10px 3px rgb(255 190 80 / 0.75);
}

/* ---------- The box: its back, then (over the letter) its front ---------- */
.wg-box {
  top: calc(50% - var(--b) * 0.08);
  width: var(--b);
  aspect-ratio: 760 / 546;
  margin-left: calc(var(--b) / -2);
  transform-origin: 50% 100%;
  pointer-events: none;
}
.wg-box img {
  width: 100%;
  height: auto;
}
.wg-face {
  display: block;
  clip-path: inset(16.6% 0 0 0);
}
.wg-box .wg-lid {
  position: absolute;
  left: -1.5%;
  bottom: 81%;
  width: 103%;
}
.wg-seam {
  position: absolute;
  left: 2%;
  right: 2%;
  top: 15%;
  height: 4.5%;
  border-radius: 50%;
  opacity: 0;
  background: #fff1c4;
  box-shadow:
    0 0 10px 4px #ffd27a,
    0 0 38px 14px rgb(255 170 60 / 0.85);
}
.sealed .wg-box {
  animation: wg-nudge 3.4s ease-in-out 900ms infinite;
}
@keyframes wg-nudge {
  0%,
  74%,
  100% {
    transform: none;
  }
  78%,
  88% {
    transform: rotate(-2.2deg) translateY(-1%);
  }
  83%,
  93% {
    transform: rotate(2.2deg) translateY(-1%);
  }
}

/* ---------- The envelope ---------- */
.wg-env {
  top: 50%;
  width: var(--e);
  aspect-ratio: 320 / 206;
  margin: calc(var(--e) * -0.322) 0 0 calc(var(--e) / -2);
  opacity: 0;
  pointer-events: none;
}
.wg-env svg {
  width: 100%;
  overflow: visible;
}
.open-flap {
  transform: scaleY(0);
  transform-origin: 0 6px;
}
.flap {
  transform-origin: 0 4px;
}
.wg-seal {
  position: absolute;
  left: 38%;
  top: 38%;
  width: 24%;
  height: auto;
  filter: drop-shadow(0 3px 3px rgb(60 15 0 / 0.4));
}
.wg-env .wg-heart {
  position: absolute;
  left: 47%;
  top: 48%;
  width: 6%;
  opacity: 0;
  fill: #ff6b4a;
}

/* ---------- The letter: printed paper, the same in both themes ---------- */
.wg-card {
  box-sizing: border-box;
  inset: 68px 0 20px;
  width: min(460px, 100vw - 32px);
  height: fit-content;
  max-height: calc(100dvh - 88px);
  margin: auto;
  overflow: auto;
  overscroll-behavior: contain;
  border-radius: 14px;
  color: #2a1a0f;
  background:
    url('../../../assets/pat/band.webp') 0 0 / auto 18px repeat-x,
    linear-gradient(#fdf3da, #f8e6c0);
  box-shadow: 0 22px 60px -18px rgb(0 0 0 / 0.7);
}
.sealed .wg-card,
.opening .wg-card {
  visibility: hidden;
  overflow: hidden;
}
.opening .wg-card {
  visibility: visible;
}
.wg-words {
  padding: 46px clamp(22px, 7vw, 40px) 30px;
  text-align: center;
}
.wg-words > * {
  margin: 0;
}
.wg-kicker {
  font-size: 15px;
  font-weight: 650;
  color: #915114;
}
.wg-card h2 {
  margin-top: 8px;
  font-size: 19px;
  font-weight: 550;
  line-height: 1.2;
  outline: none;
}
.wg-card h2 span {
  display: block;
  margin-top: 2px;
  font-size: clamp(33px, 9.5vw, 44px);
  font-weight: 780;
  line-height: 1.02;
  letter-spacing: -0.035em;
  overflow-wrap: anywhere;
}
.wg-role {
  width: fit-content;
  margin: 14px auto 0;
  padding: 5px 14px 4px;
  border-radius: 99px;
  font-size: 14px;
  font-weight: 650;
  color: #fcf3dd;
  background: #b8341b;
}
.wg-letter {
  margin-top: 20px;
  font-size: 17px;
  line-height: 1.55;
  text-align: left;
  color: #45301f;
  white-space: pre-line;
}
.wg-sign {
  margin-top: 18px;
  font-size: 14px;
  line-height: 1.4;
  text-align: left;
  color: #6b4f39;
}
.wg-sign b {
  display: block;
  font-size: 17px;
  color: #2a1a0f;
}
.wg-acts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px 14px;
  margin-top: 24px;
}
.wg-go,
.wg-again {
  min-height: 46px;
  border: 0;
  font: inherit;
  font-size: 16px;
  font-weight: 650;
  cursor: pointer;
}
.wg-go {
  padding: 0 24px;
  border: 1.5px solid #2a1a0f;
  border-radius: 99px;
  color: #2a1a0f;
  background: #f2a93b;
}
.wg-go:hover {
  background: #ffbd55;
}
.wg-again {
  padding: 0 10px;
  color: #7a4310;
  background: none;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* ---------- The tap: the whole box, with its words under it ---------- */
.wg-tap {
  top: calc(50% - var(--b) * 0.46);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  width: max(var(--b) * 1.06, 280px);
  height: calc(var(--b) * 1.13 + 104px);
  transform: translateX(-50%);
  padding: 0;
  border: 0;
  border-radius: 20px;
  color: inherit;
  background: none;
  font: inherit;
  line-height: 1.15;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.wg-tap span {
  font-size: clamp(22px, 6vw, 27px);
  font-weight: 720;
  letter-spacing: -0.02em;
}
.wg-tap small {
  font-size: 0.72em;
  font-weight: 500;
  letter-spacing: 0;
}
.wg-tap b {
  margin-top: 10px;
  padding: 9px 20px 8px;
  border-radius: 99px;
  font-size: 16px;
  font-weight: 650;
  color: #2a1a0f;
  background: #f2a93b;
}
.wg :focus-visible {
  outline: 3px solid #ffd27a;
  outline-offset: 4px;
}
.wg-card :focus-visible {
  outline-color: #915114;
}
.wg h2:focus-visible,
.wg-tap:focus-visible {
  outline: none;
}
.wg-tap:focus-visible b {
  outline: 3px solid #ffd27a;
  outline-offset: 4px;
}

/* ---------- Corners, and the wrong account ---------- */
.wg-tools {
  position: absolute;
  z-index: 5;
  top: max(12px, env(safe-area-inset-top));
  right: 12px;
  display: flex;
  gap: 4px;
}
.wg-tool {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border: 0;
  border-radius: 50%;
  color: #fcecc8;
  background: rgb(252 236 200 / 0.12);
  cursor: pointer;
}
.wg-tool:hover {
  background: rgb(252 236 200 / 0.22);
}
.wg-tool svg {
  width: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.wg-none {
  position: absolute;
  inset: 0;
  width: min(420px, 100vw - 48px);
  height: fit-content;
  margin: auto;
  text-align: center;
}
.wg-none h2 {
  margin: 0;
  font-size: 28px;
  letter-spacing: -0.03em;
  outline: none;
}
.wg-none p {
  margin: 12px 0 24px;
  font-size: 17px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

@media (prefers-reduced-motion: reduce) {
  .wg,
  .wg * {
    animation: none;
    /* Not even an instant one: the letter must be visible by the time it takes focus. */
    transition: none;
  }
}
</style>
