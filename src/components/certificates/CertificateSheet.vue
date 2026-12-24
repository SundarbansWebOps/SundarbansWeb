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
    <defs>
      <clipPath :id="`${uid}-field`">
        <rect :x="at.x - 9" y="12" :width="294 - at.x" height="186" />
      </clipPath>
    </defs>

    <rect class="paper" width="297" height="210" />
    <path class="fibres" :d="FIBRES" />
    <path class="currents" :d="CURRENTS" :clip-path="`url(#${uid}-field)`" />
    <rect class="frame" x="7" y="7" width="283" height="196" />
    <rect v-if="winner" class="frame-in" x="8.7" y="8.7" width="279.6" height="192.6" />

    <image :href="tiger" :x="at.tiger" y="20" width="104" height="168" />

    <!-- Winner: a slim strip of what the community does. -->
    <g v-if="winner">
      <rect class="strip-ground" x="12" y="12" width="36" height="186" />
      <path class="weave" :d="STRIP_WEAVE" transform="translate(12 12)" />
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
    <!-- Participation: one ink drawing between woven borders, like the ends of a sari. -->
    <g v-else>
      <rect class="wash" x="12" y="12" width="68" height="186" />
      <path class="weave" :d="PANEL_WEAVE" transform="translate(12 37)" />
      <svg x="14" y="55" width="64" height="100" :viewBox="community.figure.viewBox">
        <path class="figure" :d="community.figure.d" :transform="community.figure.transform" />
      </svg>
      <g v-for="t in ['translate(12 16)', 'translate(12 194) scale(1 -1)']" :key="t" :transform="t">
        <path class="lace" :d="LACE.lines" />
        <path class="lace-dot" :d="LACE.dots" />
        <path class="lace" d="M 0 -1 H 68 M 0 21 H 68" />
      </g>
    </g>

    <g class="masthead">
      <image :href="crest" :x="at.x" y="19" width="21" height="21" />
      <text class="house" :x="at.x + 25.5" y="27.2">Sundarbans House</text>
      <text class="degree" :x="at.x + 25.5" y="32.6">IIT Madras BS Degree</text>
      <text class="community" :x="at.x + 25.5" y="38">{{ community.label }}</text>
    </g>

    <g v-if="winner" transform="translate(251 49)">
      <CertificateSeal :legend="legend" :mark="rank.mark" :suffix="rank.suffix" :tone="placement" />
    </g>

    <text v-if="winner" class="kicker" :x="at.x" y="62">Certificate of Achievement</text>
    <text class="award" :x="at.x - 0.6" y="78" :font-size="heading.size">
      {{ heading.lines[0] }}
    </text>
    <text class="kicker" :x="at.x" y="92">{{ winner ? 'Awarded to' : 'Presented to' }}</text>

    <text
      v-for="(line, i) in name.lines"
      :key="i"
      class="name"
      :x="at.x - 1"
      :y="NAME_TOP + name.size * (0.74 + i * 0.98)"
      :font-size="name.size"
    >
      {{ line }}
    </text>
    <path class="name-rule" :d="`M ${at.x} ${ruleY} H 283`" />

    <text
      v-for="(line, i) in citation"
      :key="i"
      class="citation"
      :x="at.x"
      :y="ruleY + 10 + i * 7.4"
    >
      <tspan v-for="(run, j) in line" :key="j" :font-weight="run.weight">
        {{ (j ? '\u00a0' : '') + run.text }}
      </tspan>
    </text>

    <g v-for="(s, i) in signers" :key="i" :transform="`translate(${at.x + i * at.signer} 0)`">
      <image
        v-if="s.signature"
        :href="s.signature"
        y="158"
        width="50"
        height="19"
        preserveAspectRatio="xMinYMax meet"
      />
      <path class="sign-rule" :d="`M 0 178.5 H ${at.signer - 11}`" />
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
import { computed, useId } from 'vue';
import crest from './art/crest.webp';
import tiger from './art/tiger-mark.svg';
import CertificateSeal from './CertificateSeal.vue';
import { CURRENTS, FIBRES, lacing, weave } from './texture.js';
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

const uid = useId();
const NAME_TOP = 95.5;
const STRIP_WEAVE = weave(36, 186);
const PANEL_WEAVE = weave(68, 136);
const LACE = lacing(68, 5);

// The strip is slimmer than the panel, so the text column starts and measures differently.
const LAYOUT = {
  winner: {
    x: 62,
    tiger: 128,
    signer: 66,
    text: {
      heading: { width: 150, max: 16, min: 0, weight: 700 },
      name: { width: 221, max: 20, min: 13, twoLineMax: 13, weight: 650 },
      citation: { width: 200, size: 5.6 },
    },
  },
  participation: {
    x: 94,
    tiger: 150,
    signer: 62,
    text: {
      heading: { width: 189, max: 13, min: 0, weight: 700 },
      name: { width: 189, max: 18.5, min: 12.5, twoLineMax: 13, weight: 650 },
      citation: { width: 180, size: 5.6 },
    },
  },
};
const at = computed(() => LAYOUT[props.kind]);
const { community, winner, rank, legend, heading, name, citation, qr, label } = useCertificate(
  props,
  () => at.value.text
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
.fibres,
.currents {
  fill: none;
  stroke-linecap: round;
}
.fibres {
  stroke: color-mix(in srgb, var(--c-comm) 24%, var(--c-paper));
  stroke-width: 0.11;
}
.currents {
  stroke: color-mix(in srgb, var(--mari) 26%, var(--c-paper));
  stroke-width: 0.13;
}
.strip-ground {
  fill: var(--c-deep);
}
.strip-rule {
  stroke: var(--mari);
  stroke-width: 0.5;
}
.emblem {
  fill: var(--c-paper);
}
.wash {
  fill: var(--c-wash);
}
.figure,
.lace-dot {
  fill: var(--c-comm);
}
.lace {
  fill: none;
  stroke: var(--c-comm);
  stroke-width: 0.35;
}
.weave {
  fill: color-mix(in srgb, var(--c-comm) 26%, var(--c-paper));
}
.winner .weave {
  fill: color-mix(in srgb, var(--c-deep) 86%, var(--mari));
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
