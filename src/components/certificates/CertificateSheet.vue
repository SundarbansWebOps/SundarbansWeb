<!--
  One certificate, A4 landscape, drawn in millimetres. The community entry picks the art and ink,
  `kind` picks the Winner or Participation composition, and everything else is event data.
  Type, rules, art and QR stay vector, so printing to PDF keeps them sharp at any size.
-->
<template>
  <svg
    class="sheet"
    :class="kind"
    viewBox="0 0 297 210"
    role="img"
    :aria-label="label"
    :style="{
      '--c-comm': community.ink,
      '--c-award': community.award,
    }"
  >
    <rect class="paper" width="297" height="210" />
    <!-- Winner: an engine-turned frame and the podium panel. -->
    <g v-if="winner">
      <TrophyPanel
        transform="translate(202 13.4)"
        :community="community"
        :mark="rank.mark"
        :suffix="rank.suffix"
        :title="plaque"
        :event="spine"
        :tone="placement"
      />
      <svg
        v-for="y in [7.4, 196.6]"
        :key="y"
        x="13.4"
        :y="y"
        :width="FRAME.across.length"
        height="6"
      >
        <path class="weave gold" :d="FRAME.across.gold" />
        <path class="weave" :d="FRAME.across.ink" />
      </svg>
      <g v-for="x in [13.4, 289.6]" :key="x" :transform="`translate(${x} 13.4) rotate(90)`">
        <svg :width="FRAME.down.length" height="6">
          <path class="weave gold" :d="FRAME.down.gold" />
          <path class="weave" :d="FRAME.down.ink" />
        </svg>
      </g>
      <rect class="frame-in" x="13.4" y="13.4" width="270.2" height="183.2" />
      <rect class="frame" x="7" y="7" width="283" height="196" />
      <g
        v-for="t in ['6.6 6.6', '283.6 6.6', '6.6 196.6', '283.6 196.6']"
        :key="t"
        :transform="`translate(${t})`"
      >
        <rect class="corner" width="6.8" height="6.8" />
        <svg x="1.9" y="0.95" width="3" height="4.9" :viewBox="TIGER.viewBox">
          <path class="corner-mark" :d="TIGER.d" :transform="TIGER.transform" />
        </svg>
      </g>
    </g>
    <!-- Participation: river lines and a slim strip of what the community does. -->
    <g v-else>
      <svg x="53" y="12" width="232" height="186" viewBox="53 12 232 186">
        <path class="currents" :d="CURRENTS" />
      </svg>
      <rect class="frame" x="7" y="7" width="283" height="196" />
      <rect class="frame-in" x="8.7" y="8.7" width="279.6" height="192.6" />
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

    <g class="masthead" :transform="`translate(${at.x} ${at.masthead}) scale(${at.scale})`">
      <image :href="crest" width="21" height="21" />
      <text class="house" x="25.5" y="8.2">Sundarbans House</text>
      <text class="degree" x="25.5" y="13.6">IIT Madras BS Degree</text>
      <text class="community" x="25.5" y="19">{{ community.label }}</text>
    </g>

    <g v-if="winner">
      <svg :x="at.x - 0.4" y="55.7" width="168.6" height="15.6" :viewBox="ACHIEVEMENT.viewBox">
        <path class="blackletter" :d="ACHIEVEMENT.d" :transform="ACHIEVEMENT.transform" />
      </svg>
      <path class="rule-thick" :d="`M ${at.x} 79.6 H ${at.right}`" />
      <path class="rule-thin" :d="`M ${at.x} 80.9 H ${at.right}`" />
    </g>
    <text v-else class="award" :x="at.x - 0.6" y="78" :font-size="heading.size">
      {{ heading.lines[0] }}
    </text>
    <text class="kicker" :x="at.x" :y="at.kicker" :font-size="at.small">
      {{ winner ? 'Awarded to' : 'Presented to' }}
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
    <path v-if="!winner" class="name-rule" :d="`M ${at.x} ${nameEnd + 6.5} H ${at.right}`" />

    <text
      v-for="(line, i) in citation"
      :key="i"
      class="citation"
      :x="at.x"
      :y="nameEnd + at.lead + i * at.leading"
      :font-size="at.text.citation.size"
    >
      <tspan v-for="(run, j) in line" :key="j" :font-weight="run.weight">
        {{ (j ? '\u00a0' : '') + run.text }}
      </tspan>
    </text>

    <!-- Only the house Secretaries' signatures are official, and only a Winner carries them. -->
    <g
      v-for="(s, i) in winner ? signers : []"
      :key="i"
      :transform="`translate(${at.x + i * 52} 0)`"
    >
      <image
        v-if="s.signature"
        :href="s.signature"
        y="158.4"
        width="46"
        height="13.6"
        preserveAspectRatio="xMinYMax meet"
      />
      <path class="sign-rule" d="M 0 173.9 H 46" />
      <text class="signer" y="179.9">{{ s.name }}</text>
      <text class="role" y="184.6">{{ s.role }}</text>
    </g>

    <g :transform="`translate(${at.right} ${at.verify}) scale(${at.verifyScale})`">
      <path class="qr" :d="qr.path" :transform="`translate(-28 0) scale(${28 / qr.size})`" />
      <text class="scan" x="-33" y="19" text-anchor="end">Scan to verify</text>
      <text class="cert-id" x="-33" y="23.5" text-anchor="end">{{ id }}</text>
      <text class="scan" x="-33" y="28" text-anchor="end">Issued {{ issued }}</text>
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue';
import crest from './art/crest.webp';
import TrophyPanel from './TrophyPanel.vue';
import { ACHIEVEMENT, TIGER } from './communities.js';
import { CURRENTS, FRAME } from './texture.js';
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
  signers: { type: Array, default: () => [] }, // { name, role, signature: image URL }: Deputy Secretary, Secretary
});

