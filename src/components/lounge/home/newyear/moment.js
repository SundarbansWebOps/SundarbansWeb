// The gift's own clock and state, shared by the gift on the boat (NewYearGift.vue), the
// countdown over the river (NewYearClock.vue) and the show (NewYearLayer.vue).
import { ref, shallowRef } from 'vue';
import { newYearAt } from '../../../../lib/gift-link.js';

const DAY_MS = 864e5;
const SEEN = 'lounge-new-year-seen';

/* For previews: ?newyear=gift (still waiting), eve (can be opened in advance), midnight (the
   new year is 75 seconds away) or 1 (opens every time). */
const preview = new URLSearchParams(location.search).get('newyear');

const next = newYearAt();
/* The year on the gift, and the moment it begins in India. */
export const year = next.year;
const opensAt = preview === 'midnight' ? Date.now() + 75e3 : next.opensAt;
export function untilOpen() {
  if (preview === '1') return 0;
  const left = Math.max(0, opensAt - Date.now());
  if (preview === 'gift') return left || 3 * DAY_MS;
  if (preview === 'eve') return left || 3 * 36e5;
  return left;
}
const inAdvance = () =>
  preview === 'eve' || preview === 'midnight' || (preview !== 'gift' && Date.now() >= next.eveAt);

/* Each member sees it open once on its own. Storage blocked: it opens once per page load. */
function seen() {
  try {
    return !preview && localStorage.getItem(SEEN) === String(year);
  } catch {
    return false;
  }
}
export function markSeen() {
  if (preview) return;
  try {
    localStorage.setItem(SEEN, String(year));
  } catch {
    /* it will open again next time */
  }
}

/* The gift at rest: 'wait' (closed) -> 'peek' (8 PM on the 31st: a tap opens it in advance, and it
   closes again after) -> 'ready' (the new year: it opens by itself) -> 'open' (the lid is off).
   'opening' is the moment before the lid goes. */
export function resting() {
  if (untilOpen()) return inAdvance() ? 'peek' : 'wait';
  return seen() ? 'open' : 'ready';
}
export const phase = ref(resting());
/* Milliseconds to the new year; NewYearLayer keeps it ticking. */
export const left = ref(untilOpen());
/* The time by the gift's clock, for words that change at midnight (giftWish). */
export const giftNow = () => next.opensAt - left.value;
/* The greeting is on (or about to be): the rest of the night keeps still. */
export const playing = ref(false);
/* The paper tag on the gift: { big, small }, or null while the show runs. */
export const tag = ref(null);
/* Counts taps while it waits: each one shakes the gift. */
export const shakes = ref(0);
/* The gift was already tapped, on the public Home (HomeGift.vue): the gift page opens it on arrival. */
export const tapped = ref(false);
/* The gift on the boat, for the show to find where its spark starts. */
export const giftEl = shallowRef(null);

/* The last day: the countdown hangs over the river. */
export const lastDay = () => left.value > 0 && left.value <= DAY_MS;
export const daysLeft = () => Math.ceil(left.value / DAY_MS);
