<!--
  The page a shared New Year gift opens on, for anyone, signed in or not (/gift?from=Riya+Sen):
  the Lounge's river at night, with the sender's name on the lantern and their gift on the boat.
  A tap opens it; the sky writes the greeting, signed "from Riya". Then: play it again, or
  send one on with your own name. The scene and the show are Home's (LoungeHome.vue).
-->
<template>
  <main id="main-content" class="home gr" :class="{ phone }" :style="geoVars" tabindex="-1">
    <section ref="heroEl" v-loop class="hero">
      <div class="scene" aria-hidden="true">
        <HomeWorld :phone="phone" :visible="heroOn" />
        <div class="h-mangrove"><Mangrove :phone="phone" calm :visible="heroOn" /></div>
        <div class="h-boat">
          <RiverBoat tappable :lamp-delay="500"><NewYearGift /></RiverBoat>
        </div>
        <div class="h-fade"></div>
      </div>

      <NewYearNight :phone="phone" />
      <NewYearClock :phone="phone" />
      <NewYearLayer ref="layer" :phone="phone" :from="from" @lantern="lit = $event" />

      <div class="h-mine">
        <div class="h-mine-in">
          <span class="h-refl" aria-hidden="true"><i></i><i></i><i></i></span>
          <NameBeacon :name="from" :lit="lit" string :cta="false" />
        </div>
      </div>

      <div v-show="!arriving" class="gr-foot" :class="{ after }">
        <p class="gr-house">
          <img :src="CREST" alt="" width="30" height="30" />
          Sundarbans House, IIT Madras BS
        </p>
        <template v-if="!after">
          <h1>{{ from }} sent you a New Year gift</h1>
          <button type="button" class="gp-btn is-big" @click="layer.open()">Open your gift</button>
        </template>
        <template v-else>
          <h1>{{ wish }}</h1>
          <button type="button" class="gp-btn is-big" @click="sharing = true">
            Send one to a friend
          </button>
          <p>
            In Sundarbans House at IIT Madras BS?
            <RouterLink class="gp-link" to="/lounge">Sign in to open your own gift</RouterLink>
            or <RouterLink class="gp-link" to="/">visit our site</RouterLink>.
          </p>
        </template>
      </div>
      <NewYearShare v-if="sharing" @close="sharing = false" />
    </section>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import CREST from '../../../assets/crest.webp';
import { giftWish } from '../../../lib/gift-link.js';
import HomeWorld from './HomeWorld.vue';
import Mangrove from './Mangrove.vue';
import NameBeacon from './NameBeacon.vue';
import NewYearClock from './NewYearClock.vue';
import NewYearGift from './NewYearGift.vue';
import NewYearLayer from './NewYearLayer.vue';
import NewYearNight from './NewYearNight.vue';
import NewYearShare from './NewYearShare.vue';
import RiverBoat from './RiverBoat.vue';
import { useHeroGeo } from './geo.js';
import { onScreen, reduced, vLoop } from './motion.js';
import { giftNow, phase, playing, resting, tapped } from './newyear/moment.js';

const props = defineProps({ from: { type: String, required: true } });

const heroEl = ref(null);
const layer = ref(null);
const lit = ref(true);
const { phone, geoVars } = useHeroGeo(heroEl);
const heroOn = () => onScreen(heroEl.value);

/* A friend's gift is closed until it is tapped, whatever the member's own is doing. */
phase.value = 'ready';
onBeforeUnmount(() => (phase.value = resting()));

/* Tapped on the public Home (HomeGift.vue): the page change carries that gift onto the boat, and it
   opens as soon as it lands. */
const arriving = ref(tapped.value);
tapped.value = false;
function land() {
  layer.value?.open();
  arriving.value = playing.value;
}
onMounted(() => {
  if (!arriving.value) return;
  if (!document.startViewTransition || reduced()) return land();
  document.addEventListener('pagetransitionend', land, { once: true });
});
onBeforeUnmount(() => document.removeEventListener('pagetransitionend', land));

const sharing = ref(false);
const after = ref(false);
watch(playing, (on) => {
  if (on) return;
  after.value = true;
  arriving.value = false;
});
const wish = computed(() => giftWish(props.from, giftNow()));
</script>

<style scoped>
.gr {
  --nav-h: 0px;
  --banner-h: 0px;
}
.gr:focus {
  outline: none;
}
.gr .hero {
  height: max(560px, 100svh);
}
/* The words sit on open water beside the lantern; on a phone, under the boat. */
.gr-foot {
  position: absolute;
  z-index: 3;
  left: 53%;
  top: 48%;
  display: grid;
  justify-items: start;
  gap: 18px;
  width: min(520px, 34%);
  color: var(--h-on-water);
}
.gr-foot .gr-house {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 14px;
  font-weight: 600;
}
.gr-house img {
  border-radius: 50%;
}
.gr-foot h1 {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: clamp(30px, 3.5vw, 50px);
  font-weight: 750;
  line-height: 1.04;
  letter-spacing: -0.03em;
  text-wrap: balance;
}
.gr-foot p {
  margin: 0;
  max-width: 44ch;
  font-size: 15px;
  line-height: 1.45;
  text-wrap: balance;
  color: var(--h-on-water-2);
}
@media (max-width: 760px) {
  .gr-foot {
    left: 16px;
    right: 16px;
    top: auto;
    bottom: max(28px, 4vh);
    justify-items: center;
    gap: 14px;
    width: auto;
    text-align: center;
  }
  .gr-foot h1 {
    font-size: 27px;
    line-height: 1.12;
  }
}
</style>
<style>
/* The words step aside for the show, like everything on Home that is not the river. */
.home[data-ny]:not([data-ny='back']) .gr-foot {
  visibility: hidden;
}

/* From the public Home: its boat sails from day into night with the gift on board, or the gift comes
   down onto the deck from the rod (HomeGift.vue sets data-sail for the length of the page change). */
[data-sail] :is(.pat, .gr) .ng {
  view-transition-name: ny-gift;
}
/* It opens when it lands: no "Tap to open" on the way. */
[data-sail] .gr .ng-tag {
  visibility: hidden;
}
[data-sail='boat'] :is(.pat .boat, .gr .h-boat) {
  view-transition-name: ny-boat;
}
[data-sail]::view-transition-group(*) {
  animation-duration: 1000ms;
  animation-timing-function: cubic-bezier(0.55, 0, 0.15, 1);
}
[data-sail]::view-transition-old(*),
[data-sail]::view-transition-new(*) {
  animation-duration: 1000ms;
}
[data-sail]::view-transition-group(ny-gift) {
  z-index: 1;
}
</style>
