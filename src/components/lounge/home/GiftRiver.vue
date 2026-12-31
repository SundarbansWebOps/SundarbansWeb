<!--
  The page a shared New Year gift opens on, for anyone, signed in or not (/gift?from=Riya+Sen):
  the Lounge's river at night, with the sender's name on the lantern and their gift on the boat.
  A tap opens it; the sky writes the greeting, signed "from Riya". Then: play it again, or send
  one of your own from the Lounge. The scene and the show are Home's (LoungeHome.vue).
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

      <div class="gr-foot" :class="{ after }">
        <template v-if="!after">
          <h1>{{ from }} sent you a New Year gift</h1>
          <button type="button" class="gp-btn is-big" @click="layer.open()">Open your gift</button>
        </template>
        <template v-else>
          <h1>{{ wish }}</h1>
          <p>Sundarbans student? A gift with your own name is waiting in the Lounge.</p>
          <div class="gr-acts">
            <RouterLink class="gp-btn is-big" to="/lounge">Open mine</RouterLink>
            <RouterLink class="gp-btn is-ghost is-big" to="/">Visit Sundarbans House</RouterLink>
          </div>
        </template>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { giftWish } from '../../../lib/gift-link.js';
import HomeWorld from './HomeWorld.vue';
import Mangrove from './Mangrove.vue';
import NameBeacon from './NameBeacon.vue';
import NewYearClock from './NewYearClock.vue';
import NewYearGift from './NewYearGift.vue';
import NewYearLayer from './NewYearLayer.vue';
import NewYearNight from './NewYearNight.vue';
import RiverBoat from './RiverBoat.vue';
import { useHeroGeo } from './geo.js';
import { onScreen, vLoop } from './motion.js';
import { giftNow, phase, playing, resting } from './newyear/moment.js';

const props = defineProps({ from: { type: String, required: true } });

const heroEl = ref(null);
const layer = ref(null);
const lit = ref(true);
const { phone, geoVars } = useHeroGeo(heroEl);
const heroOn = () => onScreen(heroEl.value);

/* A friend's gift is closed until it is tapped, whatever the member's own is doing. */
phase.value = 'ready';
onBeforeUnmount(() => (phase.value = resting()));

const after = ref(false);
watch(playing, (on) => !on && (after.value = true));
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
.gr-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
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
  .gr-acts {
    justify-content: center;
  }
}
</style>
<style>
/* The words step aside for the show, like everything on Home that is not the river. */
.home[data-ny]:not([data-ny='back']) .gr-foot {
  visibility: hidden;
}
</style>
