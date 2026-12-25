<!--
  My certificates: a grid of the member's certificates; tap one to see it full size in the
  same pop-up with Download and a Verify link, then Back to the grid. The name printed on
  them is locked here; a change is a request to the council (spec 002, Open).
  Opened from the profile menu (grid), from Events or from the "waiting" strip (straight to one
  certificate). Minis are printed artefacts: cream paper in both themes. A community certificate
  (`award`) has its ID in `code` and is drawn by IssuedSheet; the older ones are images.
-->
<template>
  <LoungeDialog ref="dlg" class="ld-wide" labelledby="cp-h" @close="emit('close')">
    <div class="cp">
      <template v-if="!current">
        <p class="gp-kicker">Your profile</p>
        <h2 id="cp-h" ref="headEl" class="ed-h" tabindex="-1">
          My certificates <span class="gp-badge cp-n">{{ certificates.length }}</span>
        </h2>
        <p class="cp-sub">
          Certificates you earned at events. If one is waiting, confirm the name to print on it.
        </p>
        <ul v-if="certificates.length" class="cp-grid">
          <li v-for="c in certificates" :key="c.id">
            <button
              type="button"
              class="mini"
              :class="commOf(c.event).cls"
              :data-id="c.id"
              @click="show(c.id)"
            >
              <span class="mini-band" aria-hidden="true"></span>
              <img class="mini-crest" :src="CREST" alt="" width="30" height="30" />
              <span class="mini-stamp" aria-hidden="true"></span>
              <img class="mini-art" :src="commOf(c.event).art" alt="" loading="lazy" />
              <span class="mini-k">{{
                !c.award || c.award === 'Participation' ? 'Certificate of participation' : c.award
              }}</span>
              <span class="mini-name">{{ c.event.name }}</span>
              <span class="mini-meta">
                <span class="mini-comm">{{ commOf(c.event).label }}</span> · {{ longDate(c.event) }}
              </span>
              <span class="mini-id tnum">{{
                c.award ? c.code || 'Waiting for your name' : c.id
              }}</span>
            </button>
          </li>
        </ul>
        <div v-else class="ev-empty">
          <img :src="SEAL" alt="" width="160" height="160" />
          <h3>No certificates yet</h3>
          <p>Stay 20 minutes or more at an event and its certificate shows up here.</p>
        </div>
      </template>

      <template v-else>
        <button ref="backEl" type="button" class="cp-back" @click="back">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
          All certificates
        </button>
        <p class="gp-kicker">
          <span class="ed-comm" :class="commOf(current.event).cls">{{
            commOf(current.event).label
          }}</span>
          ·
          <span class="tnum">{{ current.award ? current.code || current.award : current.id }}</span>
        </p>
        <h2 id="cp-h" class="ed-h">{{ current.event.name }}</h2>
        <div v-if="needsConfirm" class="cp-noname gp-inset">
          <p>
            {{
              current.award
                ? `Your ${current.award} certificate is ready.`
                : 'This event released a certificate.'
            }}
            Confirm the name that prints. It stays locked after that; Lounge name edits do not
            change it.
          </p>
          <form class="evd-form" @submit.prevent="confirmName">
            <label>
              <span>Name on the certificate</span>
              <input v-model="nameDraft" type="text" required maxlength="200" autocomplete="name" />
            </label>
            <p v-if="nameError" class="ff-err" role="alert">{{ nameError }}</p>
            <button type="submit" class="gp-btn" :disabled="nameBusy">
              {{ nameBusy ? 'Saving…' : 'Confirm name' }}
            </button>
          </form>
        </div>
        <div v-else-if="!printed" class="cp-noname gp-inset">
          <p>No printed name is stored yet. It is asked when a released certificate needs one.</p>
        </div>
        <div v-else-if="current.award" class="cp-cert">
          <IssuedSheet :code="current.code" />
        </div>
        <div v-else class="cp-cert" :class="{ ready: url }">
          <img
            v-if="url"
            :src="url"
            :alt="`Certificate of participation for ${printed}, ${current.event.name}, ${longDate(current.event)}`"
            width="1600"
            height="1130"
          />
          <p v-else-if="drawError" class="cp-cooking" role="status">
            The certificate image couldn't load.
            <button type="button" class="gp-link" @click="draw(current)">Try again</button>
          </p>
          <p v-else class="cp-cooking">Pressing the seal…</p>
        </div>

        <p v-if="printed && !needsConfirm" class="cp-name">
          <span
            >Printed name <b>{{ printed }}</b></span
          >
          <button v-if="!asked" type="button" class="gp-link" @click="asked = true">
            Request a change
          </button>
        </p>
        <form v-if="asked && printed" class="evd-form" @submit.prevent="sendChange">
          <label>
            <span>New printed name</span>
            <input v-model="changeName" type="text" required maxlength="200" />
          </label>
          <label>
            <span>Why</span>
            <textarea v-model="changeReason" rows="2" required maxlength="2000"></textarea>
          </label>
          <p v-if="changeError" class="ff-err" role="alert">{{ changeError }}</p>
          <p v-if="changeSent" class="pe-saved" role="status">Request sent to the council.</p>
          <button type="submit" class="gp-btn" :disabled="changeBusy">
            {{ changeBusy ? 'Sending…' : 'Send request' }}
          </button>
        </form>

        <div v-if="printed && !needsConfirm" class="reg-acts">
          <a v-if="current.award" class="gp-btn is-big" :href="`#/certificate/${current.code}`">
            Open to save as PDF
          </a>
          <a
            v-else
            class="gp-btn is-big"
            :class="{ off: !url }"
            :href="url || undefined"
            :aria-disabled="url ? undefined : 'true'"
            :download="`sundarbans-${current.id}.png`"
          >
            <svg class="ic" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
            </svg>
            Download
          </a>
          <a
            class="gp-btn is-ghost is-big"
            :href="verifyHref(publicId)"
            target="_blank"
            rel="noopener noreferrer"
          >
            Verify link <span aria-hidden="true">↗</span>
          </a>
        </div>
        <p v-if="!needsConfirm" class="cp-verify">
          Anyone can check this certificate at <span class="tnum">{{ verifyText }}</span>
        </p>
      </template>
    </div>
  </LoungeDialog>
