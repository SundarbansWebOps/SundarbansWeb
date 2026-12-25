<!-- One tap saves the certificate drawn inside the nearest [data-cert] as a PDF. The page that uses
     it styles the button. -->
<template>
  <button type="button" :disabled="busy" @click="save">
    <LineIcon name="download" />
    <span aria-live="polite">{{
      busy ? 'Making the PDF…' : failed ? 'Try again' : 'Download PDF'
    }}</span>
  </button>
</template>

<script setup>
import { ref } from 'vue';
import LineIcon from '../site/LineIcon.vue';
import { downloadSheet } from './download.js';
import { pdfName } from '../../lib/certificate.js';

const props = defineProps({ award: { type: Object, required: true } });
const busy = ref(false);
const failed = ref(false);

async function save(event) {
  const sheet = event.currentTarget.closest('[data-cert]').querySelector('svg.sheet');
  busy.value = true;
  failed.value = false;
  try {
    await downloadSheet(sheet, pdfName(props.award));
  } catch (error) {
    failed.value = true;
    console.error(error);
  } finally {
    busy.value = false;
  }
}
</script>
