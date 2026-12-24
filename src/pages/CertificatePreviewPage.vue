<!-- Dev only: fill the certificate templates with sample data and save them as a PDF. -->
<template>
  <main class="wrap">
    <header class="head rise" style="--i: 0">
      <h1>Certificate templates</h1>
      <p class="sub">Change any field and the certificate redraws. Signatures here are samples.</p>
    </header>

    <form class="fields" @submit.prevent="print">
      <label>
        <span>Community</span>
        <select v-model="form.communityId">
          <option v-for="(c, id) in CERTIFICATE_COMMUNITIES" :key="id" :value="id">
            {{ c.label }}
          </option>
        </select>
      </label>
      <label>
        <span>Certificate</span>
        <select v-model="form.kind">
          <option value="winner">Winner</option>
          <option value="participation">Participation</option>
        </select>
      </label>
      <label v-if="form.kind === 'winner'">
        <span>Winner design</span>
        <select v-model="design">
          <option value="a">A: Formal</option>
          <option value="b">B: Slim strip</option>
          <option value="c">C: Sundarbans band</option>
          <option value="first-try">First version</option>
        </select>
      </label>
      <label v-if="form.kind === 'winner'">
        <span>Award</span>
        <select v-model="form.placement">
          <option value="first">First Place</option>
          <option value="second">Second Place</option>
          <option value="third">Third Place</option>
          <option value="custom">Custom title</option>
        </select>
      </label>
      <label v-if="form.kind === 'winner' && form.placement === 'custom'">
        <span>Title</span>
        <input v-model="form.customTitle" type="text" maxlength="40" />
      </label>
      <label>
        <span>Name</span>
        <input v-model="form.recipient" type="text" maxlength="200" />
      </label>
      <label>
        <span>Team (optional)</span>
        <input v-model="form.team" type="text" maxlength="60" />
      </label>
      <label>
        <span>Event</span>
        <input v-model="form.event" type="text" maxlength="120" />
      </label>
      <label>
        <span>Event date</span>
        <input v-model="form.date" type="text" maxlength="60" />
      </label>
      <button type="submit" class="go">Save as PDF</button>
    </form>

    <WinnerOptions
      v-if="form.kind === 'winner' && design !== 'first-try'"
      class="cert"
      :design="design"
      v-bind="form"
      :signers="signers"
      issued="24 December 2026"
    />
    <CertificateSheet
      v-else
      class="cert"
      v-bind="form"
      :signers="signers"
      issued="24 December 2026"
    />
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import WinnerOptions from '../components/certificates/options/WinnerOptions.vue';
import CertificateSheet from '../components/certificates/CertificateSheet.vue';
import { CERTIFICATE_COMMUNITIES } from '../components/certificates/communities.js';

// The address can preset any field, e.g. ?kind=participation&recipient=Asha.
const { query } = useRoute();
const design = ref(typeof query.design === 'string' ? query.design : 'a');
const form = reactive({
  communityId: 'cultural',
  kind: 'winner',
  placement: 'first',
  customTitle: 'Best Performer',
  recipient: 'Riya Venkataraman',
  team: '',
  event: 'Open Mic Night',
  date: '12 December 2026',
  id: 'SH-SAMPLE',
});
for (const key of Object.keys(form)) if (typeof query[key] === 'string') form[key] = query[key];

// Scribbles, not anyone's signature.
const scribble = (d) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 57"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  )}`;
const HEAD =
  'M8 44C18 12 30 4 31 14S14 48 22 44 38 24 42 28 36 44 44 40 54 24 58 28 54 42 62 38 72 14 78 10 70 44 78 40 90 26 96 30 92 42 104 36 124 28 142 32';
const COHEAD =
  'M10 20C30 6 50 10 40 24S14 46 26 46 52 26 58 26 52 42 60 40 70 28 74 30 72 42 82 36 88 8 94 8 84 46 92 42 108 30 112 34 118 42 138 24M20 52C60 46 100 46 134 50';
const signers = computed(() => {
  const community = CERTIFICATE_COMMUNITIES[form.communityId].label;
  return [
    { name: 'Name of Head', role: `Head, ${community}`, signature: scribble(HEAD) },
    { name: 'Name of Co-Head', role: `Co-Head, ${community}`, signature: scribble(COHEAD) },
  ];
});

const print = () => window.print();

// Printing hides the site around the sheet, but only while this page is open.
onMounted(() => document.documentElement.classList.add('cert-print'));
onBeforeUnmount(() => document.documentElement.classList.remove('cert-print'));
</script>

<style scoped>
.wrap {
  max-width: 1240px;
  margin: 0 auto;
  padding: 18px 24px 80px;
  display: grid;
  gap: 22px;
}
h1 {
  margin: 0;
  font-size: clamp(34px, 4.4vw, 48px);
  font-weight: 750;
  letter-spacing: -0.04em;
  line-height: 0.95;
}
.sub {
  margin: 10px 0 0;
  color: var(--ink-2);
  font-size: 15px;
}
.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
  align-items: end;
}
label {
  display: grid;
  gap: 5px;
  color: var(--ink-2);
  font-size: 13px;
  font-weight: 600;
}
input,
select {
  width: 100%;
  min-height: 42px;
  padding: 8px 11px;
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  background: var(--card);
  color: var(--ink);
  font: inherit;
  font-size: 15px;
}
.go {
  min-height: 42px;
  padding: 8px 18px;
  border: 0;
  border-radius: 99px;
  background: var(--mari);
  color: var(--on-mari);
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}
.cert {
  box-shadow: var(--shadow);
}
@media (max-width: 560px) {
  .wrap {
    padding: 14px 16px 90px;
  }
}

@page certificate {
  size: A4 landscape;
  margin: 0;
}
@media print {
  .head,
  .fields {
    display: none;
  }
  .wrap {
    max-width: none;
    padding: 0;
    gap: 0;
  }
  .cert {
    page: certificate;
    width: 297mm;
    height: 209.9mm;
    box-shadow: none;
  }
  :global(html.cert-print #app > :not(main)),
  :global(html.cert-print body::before),
  :global(html.cert-print body::after) {
    display: none;
  }
}
</style>
