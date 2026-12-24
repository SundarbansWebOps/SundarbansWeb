// The parts every certificate layout shares: fitted text, the citation, the QR and the labels.
import { computed, onMounted, ref } from 'vue';
import { encode } from 'uqr';
import { CERTIFICATE_COMMUNITIES } from './communities.js';
import { PLACEMENTS, awardTitle, verifyUrl } from '../../lib/certificate.js';
import { fitLines, wrapRuns } from '../../lib/certificate-text.js';

// Two mirrored waves on rings that grow by a fixed ratio, so the weave opens out evenly from
// the seal. The same for every winner, so drawn once.
export const ENGRAVING = Array.from({ length: 74 }, (_, i) => {
  const base = 30 * 1.055 ** (i >> 1);
  const phase = i % 2 ? Math.PI : 0;
  const points = Array.from({ length: 361 }, (_, k) => {
    const t = (k / 180) * Math.PI;
    const r = base * (1 + 0.03 * Math.sin(20 * t + phase));
    return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
  });
  return `M ${points.join(' L ')} Z`;
});

/** `layout()` gives the text boxes in mm: { heading, name, citation }. */
export function useCertificate(props, layout) {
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
    fitted(winner.value ? title.value : 'Certificate of Participation', layout().heading)
  );
  const name = computed(() => fitted(props.recipient, layout().name));

  // "Open Mic Night, with team X, held by the … on …."
  const occasion = computed(() => [
    { text: `${props.event},`, weight: 700 },
    ...(props.team
      ? [
          { text: 'with team', weight: 450 },
          { text: `${props.team},`, weight: 700 },
        ]
      : []),
    {
      text: `held by the ${community.value.label} of Sundarbans House on ${props.date}.`,
      weight: 450,
    },
  ]);
  const wrapped = (runs) => (void fontReady.value, wrapRuns(runs, layout().citation, measure));
  const citation = computed(() =>
    wrapped(
      winner.value
        ? [
            { text: props.placement === 'custom' ? 'for earning' : 'for winning', weight: 450 },
            { text: title.value, weight: 700 },
            { text: 'in', weight: 450 },
            ...occasion.value,
          ]
        : [{ text: 'for taking part in', weight: 450 }, ...occasion.value]
    )
  );
  // For a layout that prints the award on its own line first.
  const formal = computed(() => wrapped([{ text: 'in', weight: 450 }, ...occasion.value]));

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

  return { community, winner, rank, title, legend, heading, name, citation, formal, qr, label };
}
