// When the letter to everyone (src/data/house-letter.js) can be opened.
const startOf = (day) => Date.parse(`${day}T00:00:00+05:30`);
const DAY_MS = 864e5;

/* From midnight in India on its first day to the end of its last. */
export function letterLive({ from, until }, now = Date.now()) {
  return now >= startOf(from) && now < startOf(until) + DAY_MS;
}
