// One entry per community: everything that differs between their certificates.
// `scenes` are the three registers of the Winner's painted scroll, top to bottom;
// `line` is the single-ink drawing on the Participation sheet. `ink` is a fixed print token.
const art = (file) => new URL(`./art/${file}`, import.meta.url).href;

export const CERTIFICATE_COMMUNITIES = {
  cultural: {
    label: 'Cultural Community',
    ink: 'var(--poster-cultural)',
    scenes: [
      art('cultural-dancer.webp'),
      art('cultural-drummer.webp'),
      art('cultural-flautist.webp'),
    ],
    line: art('cultural-line.svg'),
  },
};
