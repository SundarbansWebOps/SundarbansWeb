<!-- Sends the New Year gift on: what the friend will see, signed with the sender's name, and the
     ways to send it. The link opens for anyone, no sign-in (GiftRiver.vue). Without a `name` (someone
     passing on a gift they were sent, or a member who has not set one) it asks for one. -->
<template>
  <LoungeDialog labelledby="nys-h" @close="emit('close')">
    <h2 id="nys-h" class="nys-h">Send a New Year gift</h2>
    <p class="nys-sub">Anyone can open it. They don’t need an account.</p>

    <label v-if="!name" class="nys-name">
      Your name
      <input
        ref="nameEl"
        v-model="typed"
        type="text"
        autocomplete="given-name"
        maxlength="40"
        :aria-invalid="missing || undefined"
        :aria-describedby="missing ? 'nys-missing' : undefined"
        @input="missing = false"
      />
      <span v-if="missing" id="nys-missing" role="alert">Add your name so they know it’s you.</span>
    </label>

    <figure class="nys-card">
      <img src="/gift-preview.jpg" alt="" width="1200" height="630" />
      <figcaption>
        <b>{{ wish }}</b>
        <span>{{ GIFT_ABOUT }}</span>
      </figcaption>
    </figure>

    <a
      class="gp-btn is-big is-block"
      :href="whatsapp"
      target="_blank"
      rel="noopener"
      @click="signed() || $event.preventDefault()"
    >
      Send on WhatsApp
    </a>
    <div class="nys-more">
      <button type="button" class="gp-btn is-ghost" @click="copy">
        {{ copied ? 'Link copied' : 'Copy link' }}
      </button>
      <button v-if="canShare" type="button" class="gp-btn is-ghost" @click="share">
        More ways
      </button>
    </div>
    <!-- Clipboard blocked: the link, to copy by hand. -->
    <input
      v-if="failed"
      class="nys-url"
      :value="link"
      readonly
      aria-label="Gift link"
      @focus="$event.target.select()"
    />
    <p class="visually-hidden" role="status">{{ copied ? 'Link copied' : '' }}</p>
  </LoungeDialog>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import { GIFT_ABOUT, giftLink, giftWish } from '../../../lib/gift-link.js';
import LoungeDialog from '../LoungeDialog.vue';
import { giftNow } from './newyear/moment.js';

const props = defineProps({ name: { type: String, default: '' } });
const emit = defineEmits(['close']);

const typed = ref('');
const nameEl = ref(null);
const missing = ref(false);
const from = computed(() => props.name || typed.value);
function signed() {
  missing.value = !/\p{L}/u.test(from.value);
  if (missing.value) nameEl.value?.focus();
  return !missing.value;
}

/* Follows the countdown: a sheet left open over midnight stops saying "in advance". */
const wish = computed(() => giftWish(from.value, giftNow()));
const link = computed(() => giftLink(location.origin, from.value));
const text = computed(() => `${wish.value}! Tap to see it:`);
const whatsapp = computed(
  () => `https://wa.me/?text=${encodeURIComponent(`${text.value}\n${link.value}`)}`
);

const copied = ref(false);
const failed = ref(false);
let timer = 0;
async function copy() {
  if (!signed()) return;
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(link.value);
    copied.value = true;
    timer = setTimeout(() => (copied.value = false), 1800);
  } catch {
    failed.value = true;
  }
}
onBeforeUnmount(() => clearTimeout(timer));

const canShare = !!navigator.share;
const share = () =>
  signed() && navigator.share({ text: text.value, url: link.value }).catch(() => {});
</script>

<style scoped>
.nys-h {
  margin: 0;
  padding-right: 44px;
  font-size: 24px;
  font-weight: 750;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--t-1);
}
.nys-sub {
  margin: 6px 0 16px;
  font-size: 14.5px;
  color: var(--t-2);
}
.nys-name {
  display: grid;
  gap: 6px;
  margin-bottom: 16px;
  font-size: 14px;
  font-weight: 650;
  color: var(--t-1);
}
.nys-name span {
  font-weight: 600;
  color: var(--live);
}
.nys-name input {
  width: 100%;
  min-height: 46px;
  padding: 6px 12px;
  border: var(--kw) solid var(--keyline);
  border-radius: 6px;
  background: var(--paper-2);
  color: var(--t-1);
  font: inherit;
  font-size: 16px;
}
.nys-card {
  margin: 0 0 18px;
  overflow: hidden;
  border: var(--kw) solid var(--keyline);
  border-radius: 10px;
  background: var(--paper-2);
}
.nys-card img {
  display: block;
  width: 100%;
  height: auto;
}
.nys-card figcaption {
  display: grid;
  gap: 3px;
  padding: 11px 14px 12px;
  font-size: 13.5px;
  line-height: 1.35;
  color: var(--t-2);
}
.nys-card b {
  overflow-wrap: anywhere;
  font-size: 15.5px;
  font-weight: 700;
  color: var(--t-1);
}
.nys-more {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}
.nys-more .gp-btn {
  flex: 1;
}
.nys-url {
  width: 100%;
  min-height: 44px;
  margin-top: 12px;
  padding: 6px 10px;
  border: var(--kw) solid var(--keyline);
  border-radius: 4px;
  background: var(--paper-2);
  color: var(--t-1);
  font: inherit;
  font-size: 16px;
}
</style>
