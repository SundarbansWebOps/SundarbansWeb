<!-- An issued certificate by its ID, fetched with its signatures for its owner or a Super Admin. -->
<template>
  <p v-if="error" class="state" role="alert">
    {{ error }} <button type="button" @click="load">Try again</button>
  </p>
  <p v-else-if="!cert" class="state" role="status">Opening the certificate…</p>
  <component :is="printable ? PrintableSheet : CertificateSheet" v-else v-bind="sheetProps(cert)" />
</template>

<script setup>
import { ref, watch } from 'vue';
import CertificateSheet from './CertificateSheet.vue';
import PrintableSheet from './PrintableSheet.vue';
import { errorText } from '../../lib/auth.js';
import { sheetProps } from '../../lib/certificate.js';
import { getCertificate } from '../../lib/lounge.js';

const props = defineProps({ code: { type: String, required: true }, printable: Boolean });
const emit = defineEmits(['open']);
const cert = ref(null);
const error = ref('');
let request = 0;

async function load() {
  const mine = ++request;
  cert.value = null;
  error.value = '';
  try {
    const found = await getCertificate(props.code);
    if (mine !== request) return;
    if (!found) error.value = 'This certificate is not yours, was cancelled, or does not exist.';
    cert.value = found;
    if (found) emit('open', found);
  } catch (err) {
    if (mine === request) error.value = errorText(err);
  }
}
watch(() => props.code, load, { immediate: true });
</script>

<style scoped>
.state {
  margin: 0;
  padding: 24px;
  color: var(--ink-2);
  font-size: 15px;
}
.state button {
  min-height: 44px;
  padding: 0 8px;
  border: 0;
  background: none;
  color: var(--mari-ink);
  font: inherit;
  font-weight: 650;
  text-decoration: underline;
}
</style>
