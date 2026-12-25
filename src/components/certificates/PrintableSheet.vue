<!--
  A certificate on a page of its own: printing the page prints only the sheet, edge to edge on A4.
  The page marks its other content `no-print`.
-->
<template>
  <CertificateSheet class="cert" />
</template>

<script setup>
import { onBeforeUnmount, onMounted } from 'vue';
import CertificateSheet from './CertificateSheet.vue';

// Printing hides the site around the sheet, but only while this page is open.
onMounted(() => document.documentElement.classList.add('cert-print'));
onBeforeUnmount(() => document.documentElement.classList.remove('cert-print'));
</script>

<style scoped>
.cert {
  box-shadow: var(--shadow);
}

@page certificate {
  size: A4 landscape;
  margin: 0;
}
@media print {
  .cert {
    page: certificate;
    width: 297mm;
    height: 209.9mm;
    box-shadow: none;
  }
  :global(html.cert-print main.wrap.wrap) {
    max-width: none;
    padding: 0;
    gap: 0;
  }
  :global(html.cert-print .no-print),
  :global(html.cert-print #app > :not(main)),
  :global(html.cert-print body::before),
  :global(html.cert-print body::after) {
    display: none;
  }
}
</style>
