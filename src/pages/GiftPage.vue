<!-- A New Year gift someone shared (/gift?from=…), open to everyone. It borrows the Lounge's
     painted river without its session: no sign-in, no member data. -->
<template>
  <GiftRiver :key="from" :from="from" />
</template>

<script setup>
import { computed, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import GiftRiver from '../components/lounge/home/GiftRiver.vue';
import { activateMotion, stopMotion } from '../components/lounge/home/motion.js';
import { activate, dispose } from '../components/lounge/tide.js';
import { cleanSender } from '../lib/gift-link.js';
import { theme } from '../lib/theme.js';
import '../components/lounge/motion.css';
import '../components/lounge/lounge.css';
import '../components/lounge/tokens.css';
import '../components/lounge/cards.css';
import '../components/lounge/panels.css';

const route = useRoute();
const from = computed(() => cleanSender([route.query.from].flat()[0]));

/* The gift is for the night. The visitor's own theme is not changed, only not used here. */
const own = theme.value;
theme.value = 'dark';
document.documentElement.classList.add('lounge-active');
delete document.documentElement.dataset.gift;
activate();
activateMotion();

onBeforeUnmount(() => {
  dispose();
  stopMotion();
  document.documentElement.classList.remove('lounge-active', 'lite', 'm-hidden');
  theme.value = own;
});
</script>
