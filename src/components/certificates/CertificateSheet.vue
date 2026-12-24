<!--
  One certificate, A4 landscape, drawn in millimetres. The community entry picks the art and ink,
  `kind` picks the Winner or Participation composition, and everything else is event data.
  Type, rules, seal and QR stay vector, so printing to PDF keeps them sharp at any size.
-->
<template>
  <svg
    class="sheet"
    :class="[kind, { trophy }]"
    viewBox="0 0 297 210"
    role="img"
    :aria-label="label"
    :style="{
      '--c-comm': community.ink,
      '--c-award': community.award,
      '--c-ground': community.ground,
    }"
  >
    <defs>
      <clipPath :id="`${uid}-field`">
        <rect :x="at.field[0]" y="12" :width="at.field[1]" height="186" />
      </clipPath>
    </defs>

    <rect class="paper" width="297" height="210" />
    <path class="currents" :d="CURRENTS" :clip-path="`url(#${uid}-field)`" />
    <g v-if="trophy">
      <TrophyPanel
        transform="translate(216.5 12.25)"
        :community="community"
        :mark="rank.mark"
        :suffix="rank.suffix"
        :title="plaque"
        :tone="placement"
      />
      <g v-for="t in ['translate(12.5 7)', 'translate(12.5 197.5)']" :key="t" :transform="t">
        <path class="braid" :d="community.frame.across.lines" />
        <path class="braid-dot" :d="community.frame.across.dots" />
      </g>
      <g
        v-for="t in ['translate(12.5 12.5) rotate(90)', 'translate(290 12.5) rotate(90)']"
        :key="t"
        :transform="t"
      >
        <path class="braid" :d="community.frame.down.lines" />
        <path class="braid-dot" :d="community.frame.down.dots" />
      </g>
      <rect class="frame-in" x="12.5" y="12.5" width="272" height="185" />
      <g
        v-for="t in ['7 7', '284.5 7', '7 197.5', '284.5 197.5']"
        :key="t"
        :transform="`translate(${t})`"
      >
        <rect class="corner" width="5.5" height="5.5" />
        <path class="corner-mark" :d="community.frame.corner" />
      </g>
    </g>
    <rect class="frame" x="7" y="7" width="283" height="196" />
    <rect v-if="medal" class="frame-in" x="8.7" y="8.7" width="279.6" height="192.6" />

    <!-- The house tiger is the Winner's alone; Participation has its drawing. -->
    <image v-if="medal" :href="tiger" x="128" y="20" width="104" height="168" />

    <!-- Winner: a slim strip of what the community does. -->
    <g v-if="medal">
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
    <!-- Participation: one ink drawing between two borders, like the ends of a sari. -->
    <g v-else-if="!winner">
      <rect class="wash" x="12" y="12" width="68" height="186" />
      <svg x="14" y="55" width="64" height="100" :viewBox="community.figure.viewBox">
        <path class="figure" :d="community.figure.d" :transform="community.figure.transform" />
      </svg>
      <g v-for="t in ['translate(12 16)', 'translate(12 194) scale(1 -1)']" :key="t" :transform="t">
        <path class="lace" :d="community.border.lines" />
        <path class="lace-dot" :d="community.border.dots" />
        <path class="lace" d="M 0 -1 H 68 M 0 21 H 68" />
      </g>
    </g>

    <g class="masthead" :transform="`translate(0 ${at.drop})`">
      <image :href="crest" :x="at.x" y="19" width="21" height="21" />
      <text class="house" :x="at.x + 25.5" y="27.2">Sundarbans House</text>
      <text class="degree" :x="at.x + 25.5" y="32.6">IIT Madras BS Degree</text>
      <text class="community" :x="at.x + 25.5" y="38">{{ community.label }}</text>
    </g>

    <g v-if="medal" transform="translate(251 49)">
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
    <path class="name-rule" :d="`M ${at.x} ${ruleY} H ${at.right}`" />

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

    <g class="verify" :transform="`translate(${at.right - 283} 0)`">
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
import TrophyPanel from './TrophyPanel.vue';
import { CURRENTS } from './texture.js';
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

// Each composition leaves the text column a different width. `drop` lowers the masthead.
const LAYOUT = {
  winner: {
    x: 62,
    field: [53, 232],
    right: 283,
    drop: 0,
    signer: 66,
    text: {
      heading: { width: 150, max: 16, min: 0, weight: 700 },
      name: { width: 221, max: 20, min: 13, twoLineMax: 13, weight: 650 },
      citation: { width: 200, size: 5.6 },
    },
  },
  trophy: {
    x: 25,
    field: [12.5, 204],
    right: 204,
    drop: 3.5,
    signer: 57,
    text: {
      heading: { width: 179, max: 19, min: 0, weight: 700 },
      name: { width: 179, max: 20, min: 13, twoLineMax: 13, weight: 650 },
      citation: { width: 179, size: 5.6 },
    },
  },
  participation: {
    x: 94,
    field: [85, 200],
    right: 283,
    drop: 0,
    signer: 62,
    text: {
      heading: { width: 189, max: 13, min: 0, weight: 700 },
      name: { width: 189, max: 18.5, min: 12.5, twoLineMax: 13, weight: 650 },
      citation: { width: 180, size: 5.6 },
    },
  },
};
const at = computed(() => LAYOUT[trophy.value ? 'trophy' : props.kind]);
const { community, winner, rank, legend, heading, plaque, name, citation, qr, label } =
  useCertificate(props, () => at.value.text);
// Winners are either the trophy layout or, until their community has a `frame`, strip and medal.
const trophy = computed(() => winner.value && !!community.value.frame);
const medal = computed(() => winner.value && !trophy.value);
const ruleY = computed(
  () => NAME_TOP + name.value.size * (0.74 + (name.value.lines.length - 1) * 0.98) + 6.5
);
</script>

<style scoped>
/* Print inks: fixed in both site themes, mixed from the tokens that never switch. */
.sheet {
  --c-ink: var(--on-mari);
  --c-soft: color-mix(in srgb, var(--on-mari) 74%, white);
  --c-deep: color-mix(in srgb, var(--c-award) 77%, black);
  --c-paper: color-mix(in srgb, var(--mari) 7%, white);
  --c-wash: color-mix(in srgb, var(--c-comm) 13%, var(--c-ground));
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
.braid {
  fill: none;
  stroke: var(--c-comm);
  stroke-width: 0.4;
}
.braid-dot,
.corner {
  fill: var(--c-deep);
}
.corner-mark {
  fill: var(--mari);
}
.trophy .frame-in {
  stroke-width: 0.5;
}
.currents {
  fill: none;
  stroke: color-mix(in srgb, var(--mari) 21%, var(--c-paper));
  stroke-width: 0.18;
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
  fill: var(--c-award);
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
