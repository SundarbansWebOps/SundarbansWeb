// Text fitting for the certificate sheet. SVG text neither wraps nor shrinks, so the sheet
// measures first. `measure(text, weight)` returns the width of the text at size 1.

/** Splits words into two lines whose widths are as close as possible. */
function halve(text, weight, measure) {
  const words = text.split(' ');
  let best = [text];
  let bestWidth = measure(text, weight);
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const width = Math.max(...pair.map((line) => measure(line, weight)));
    if (width < bestWidth) {
      best = pair;
      bestWidth = width;
    }
  }
  return best;
}

/**
 * One line at full size when it fits, shrinking to `min`; below that, two lines.
 * The size returned always fits `width`, even for a single unbreakable word.
 */
export function fitLines(text, { width, max, min, twoLineMax = min, weight }, measure) {
  const clean = String(text ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!clean) return { lines: [], size: max };
  const one = width / measure(clean, weight);
  if (one >= min) return { lines: [clean], size: Math.min(max, one) };
  const lines = halve(clean, weight, measure);
  const widest = Math.max(...lines.map((line) => measure(line, weight)));
  return { lines, size: Math.min(twoLineMax, width / widest) };
}

/**
 * Wraps runs of differently weighted text: [{ text, weight }] to lines of the same runs.
 * Words stay whole; adjacent words of one weight are joined back together.
 */
export function wrapRuns(runs, { width, size }, measure) {
  const words = runs.flatMap(({ text, weight }) =>
    text
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => ({ text: word, weight }))
  );
  const lines = [];
  let line = [];
  let used = 0;
  for (const word of words) {
    const w = measure(word.text, word.weight) * size;
    const space = line.length ? measure(' ', word.weight) * size : 0;
    if (line.length && used + space + w > width) {
      lines.push(line);
      line = [];
      used = 0;
    }
    used += (line.length ? space : 0) + w;
    const last = line.at(-1);
    if (last && last.weight === word.weight) last.text += ` ${word.text}`;
    else line.push({ ...word });
  }
  if (line.length) lines.push(line);
  return lines;
}

/** The largest size, up to `max`, at which the text wraps inside a `width` x `height` box. */
export function fitBox(text, { width, height, max, leading = 1.1, weight }, measure) {
  for (let size = max; ; size *= 0.96) {
    const lines = wrapRuns([{ text, weight }], { width, size }, measure).map(([run]) => run.text);
    const widest = Math.max(0, ...lines.map((line) => measure(line, weight)));
    if (widest * size <= width && lines.length * size * leading <= height) return { lines, size };
  }
}
