import culturalDancer from './art/cultural-dancer.svg?raw';
import esportsPlayer from './art/esports-player.svg?raw';
import technicalStudent from './art/technical-student.svg?raw';
import tigerMark from './art/tiger-mark.svg?raw';
import { CIRCUIT, LACING, PIXELS, PIXEL_FRAME } from './texture.js';

// One entry per community: everything that differs between their certificates.
// `ink` is the community's colour and `award` colours the Winner's strip, medal and title; both are
// fixed print tokens. `ground` is what the pale panel tint is mixed on: cool inks turn grey on the
// cream paper, so they use white. `emblems` are six drawings of what the community does, top to
// bottom, on the Winner's strip. `figure` is the drawing on the Participation panel, between two strips of `border`.
// `frame` switches the Winner to the trophy layout, inside a woven border of that pattern.
// Drawings are single-colour: the sheet inks them.

// Reads a traced drawing down to its paths, so the sheet can colour it and it stays vector.
const drawing = (svg) => ({
  viewBox: svg.match(/viewBox="([^"]+)"/)[1],
  transform: svg.match(/<g transform="([^"]+)"/)[1],
  d: [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]).join(' '),
});

export const TIGER = drawing(tigerMark);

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
    ground: 'var(--c-paper)',
    emblems: emblems('cultural'),
    figure: drawing(culturalDancer),
    border: LACING,
  },
  technical: {
    label: 'Technical Community',
    ink: 'var(--poster-tech)',
    award: 'var(--poster-tech)',
    ground: 'white',
    emblems: emblems('technical'),
    figure: drawing(technicalStudent),
    border: CIRCUIT,
  },
  esports: {
    label: 'E-Sports Community',
    ink: 'var(--poster-talks)',
    award: 'var(--poster-talks)',
    ground: 'white',
    emblems: emblems('esports'),
    figure: drawing(esportsPlayer),
    border: PIXELS,
    frame: PIXEL_FRAME,
  },
};
