<!--
  Three Winner layouts for the team to choose between (feedback, 24 Dec 2026: less picture, more
  formal, show events rather than dance). The chosen one moves into CertificateSheet; then this
  folder goes.
-->
<template>
  <svg
    class="sheet"
    :class="`option-${design}`"
    viewBox="0 0 297 210"
    role="img"
    :aria-label="label"
    :style="{ '--c-comm': community.ink }"
  >
    <defs>
      <clipPath :id="`${uid}-field`">
        <rect
          :x="design === 'b' ? 52 : 12"
          :y="design === 'c' ? 70.4 : 12"
          width="273"
          height="186"
        />
      </clipPath>
      <clipPath :id="`${uid}-page`"><rect x="12" y="12" width="273" height="186" /></clipPath>
    </defs>
    <rect class="paper" width="297" height="210" />
    <rect class="frame" x="7" y="7" width="283" height="196" />
    <rect class="frame-in" x="8.7" y="8.7" width="279.6" height="192.6" />

    <!-- A. Formal: centred, no picture. -->
    <template v-if="design === 'a'">
      <image :href="tiger" x="98.5" y="36" width="100" height="122" />
      <image v-for="t in CORNERS" :key="t" :href="corner" width="58" height="58" :transform="t" />
      <g text-anchor="middle">
        <image :href="crest" x="137.5" y="15" width="22" height="22" />
        <text class="house" x="148.5" y="45.5">Sundarbans House</text>
        <text class="degree" x="148.5" y="51.2">
          IIT Madras BS Degree,
          <tspan class="community">{{ community.label }}</tspan>
        </text>
        <text class="formal-title" x="148.5" y="69">Certificate of Achievement</text>
        <text class="kicker" x="148.5" y="79.5">This is to certify that</text>
        <text
          v-for="(line, i) in name.lines"
          :key="i"
          class="name"
          x="148.5"
          :y="82 + name.size * (0.74 + i * 0.98)"
          :font-size="name.size"
        >
          {{ line }}
        </text>
        <path class="name-rule" :d="`M 78.5 ${rule} H 218.5`" />
        <text class="kicker" x="148.5" :y="rule + 8.5">has been awarded</text>
        <text class="award" x="148.5" :y="rule + 21" :font-size="heading.size">
          {{ heading.lines[0] }}
        </text>
        <text
          v-for="(line, i) in formal"
          :key="`c${i}`"
          class="citation"
          x="148.5"
          :y="rule + 30.5 + i * 6.8"
        >
          <tspan v-for="(run, j) in line" :key="j" :font-weight="run.weight">
            {{ (j ? '\u00a0' : '') + run.text }}
          </tspan>
        </text>
        <g v-for="(s, i) in signers" :key="`s${i}`" :transform="`translate(${i ? 212 : 85} 0)`">
          <image :href="s.signature" x="-25" y="160" width="50" height="17" />
          <path class="sign-rule" d="M -27 178.5 H 27" />
          <text class="signer" y="184.3">{{ s.name }}</text>
          <text class="role" y="189.2">{{ s.role }}</text>
        </g>
        <rect class="paper" x="133" y="158" width="31" height="31" />
        <path
          class="qr"
          :d="qr.path"
          :transform="`translate(136.5 161.5) scale(${24 / qr.size})`"
        />
        <text class="scan" x="148.5" y="190.2">
          <tspan class="cert-id">{{ id }}</tspan>
          · Issued {{ issued }}
        </text>
      </g>
    </template>

    <!-- B and C share the left-aligned text block and the seal. -->
    <template v-else>
      <image v-if="design === 'b'" :href="tiger" x="128" y="20" width="104" height="168" />
      <g v-else class="engraving" :clip-path="`url(#${uid}-page)`">
        <g :clip-path="`url(#${uid}-field)`">
          <path
            v-for="(d, i) in ENGRAVING"
            :key="i"
            :d="d"
            :transform="`translate(${at.seal.join(' ')})`"
          />
        </g>
      </g>

      <g v-if="design === 'b'">
        <rect class="ground" x="12" y="12" width="36" height="186" />
        <rect class="gold-rule" x="13.3" y="13.3" width="33.4" height="183.4" />
        <image
          v-for="(src, i) in EMBLEMS"
          :key="src"
          :href="src"
          x="16"
          :y="16.6 + i * 29.6"
          width="28"
          height="28"
        />
      </g>
      <g v-else>
        <rect class="ground" x="12" y="12" width="273" height="58.4" />
        <image
          :href="river"
          x="14"
          y="12.9"
          width="269"
          height="56.5"
          preserveAspectRatio="xMidYMax slice"
        />
        <rect class="gold-rule" x="13.3" y="13.3" width="270.4" height="55.8" />
      </g>

      <image :href="crest" :x="at.x" :y="at.crest" :width="at.crestSize" :height="at.crestSize" />
      <g :transform="`translate(${at.x + at.crestSize + 4.5} ${at.crest + at.crestSize / 2})`">
        <text class="house" y="-2">Sundarbans House</text>
        <text class="degree" y="3.6">IIT Madras BS Degree</text>
        <text class="degree community" y="8.8">{{ community.label }}</text>
      </g>
      <g :transform="`translate(${at.seal.join(' ')}) scale(${at.sealScale})`">
        <CertificateSeal
          :legend="legend"
          :mark="rank.mark"
          :suffix="rank.suffix"
          :tone="placement"
        />
      </g>

      <text v-if="design === 'b'" class="kicker" :x="at.x" y="62">Certificate of Achievement</text>
      <text class="award" :x="at.x - 0.6" :y="at.award" :font-size="heading.size">
        {{ heading.lines[0] }}
      </text>
      <text class="kicker" :x="at.x" :y="at.name - 3.5">
        {{ design === 'c' ? 'Certificate of Achievement, awarded to' : 'Awarded to' }}
      </text>
      <text
        v-for="(line, i) in name.lines"
        :key="i"
        class="name"
        :x="at.x - 1"
        :y="at.name + name.size * (0.74 + i * 0.98)"
        :font-size="name.size"
      >
        {{ line }}
      </text>
      <path class="name-rule" :d="`M ${at.x} ${rule} H 283`" />
      <text
        v-for="(line, i) in citation"
        :key="`c${i}`"
        class="citation"
        :x="at.x"
        :y="rule + at.gap + i * at.leading"
      >
        <tspan v-for="(run, j) in line" :key="j" :font-weight="run.weight">
          {{ (j ? '\u00a0' : '') + run.text }}
        </tspan>
      </text>

      <g v-for="(s, i) in signers" :key="`s${i}`" :transform="`translate(${at.x + i * 66} 0)`">
        <image
          :href="s.signature"
          y="162"
          width="48"
          height="16"
          preserveAspectRatio="xMinYMax meet"
        />
        <path class="sign-rule" d="M 0 179.5 H 54" />
        <text class="signer" y="185.2">{{ s.name }}</text>
        <text class="role" y="190.1">{{ s.role }}</text>
      </g>
      <rect class="paper" x="252" y="159" width="35" height="35" />
      <path class="qr" :d="qr.path" :transform="`translate(256 163.1) scale(${27 / qr.size})`" />
      <g text-anchor="end">
        <text class="scan" x="251" y="181.1">Scan to verify</text>
        <text class="scan cert-id" x="251" y="185.6">{{ id }}</text>
        <text class="scan" x="251" y="190.1">Issued {{ issued }}</text>
      </g>
    </template>
  </svg>
