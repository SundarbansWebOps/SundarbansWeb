import achievement from './art/achievement.svg?raw';
import participation from './art/participation.svg?raw';
import tigerMark from './art/tiger-mark.svg?raw';

// One entry per community: everything that differs between their certificates.
// `ink` is the community's colour and `award` its heading and solid areas; both are fixed print tokens.
// `emblems` are six drawings of what the community does, top to bottom, on the Participation strip;
// the sixth also marks a custom award on the Winner's pillar.
// Drawings are single-colour: the sheet inks them.

// Reads a traced drawing down to its paths, so the sheet can colour it and it stays vector.
const drawing = (svg) => ({
  viewBox: svg.match(/viewBox="([^"]+)"/)[1],
  transform: svg.match(/<g transform="([^"]+)"/)[1],
  d: [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]).join(' '),
});

export const TIGER = drawing(tigerMark);
// The two headings in one blackletter, as outlines: the site loads no blackletter typeface.
export const ACHIEVEMENT = drawing(achievement);
export const PARTICIPATION = drawing(participation);

const art = import.meta.glob('./art/*/*.svg', { query: '?raw', import: 'default', eager: true });
const emblems = (id) =>
  Object.keys(art)
    .filter((file) => file.startsWith(`./art/${id}/`))
    .sort()
    .map((file) => drawing(art[file]));

export const CERTIFICATE_COMMUNITIES = {
  cultural: {
    label: 'Cultural Community',
    ink: 'var(--poster-cultural)',
    award: 'var(--poster-games)',
    emblems: emblems('cultural'),
  },
  technical: {
    label: 'Technical Community',
    ink: 'var(--poster-tech)',
    award: 'var(--poster-tech)',
    emblems: emblems('technical'),
  },
  esports: {
    label: 'E-Sports Community',
    ink: 'var(--poster-talks)',
    award: 'color-mix(in srgb, var(--poster-talks) 93%, blue)',
    emblems: emblems('esports'),
  },
  girls: {
    label: 'Girls Community',
    ink: 'var(--poster-girls)',
    award: 'var(--poster-girls)',
    emblems: emblems('girls'),
  },
};
