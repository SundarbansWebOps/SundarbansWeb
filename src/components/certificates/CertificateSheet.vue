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
      <clipPath :id="`${uid}-field`"><rect x="86" y="12" width="199" height="186" /></clipPath>
      <!-- Dhol lacing: the community's border band. -->
      <pattern :id="`${uid}-lace`" width="4" height="4" patternUnits="userSpaceOnUse">
        <path class="lace" d="M 0 4 L 2 0 L 4 4" />
        <circle class="lace-dot" cx="2" cy="2.7" r="0.42" />
      </pattern>
    </defs>

    <rect class="paper" width="297" height="210" />
    <rect class="frame" x="7" y="7" width="283" height="196" />
    <rect v-if="winner" class="frame-in" x="8.7" y="8.7" width="279.6" height="192.6" />

    <!-- Fine engraved lines behind the seal, as on banknotes and share certificates. -->
    <g v-if="winner" class="engraving" :clip-path="`url(#${uid}-field)`">
      <path v-for="(d, i) in ENGRAVING" :key="i" :d="d" transform="translate(251 49)" />
    </g>

    <!-- The scroll: three painted registers for a winner, one ink drawing for a participant. -->
    <g v-if="winner" class="scroll">
      <rect class="scroll-ground" x="12" y="12" width="68" height="186" />
      <rect class="scroll-rule" x="13.4" y="13.4" width="65.2" height="183.2" />
      <template v-for="(src, i) in community.scenes" :key="src">
        <image
          :href="src"
          x="18"
          :y="18 + i * 59"
          width="56"
          height="56"
          preserveAspectRatio="xMidYMid slice"
        />
        <rect class="register" x="18" :y="18 + i * 59" width="56" height="56" />
      </template>
    </g>
    <g v-else class="scroll">
      <rect class="wash" x="12" y="12" width="68" height="186" />
      <image :href="community.line" x="14" y="55" width="64" height="100" />
      <!-- Woven like the end borders of a sari, facing inwards. -->
      <g transform="translate(12 16)">
        <rect :fill="`url(#${uid}-lace)`" width="68" height="20" />
        <path class="lace" d="M 0 -1 H 68 M 0 21 H 68" />
      </g>
      <g transform="translate(12 194) scale(1 -1)">
        <rect :fill="`url(#${uid}-lace)`" width="68" height="20" />
        <path class="lace" d="M 0 -1 H 68 M 0 21 H 68" />
      </g>
    </g>

    <g class="masthead">
      <image :href="crest" x="94" y="19" width="21" height="21" />
      <text class="house" x="120" y="27.2">Sundarbans House</text>
      <text class="degree" x="120" y="32.6">IIT Madras BS Degree</text>
      <text class="community" x="120" y="38">{{ community.label }}</text>
    </g>

    <g v-if="winner" transform="translate(251 49)">
      <CertificateSeal :legend="legend" :mark="rank.mark" :suffix="rank.suffix" :tone="placement" />
    </g>

    <text v-if="winner" class="kicker" x="94" y="62">Certificate of Achievement</text>
    <text class="award" x="93.4" y="78" :font-size="heading.size">{{ heading.lines[0] }}</text>
    <text class="kicker" x="94" y="92">{{ winner ? 'Awarded to' : 'Presented to' }}</text>

    <text
      v-for="(line, i) in name.lines"
      :key="i"
      class="name"
      x="93"
      :y="NAME_TOP + name.size * (0.74 + i * 0.98)"
      :font-size="name.size"
    >
      {{ line }}
    </text>
    <path class="name-rule" :d="`M 94 ${ruleY} H 283`" />

    <text v-for="(line, i) in citation" :key="i" class="citation" x="94" :y="ruleY + 10 + i * 7.4">
      <tspan v-for="(run, j) in line" :key="j" :font-weight="run.weight">
        {{ (j ? '\u00a0' : '') + run.text }}
      </tspan>
    </text>

    <g v-for="(s, i) in signers" :key="i" :transform="`translate(${94 + i * 62} 0)`">
      <image
        v-if="s.signature"
        :href="s.signature"
        y="158"
        width="50"
        height="19"
        preserveAspectRatio="xMinYMax meet"
      />
      <path class="sign-rule" d="M 0 178.5 H 52" />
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
import { computed, onMounted, ref, useId } from 'vue';
import { encode } from 'uqr';
import crest from './art/crest.webp';
import CertificateSeal from './CertificateSeal.vue';
import { CERTIFICATE_COMMUNITIES } from './communities.js';
import { PLACEMENTS, awardTitle, verifyUrl } from '../../lib/certificate.js';
import { fitLines, wrapRuns } from '../../lib/certificate-text.js';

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
const community = computed(() => CERTIFICATE_COMMUNITIES[props.communityId]);
const winner = computed(() => props.kind === 'winner');
const rank = computed(() => PLACEMENTS[props.placement]);
const title = computed(() => awardTitle(props));
const legend = computed(() => `${community.value.label} · Sundarbans House ·`.toUpperCase());

