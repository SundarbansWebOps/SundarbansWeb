// The gift's own clock and state, shared by the gift on the boat (NewYearGift.vue) and the
// show over the river (NewYearLayer.vue).
import { ref, shallowRef } from 'vue';

const IST_MS = 5.5 * 3600e3;
const DAY_MS = 864e5;
const SEEN = 'lounge-new-year-seen';

/* ?newyear=gift (still waiting) or ?newyear=1 (opens every time), for previews. */
const preview = new URLSearchParams(location.search).get('newyear');

const ist = new Date(Date.now() + IST_MS);
/* The year on the tag, and the moment it begins in India. */
export const year = ist.getUTCFullYear() + (ist.getUTCMonth() > 5 ? 1 : 0);
const opensAt = Date.UTC(year, 0, 1) - IST_MS;
export function untilOpen() {
  if (preview === '1') return 0;
  const left = Math.max(0, opensAt - Date.now());
  return preview === 'gift' ? left || 3 * DAY_MS : left;
}

/* Each member sees it open once on its own. Storage blocked: it opens once per page load. */
function seen() {
  try {
    return preview !== '1' && localStorage.getItem(SEEN) === String(year);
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

/* 'wait' (closed until the new year) -> 'ready' (trembling) -> 'opening' (light at the lid)
   -> 'open' (the lid is off). */
export const phase = ref(untilOpen() ? 'wait' : seen() ? 'open' : 'ready');
/* The greeting is on (or about to be): the rest of the night keeps still. */
export const playing = ref(false);
/* The paper tag on the gift: { big, small }, or null while the show runs. */
export const tag = ref(null);
/* Counts taps while it waits: each one shakes the gift. */
export const shakes = ref(0);
/* The gift on the boat, for the show to find where its spark starts. */
export const giftEl = shallowRef(null);

/* { big: '3 days', small: 'to go' }; the last minute is just the seconds. */
export function countdown(left) {
  if (left < 6e4) return { big: `${Math.ceil(left / 1e3)}`, small: '' };
  const days = Math.ceil(left / DAY_MS);
  if (left > DAY_MS) return { big: `${days} days`, small: 'to go' };
  const min = Math.floor(left / 6e4);
  const h = Math.floor(min / 60);
  return { big: h ? `${h} h ${min % 60} min` : `${min} min`, small: 'to go' };
}