</template>

<script setup>
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import CREST from '../../assets/crest.webp';
import LoungeDialog from './LoungeDialog.vue';
import { renderCertificate, renderOnTemplate } from './cert.js';
import { errorText } from '../../lib/auth.js';
import { verifyUrl } from '../../lib/certificate.js';
import { certificates, commKey, commOf, longDate, verifyHref } from './events.js';
import { member } from './fixtures.js';
import { askCertNameChange, confirmPrintedName } from './session.js';
import { certName, preferredName } from './state.js';

const props = defineProps({ start: { type: String, default: '' } });
const emit = defineEmits(['close']);

// The certificate art loads only when one is opened.
const IssuedSheet = defineAsyncComponent(() => import('../certificates/IssuedSheet.vue'));

const SEAL = new URL('./art/prop-seal.webp', import.meta.url).href;
const dlg = ref(null);
const headEl = ref(null);
const backEl = ref(null);
const currentId = ref(props.start || null);
const current = computed(() => certificates.value.find((c) => c.id === currentId.value) ?? null);
const url = ref('');
const drawError = ref(false);
const asked = ref(false);
const nameDraft = ref(certName.value || preferredName.value || member.full_name || '');
const nameBusy = ref(false);
const nameError = ref('');
const changeName = ref('');
const changeReason = ref('');
const changeBusy = ref(false);
const changeError = ref('');
const changeSent = ref(false);
const printed = computed(() => current.value?.certificate_name || certName.value);
const needsConfirm = computed(() => {
  const c = current.value;
  if (!c) return false;
  if (c.award) return !c.code;
  return !printed.value && !!(c.event?.needs_certificate_name || c.needs_certificate_name);
});
const publicId = computed(() => current.value?.code || current.value?.id);
const verifyText = computed(() => verifyUrl(publicId.value).replace('https://', ''));

const cache = new Map();
let token = 0;
async function draw(c) {
  const mine = ++token;
  drawError.value = false;
  const key = `${c.id}|${printed.value}`;
  url.value = cache.get(key) ?? '';
  if (url.value) return;
  try {
    const png = c.template_url
      ? await renderOnTemplate({ templateUrl: c.template_url, name: printed.value, certId: c.id })
      : await renderCertificate({
          name: printed.value,
          roll: member.roll,
          region: member.region.name,
          cert: c,
          when: c.event?.starts_at ? longDate(c.event) : c.event_date || '',
          commKey: commKey(c.event),
          commLabel: commOf(c.event).label,
          art: commOf(c.event).art,
        });
    cache.set(key, png);
    if (mine === token) url.value = png;
  } catch (err) {
    if (mine === token) drawError.value = true;
    console.error(err);
  }
}

watch(
  [current, printed],
  ([c, name]) => {
    asked.value = false;
    if (c && name && !c.award) draw(c);
    else {
      ++token;
      url.value = '';
      drawError.value = false;
    }
  },
  { immediate: true }
);

async function confirmName() {
  nameBusy.value = true;
  nameError.value = '';
  try {
    await confirmPrintedName(nameDraft.value);
  } catch (err) {
    nameError.value = errorText(err);
  } finally {
    nameBusy.value = false;
  }
}

async function sendChange() {
  changeBusy.value = true;
  changeError.value = '';
  try {
    await askCertNameChange(changeName.value, changeReason.value);
    changeSent.value = true;
  } catch (err) {
    changeError.value = errorText(err);
  } finally {
    changeBusy.value = false;
  }
}

async function show(id) {
  currentId.value = id;
  await nextTick();
  backEl.value?.focus();
}

async function back() {
  const from = currentId.value;
  currentId.value = null;
  await nextTick();
  const card = document.querySelector(`.cp-grid [data-id="${from}"]`);
  (card ?? headEl.value)?.focus();
}
</script>