// Widths come from the real typeface, so measure again once it has loaded.
const fontReady = ref(0);
const pen = document.createElement('canvas').getContext('2d');
const family = getComputedStyle(document.documentElement).getPropertyValue('--font');
const measure = (text, weight) => {
  pen.font = `${weight} 100px ${family}`;
  return pen.measureText(text).width / 100;
};
onMounted(async () => {
  await Promise.all([450, 650, 700].map((w) => document.fonts.load(`${w} 40px "Anek Latin"`)));
  fontReady.value++;
});
const fitted = (text, box) => (void fontReady.value, fitLines(text, box, measure));

const heading = computed(() =>
  winner.value
    ? fitted(title.value, { width: 118, max: 15, min: 0, weight: 700 })
    : fitted('Certificate of Participation', { width: 189, max: 13, min: 0, weight: 700 })
);
const name = computed(() =>
  fitted(props.recipient, { width: 189, max: 18.5, min: 12.5, twoLineMax: 13, weight: 650 })
);
const NAME_TOP = 95.5;
const ruleY = computed(
  () => NAME_TOP + name.value.size * (0.74 + (name.value.lines.length - 1) * 0.98) + 6.5
);

const citation = computed(() => {
  void fontReady.value;
  const by = `held by the ${community.value.label} of Sundarbans House on`;
  const opening = winner.value
    ? props.placement === 'custom'
      ? [{ text: 'for earning', weight: 450 }]
      : [{ text: 'for winning', weight: 450 }]
    : [{ text: 'for taking part in', weight: 450 }];
  const placed = winner.value
    ? [
        { text: title.value, weight: 700 },
        { text: 'in', weight: 450 },
      ]
    : [];
  const team = props.team
    ? [
        { text: 'with team', weight: 450 },
        { text: `${props.team},`, weight: 700 },
      ]
    : [];
  return wrapRuns(
    [
      ...opening,
      ...placed,
      { text: `${props.event},`, weight: 700 },
      ...team,
      { text: `${by} ${props.date}.`, weight: 450 },
    ],
    { width: 180, size: 5.6 },
    measure
  );
});

const qr = computed(() => {
  const { data, size } = encode(verifyUrl(props.id), { ecc: 'M', border: 0 });
  // One subpath per horizontal run: no hairline gaps between neighbouring modules in a PDF.
  let path = '';
  data.forEach((row, y) => {
    for (let x = 0; x < size; x++) {
      if (!row[x]) continue;
      const from = x;
      while (x + 1 < size && row[x + 1]) x++;
      path += `M${from} ${y}h${x - from + 1}v1H${from}z`;
    }
  });
  return { path, size };
});

const label = computed(() =>
  winner.value
    ? `${title.value}, ${props.event}: awarded to ${props.recipient}`
    : `Certificate of participation, ${props.event}: ${props.recipient}`
);

// Two mirrored waves on rings that grow by a fixed ratio, so the weave opens out evenly from
// the seal. The same for every winner, so drawn once.
const ENGRAVING = Array.from({ length: 74 }, (_, i) => {
  const base = 30 * 1.055 ** (i >> 1);
  const phase = i % 2 ? Math.PI : 0;
  const points = Array.from({ length: 361 }, (_, k) => {
    const t = (k / 180) * Math.PI;
    const r = base * (1 + 0.03 * Math.sin(20 * t + phase));
    return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
  });
  return `M ${points.join(' L ')} Z`;
});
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
.scroll-rule,
.register,
.engraving path {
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
.engraving path {
  stroke: color-mix(in srgb, var(--mari) 34%, var(--c-paper));
  stroke-width: 0.16;
}
.scroll-ground {
  fill: var(--c-deep);
}
.scroll-rule {
  stroke: var(--mari);
  stroke-width: 0.5;
}
.register {
  stroke: var(--c-paper);
  stroke-width: 0.6;
}
.wash {
  fill: var(--c-wash);
}
.lace {
  fill: none;
  stroke: var(--c-comm);
  stroke-width: 0.35;
}
.lace-dot {
  fill: var(--c-comm);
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
