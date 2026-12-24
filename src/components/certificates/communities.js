// One entry per community: everything that differs between their certificates.
// `ink` is a fixed print token. `emblems` are six single-colour drawings of what the community
// does, top to bottom; the sheet inks them, so one set serves Winner and Participation.

// Reads a traced drawing down to its paths, so the sheet can colour it and it stays vector.
const emblem = (svg) => ({
  viewBox: svg.match(/viewBox="([^"]+)"/)[1],
  transform: svg.match(/<g transform="([^"]+)"/)[1],
  d: [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]).join(' '),
});

const cultural = import.meta.glob('./art/cultural/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const CERTIFICATE_COMMUNITIES = {
  cultural: {
    label: 'Cultural Community',
    ink: 'var(--poster-cultural)',
    emblems: Object.keys(cultural)
      .sort()
      .map((file) => emblem(cultural[file])),
  },
};