</template>

<script setup>
import { computed, useId } from 'vue';
import crest from '../art/crest.webp';
import CertificateSeal from '../CertificateSeal.vue';
import { ENGRAVING, useCertificate } from '../useCertificate.js';
import tiger from './tiger-mark.svg';
import corner from './corner.svg';
import river from './river.svg';
import mic from './emblem-1.svg';
import debate from './emblem-2.svg';
import writing from './emblem-3.svg';
import camera from './emblem-4.svg';
import masks from './emblem-5.svg';
import sitar from './emblem-6.svg';

const props = defineProps({
  design: { type: String, required: true },
  communityId: { type: String, required: true },
  kind: { type: String, default: 'winner' },
  placement: { type: String, default: 'first' },
  customTitle: { type: String, default: '' },
  recipient: { type: String, required: true },
  team: { type: String, default: '' },
  event: { type: String, required: true },
  date: { type: String, required: true },
  issued: { type: String, required: true },
  id: { type: String, required: true },
  signers: { type: Array, default: () => [] },
});

const uid = useId();
const EMBLEMS = [mic, debate, writing, camera, masks, sitar];
const CORNERS = [
  'translate(11 11)',
  'translate(286 11) scale(-1 1)',
  'translate(11 199) scale(0.76 -0.76)',
  'translate(286 199) scale(-0.76 -0.76)',
];

// Where each layout puts its parts, and the boxes its text must fit.
const LAYOUT = {
  a: {
    name: 82,
    text: {
      heading: { width: 170, max: 13, min: 0, weight: 700 },
      name: { width: 196, max: 17, min: 11, twoLineMax: 10, weight: 650 },
      citation: { width: 158, size: 5.2 },
    },
  },
  b: {
    x: 62,
    crest: 19,
    crestSize: 21,
    seal: [251, 49],
    sealScale: 1,
    award: 78,
    name: 95.5,
    gap: 10,
    leading: 7.4,
    text: {
      heading: { width: 150, max: 16, min: 0, weight: 700 },
      name: { width: 221, max: 20, min: 13, twoLineMax: 13, weight: 650 },
      citation: { width: 200, size: 5.6 },
    },
  },
  c: {
    x: 20,
    crest: 75,
    crestSize: 18,
    seal: [253, 92],
    sealScale: 0.9,
    award: 105.5,
    name: 118,
    gap: 9,
    leading: 6.8,
    text: {
      heading: { width: 190, max: 12.5, min: 0, weight: 700 },
      name: { width: 262, max: 18, min: 12, twoLineMax: 10, weight: 650 },
      citation: { width: 240, size: 5.2 },
    },
  },
};
const at = computed(() => LAYOUT[props.design] ?? LAYOUT.a);
const { community, rank, legend, heading, name, citation, formal, qr, label } = useCertificate(
  props,
  () => at.value.text
);
const rule = computed(
  () => at.value.name + name.value.size * (0.74 + (name.value.lines.length - 1) * 0.98) + 5.5
);
</script>

<style scoped>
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
.gold-rule,
.engraving path {
  fill: none;
}
.frame {
  stroke: var(--c-deep);
  stroke-width: 1.1;
}
.frame-in {
  stroke: var(--c-deep);
  stroke-width: 0.25;
}
.engraving path {
  stroke: color-mix(in srgb, var(--mari) 34%, var(--c-paper));
  stroke-width: 0.16;
}
.ground {
  fill: var(--c-deep);
}
.gold-rule {
  stroke: var(--mari);
  stroke-width: 0.5;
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
  font-weight: 700;
}
.formal-title {
  fill: var(--c-ink);
  font-size: 13px;
  font-weight: 600;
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
.option-a .citation,
.option-c .citation {
  font-size: 5.2px;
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
  font-weight: 700;
}
</style>