// Where each composition puts its text, in mm. `name` is the top of the recipient's name, `lead` the
// drop from there to the citation, and `scale` and
// `verifyScale` size the masthead and the QR block.
const LAYOUT = {
  winner: {
    x: 24,
    right: 191.6,
    masthead: 24.8,
    scale: 0.957,
    verifyScale: 0.896,
    kicker: 90,
    small: 3.7,
    name: 94.2,
    lead: 13.4,
    leading: 6.7,
    verify: 160,
    text: {
      name: { width: 168, max: 18.7, min: 12.6, twoLineMax: 11.6, weight: 700 },
      citation: { width: 160, size: 4.9 },
    },
  },
  participation: {
    x: 62,
    right: 283,
    masthead: 19,
    scale: 1,
    verifyScale: 1,
    kicker: 92,
    small: 5,
    name: 95.5,
    lead: 16.5,
    leading: 7.4,
    verify: 161.2,
    text: {
      heading: { width: 221, max: 16, min: 0, weight: 700 },
      name: { width: 221, max: 20, min: 13, twoLineMax: 13, weight: 650 },
      citation: { width: 200, size: 5.6 },
    },
  },
};
const at = computed(() => LAYOUT[props.kind]);
const { community, winner, rank, heading, plaque, spine, name, citation, qr, label } =
  useCertificate(props, () => at.value.text);
// The baseline of the name's last line.
const nameEnd = computed(
  () => at.value.name + name.value.size * (0.74 + (name.value.lines.length - 1) * 0.98)
);
</script>

<style scoped>
/* Print inks: fixed in both site themes, mixed from the tokens that never switch. */
.sheet {
  --c-ink: var(--on-mari);
  --c-soft: color-mix(in srgb, var(--on-mari) 74%, white);
  --c-deep: color-mix(in srgb, var(--c-award) 77%, black);
  --c-paper: color-mix(in srgb, var(--mari) 7%, white);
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
.weave {
  fill: none;
}
.frame {
  stroke: var(--c-deep);
  stroke-width: 0.9;
}
.frame-in {
  stroke: var(--c-deep);
  stroke-width: 0.35;
}
.weave {
  stroke: var(--c-deep);
  stroke-width: 0.14;
}
.gold {
  stroke: var(--mari);
}
.corner,
.blackletter {
  fill: var(--c-deep);
}
.corner-mark {
  fill: var(--mari);
}
.rule-thick {
  stroke: var(--c-ink);
  stroke-width: 0.75;
}
.rule-thin {
  stroke: var(--c-ink);
  stroke-width: 0.2;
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
  fill: none;
  stroke: var(--mari);
  stroke-width: 0.5;
}
.emblem {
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
.winner .house {
  font-size: 5.8px;
}
.winner .degree,
.winner .community {
  font-size: 3.8px;
}
.kicker {
  fill: var(--c-soft);
  font-weight: 500;
}
.award {
  fill: var(--c-award);
  font-weight: 700;
  letter-spacing: -0.02em;
}
.name {
  fill: var(--c-ink);
  font-weight: 650;
  letter-spacing: -0.015em;
}
.winner .name {
  font-weight: 700;
}
.name-rule {
  stroke: var(--c-comm);
  stroke-width: 0.35;
}
.citation {
  fill: var(--c-ink);
}
.sign-rule {
  stroke: var(--c-ink);
  stroke-width: 0.25;
}
.signer {
  fill: var(--c-ink);
  font-size: 3.6px;
  font-weight: 700;
}
.role {
  fill: var(--c-soft);
  font-size: 2.85px;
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
