<!--
  One certificate, A4 landscape, drawn in millimetres. The community entry picks the art and ink,
  `kind` picks the Winner or Participation composition, and everything else is event data.
  Type, rules, seal and QR stay vector, so printing to PDF keeps them sharp at any size.
-->
<template>
  <svg
    class="sheet"
    :class="kind"
    viewBox="0 0 297 210"
    role="img"
    :aria-label="label"
    :style="{ '--c-comm': community.ink }"
  >
    <rect class="paper" width="297" height="210" />
    <rect class="frame" x="7" y="7" width="283" height="196" />
    <rect v-if="winner" class="frame-in" x="8.7" y="8.7" width="279.6" height="192.6" />

    <image :href="tiger" x="128" y="20" width="104" height="168" />

    <!-- What the community does: deep red for a winner, a pale wash for a participant. -->
    <g class="strip">
      <rect class="strip-ground" x="12" y="12" width="36" height="186" />
      <rect class="strip-rule" x="13.3" y="13.3" width="33.4" height="183.4" />
      <svg
        v-for="(e, i) in community.emblems"
        :key="i"
        x="16"
        :y="16.6 + i * 29.6"
        width="28"
        height="28"
        :viewBox="e.viewBox"
      >
        <path class="emblem" :d="e.d" :transform="e.transform" />
      </svg>
    </g>

    <g class="masthead">
      <image :href="crest" x="62" y="19" width="21" height="21" />
      <text class="house" x="87.5" y="27.2">Sundarbans House</text>
      <text class="degree" x="87.5" y="32.6">IIT Madras BS Degree</text>
      <text class="community" x="87.5" y="38">{{ community.label }}</text>
    </g>

    <g v-if="winner" transform="translate(251 49)">
      <CertificateSeal :legend="legend" :mark="rank.mark" :suffix="rank.suffix" :tone="placement" />
    </g>

    <text v-if="winner" class="kicker" x="62" y="62">Certificate of Achievement</text>
    <text class="award" x="61.4" y="78" :font-size="heading.size">{{ heading.lines[0] }}</text>
    <text class="kicker" x="62" y="92">{{ winner ? 'Awarded to' : 'Presented to' }}</text>

    <text
      v-for="(line, i) in name.lines"
      :key="i"
      class="name"
      x="61"
      :y="NAME_TOP + name.size * (0.74 + i * 0.98)"
      :font-size="name.size"
    >
      {{ line }}
    </text>
    <path class="name-rule" :d="`M 62 ${ruleY} H 283`" />

    <text v-for="(line, i) in citation" :key="i" class="citation" x="62" :y="ruleY + 10 + i * 7.4">
      <tspan v-for="(run, j) in line" :key="j" :font-weight="run.weight">
        {{ (j ? '\u00a0' : '') + run.text }}
      </tspan>
    </text>

    <g v-for="(s, i) in signers" :key="i" :transform="`translate(${62 + i * 66} 0)`">
      <image
        v-if="s.signature"
        :href="s.signature"
        y="158"
        width="50"
        height="19"
        preserveAspectRatio="xMinYMax meet"
      />
      <path class="sign-rule" d="M 0 178.5 H 54" />
      <text class="signer" y="184.3">{{ s.name }}</text>
      <text class="role" y="189.2">{{ s.role }}</text>
    </g>

    <g class="verify">
      <rect class="paper" x="251" y="157.2" width="36" height="36" />
      <path class="qr" :d="qr.path" :transform="`translate(255 161.2) scale(${28 / qr.size})`" />
      <text class="scan" x="250" y="180.2" text-anchor="end">Scan to verify</text>
      <text class="cert-id" x="250" y="184.7" text-anchor="end">{{ id }}</text>
      <text class="scan" x="250" y="189.2" text-anchor="end">Issued {{ issued }}</text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue';
import crest from './art/crest.webp';
import tiger from './art/tiger-mark.svg';
import CertificateSeal from './CertificateSeal.vue';
import { useCertificate } from './useCertificate.js';

