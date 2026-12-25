<!-- One issued certificate, ready to save as a PDF: for its owner and Super Admins. -->
<template>
  <main class="wrap">
    <header class="head rise no-print" style="--i: 0">
      <div>
        <h1>{{ cert ? awardName(cert) : 'Certificate' }}</h1>
        <p v-if="cert" class="sub">{{ cert.event_name }}, {{ cert.name }}</p>
      </div>
      <div v-if="cert" class="acts">
        <button type="button" class="go" @click="print">Save as PDF</button>
        <a
          class="ghost"
          :href="`#/verify-certificate?id=${cert.code}`"
          target="_blank"
          rel="noopener noreferrer"
          >Check it on the Verify page</a
        >
      </div>
    </header>
    <p v-if="cert" class="tip no-print">
      In the print window, choose “Save as PDF” as the printer. Paper size and margins are already
      set.
    </p>
    <IssuedSheet :code="String(route.params.code)" printable @open="cert = $event" />
  </main>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import IssuedSheet from '../components/certificates/IssuedSheet.vue';
import { awardName } from '../lib/certificate.js';

const route = useRoute();
const cert = ref(null);

// Browsers name the PDF after the page.
function print() {
  const title = document.title;
  document.title = `${cert.value.name} - ${awardName(cert.value)} - ${cert.value.event_name}`;
  window.addEventListener('afterprint', () => (document.title = title), { once: true });
  window.print();
}
</script>

<style scoped>
.wrap {
  max-width: 1240px;
  margin: 0 auto;
  padding: 18px 24px 80px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 16px;
}
h1 {
  margin: 0;
  font-size: clamp(34px, 4.4vw, 48px);
  font-weight: 750;
  letter-spacing: -0.04em;
  line-height: 0.95;
}
.sub,
.tip {
  margin: 0;
  color: var(--ink-2);
  font-size: 15px;
}
.sub {
  margin-top: 10px;
}
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.go,
.ghost {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 18px;
  border-radius: 99px;
  font: inherit;
  font-size: 15px;
  font-weight: 650;
  text-decoration: none;
  cursor: pointer;
}
.go {
  border: 0;
  background: var(--mari);
  color: var(--on-mari);
}
.ghost {
  border: 1.5px solid var(--line-strong);
  color: var(--ink);
}
@media (max-width: 560px) {
  .wrap {
    padding: 14px 16px 90px;
  }
}
</style>
