import achievement from './art/achievement.svg?raw';
import culturalDancer from './art/cultural-dancer.svg?raw';
import esportsPlayer from './art/esports-player.svg?raw';
import technicalStudent from './art/technical-student.svg?raw';
import culturalEmblem from './art/cultural/6-music.svg?raw';
import esportsEmblem from './art/esports/6-trophy.svg?raw';
import technicalEmblem from './art/technical/6-gears.svg?raw';
import tigerMark from './art/tiger-mark.svg?raw';
import { CIRCUIT, LACING, PIXELS } from './texture.js';

// One entry per community: everything that differs between their certificates.
// `ink` is the community's colour and `award` colours the Winner; both are
// fixed print tokens. `ground` is what the pale panel tint is mixed on: cool inks turn grey on the
// cream paper, so they use white. `emblem` marks a custom award on the
// Winner's pillar. `figure` is the drawing on the Participation panel, between two strips of `border`.
// Drawings are single-colour: the sheet inks them.

// Reads a traced drawing down to its paths, so the sheet can colour it and it stays vector.
const drawing = (svg) => ({
  viewBox: svg.match(/viewBox="([^"]+)"/)[1],
  transform: svg.match(/<g transform="([^"]+)"/)[1],
  d: [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]).join(' '),
});

export const TIGER = drawing(tigerMark);
// "Certificate of Achievement" in blackletter, as outlines: the site loads no blackletter typeface.
export const ACHIEVEMENT = drawing(achievement);

export const CERTIFICATE_COMMUNITIES = {
  cultural: {
    label: 'Cultural Community',
    ink: 'var(--poster-cultural)',
    award: 'var(--poster-games)',
    ground: 'var(--c-paper)',
    emblem: drawing(culturalEmblem),
    figure: drawing(culturalDancer),
    border: LACING,
  },
  technical: {
    label: 'Technical Community',
    ink: 'var(--poster-tech)',
    award: 'var(--poster-tech)',
    ground: 'white',
    emblem: drawing(technicalEmblem),
    figure: drawing(technicalStudent),
    border: CIRCUIT,
  },
  esports: {
    label: 'E-Sports Community',
    ink: 'var(--poster-talks)',
    award: 'color-mix(in srgb, var(--poster-talks) 93%, blue)',
    ground: 'white',
    emblem: drawing(esportsEmblem),
    figure: drawing(esportsPlayer),
    border: PIXELS,
  },
};