const props = defineProps({
  communityId: { type: String, required: true },
  kind: { type: String, required: true, validator: (k) => ['winner', 'participation'].includes(k) },
  placement: { type: String, default: 'first' },
  customTitle: { type: String, default: '' },
  recipient: { type: String, required: true },
  team: { type: String, default: '' },
  event: { type: String, required: true },
  date: { type: String, required: true },
  issued: { type: String, required: true },
  id: { type: String, required: true },
  signers: { type: Array, default: () => [] }, // { name, role, signature: image URL }
});

const NAME_TOP = 95.5;
const { community, winner, rank, legend, heading, name, citation, qr, label } = useCertificate(
  props,
  () => ({
    heading:
      props.kind === 'winner'
        ? { width: 150, max: 16, min: 0, weight: 700 }
        : { width: 221, max: 15, min: 0, weight: 700 },
    name: { width: 221, max: 20, min: 13, twoLineMax: 13, weight: 650 },
    citation: { width: 200, size: 5.6 },
  })
);
const ruleY = computed(
  () => NAME_TOP + name.value.size * (0.74 + (name.value.lines.length - 1) * 0.98) + 6.5
);
</script>

<style scoped>
/* Print inks: fixed in both site themes, mixed from the tokens that never switch. */
.sheet {
  --c-ink: var(--on-mari);
  --c-soft: color-mix(in srgb, var(--on-mari) 74%, white);
  --c-verm: var(--poster-games);
  --c-deep: color-mix(in srgb, var(--poster-games) 77%, black);
  --c-paper: color-mix(in srgb, var(--mari) 7%, white);
  --c-wash: color-mix(in srgb, var(--c-comm) 13%, var(--c-paper));
  display: block;
  width: 100%;
  height: auto;
  font-family: var(--font);
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.paper {
  fill: var(--c-paper);
}
.frame,
.frame-in,
.strip-rule {
  fill: none;
}
.frame {
  stroke: var(--c-comm);
  stroke-width: 0.35;
}
.winner .frame {
  stroke: var(--c-deep);
  stroke-width: 1.1;
}
.frame-in {
  stroke: var(--c-deep);
  stroke-width: 0.25;
}
.strip-ground {
  fill: var(--c-wash);
}
.strip-rule {
  stroke: var(--c-comm);
  stroke-width: 0.35;
}
.emblem {
  fill: var(--c-comm);
}
.winner .strip-ground {
  fill: var(--c-deep);
}
.winner .strip-rule {
  stroke: var(--mari);
  stroke-width: 0.5;
}
.winner .emblem {
  fill: var(--c-paper);
}
.house {
  fill: var(--c-ink);
  font-size: 7.4px;
  font-weight: 750;
  letter-spacing: -0.1px;
}
.degree {
  fill: var(--c-soft);
  font-size: 4.2px;
  font-weight: 500;
}
.community {
  fill: var(--c-comm);
  font-size: 4.2px;
  font-weight: 700;
}
.kicker {
  fill: var(--c-soft);
  font-size: 5px;
  font-weight: 500;
}
.award {
  fill: var(--c-verm);
  font-weight: 700;
  letter-spacing: -0.02em;
}
.participation .award {
  fill: var(--c-comm);
}
.name {
  fill: var(--c-ink);
  font-weight: 650;
  letter-spacing: -0.015em;
}
.name-rule {
  stroke: var(--c-comm);
  stroke-width: 0.35;
}
.citation {
  fill: var(--c-ink);
  font-size: 5.6px;
}
.sign-rule {
  stroke: var(--c-ink);
  stroke-width: 0.25;
}
.signer {
  fill: var(--c-ink);
  font-size: 4.4px;
  font-weight: 700;
}
.role {
  fill: var(--c-soft);
  font-size: 3.7px;
  font-weight: 500;
}
.qr {
  fill: var(--c-ink);
}
.scan {
  fill: var(--c-soft);
  font-size: 3.2px;
  font-weight: 500;
}
.cert-id {
  fill: var(--c-ink);
  font-size: 3.6px;
  font-weight: 700;
}
</style>
