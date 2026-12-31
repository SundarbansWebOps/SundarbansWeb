<!-- Site shell: nav, the routed page, the course sheet any page can open, and toasts. -->
<template>
  <!-- #pat-ink, for every painted plate (PatFigure): keylines only — dark pixels stay as warm
       ink, everything lighter drops to transparent. -->
  <svg class="defs" width="0" height="0" aria-hidden="true" focusable="false">
    <filter id="pat-ink" color-interpolation-filters="sRGB">
      <feColorMatrix
        type="matrix"
        values="0 0 0 0 .114  0 0 0 0 .098  0 0 0 0 .082  -2.691 -5.283 -1.026 12 -9.3"
      />
    </filter>
  </svg>
  <a
    v-if="!isLounge && route.name !== 'NotFound'"
    class="skip"
    href="#main-content"
    @click.prevent="skipToMain"
  >
    Skip to main content
  </a>
  <TopNav v-if="!isLounge && route.name !== 'Admin'" />
  <!-- Keyed by route record: the two council pages share one component with different props, and
       a page reads its props once, so a move between them needs a fresh instance. -->
  <RouterView v-slot="{ Component, route: current }">
    <component :is="Component" :key="current.matched.at(-1)?.path" />
    <!-- Pages are lazy chunks: until one loads there is no page above the footer, so it would
         flash right under the nav on every refresh. -->
    <SiteFooter v-if="Component && !isStandalone && route.name !== 'Admin'" />
  </RouterView>
  <CourseSheet />
  <InstallHelp v-if="installHelpOpen" />
  <LoungeDoor v-if="door.rect" overlay entry :rect="door.rect" @done="endDoor" />
  <!-- matched: before the first route resolves, route.path reads '/' on every page. -->
  <LaunchFilm v-if="launch.offer && route.matched.length && route.path === '/'" />
  <Transition name="toast">
    <div v-if="store.toast" class="toast" role="status">{{ store.toast }}</div>
  </Transition>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import TopNav from './components/site/TopNav.vue';
import SiteFooter from './components/site/SiteFooter.vue';
import CourseSheet from './components/site/CourseSheet.vue';
import LoungeDoor from './components/site/LoungeDoor.vue';
import LaunchFilm from './components/site/LaunchFilm.vue';
import InstallHelp from './components/site/InstallHelp.vue';
import { installHelpOpen } from './lib/pwa.js';
import { store, toast } from './lib/store.js';
import { door, endDoor } from './lib/door.js';
import { checkLaunch, launch } from './lib/launch.js';

const route = useRoute();
checkLaunch();
const router = useRouter();
// The sign-in door covers the page until it has opened onto the Lounge. Going anywhere else during
// it ends the door, so nothing is left covering a page.
router.afterEach((to) => {
  if (door.rect && to.path !== door.target) endDoor();
});
router.onError(() => {
  if (!navigator.onLine) toast('You are offline. Connect to open this page.');
});
const isLounge = computed(
  () =>
    route.name === 'Lounge' ||
    route.name === 'LoungeForm' ||
    route.name === 'Gift' ||
    (!route.matched.length && document.documentElement.classList.contains('lounge-active'))
);
const isStandalone = computed(
  () =>
    route.name === 'Lounge' ||
    route.name === 'LoungeForm' ||
    route.name === 'Gift' ||
    route.name === 'Login' ||
    route.name === 'Legacy' ||
    route.name === 'Tenure2023' ||
    route.name === 'Council2021' ||
    route.name === 'Council2022' ||
    (!route.matched.length &&
      (document.documentElement.classList.contains('lounge-active') ||
        document.documentElement.classList.contains('sign-in-active')))
);
function skipToMain() {
  const main = document.getElementById('main-content');
  main?.focus({ preventScroll: true });
  main?.scrollIntoView({ block: 'start' });
}
</script>

<style scoped>
/* The skip link focuses <main id="main-content">, which is page-height. Its focus ring would draw
   two lines down both edges of the page, so the container shows none; the skip link keeps its own. */
:global(#main-content:focus) {
  outline: none;
}
.defs {
  position: absolute;
  width: 0;
  height: 0;
}
.skip {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 300;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--ink);
  color: var(--paper);
  transform: translateY(-160%);
}
.skip:focus {
  transform: translateY(0);
}
.toast {
  position: fixed;
  left: 50%;
  bottom: 84px;
  z-index: 200;
  transform: translateX(-50%);
  padding: 10px 16px;
  border-radius: 12px;
  background: var(--ink);
  color: var(--paper);
  font-size: 14px;
  font-weight: 550;
  box-shadow: var(--shadow);
}
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.25s,
    transform 0.35s var(--ease-spring);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}
</style>
