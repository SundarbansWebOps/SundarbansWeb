// The letter to everyone, in the shape WelcomeGift.vue shows. The words and dates are in
// src/data/house-letter.js. Whether it was opened is kept on this device, for each member.
import { ref } from 'vue';
import { HOUSE_LETTER } from '../../../data/house-letter.js';
import { letterLive } from '../../../lib/house-letter.js';
import { member } from '../fixtures.js';
import { units } from '../name-fit.js';
import { loungeClock, read, shownName, store } from '../state.js';

/* ?letter=1 previews it any day, sealed on every load. */
const preview = new URLSearchParams(location.search).get('letter') === '1';
const key = () => `lounge-house-letter:${member.id}`;
/* Who opened it since the page loaded: also what counts where storage is blocked. */
const openedBy = ref('');

/* Null outside its dates. Reactive: it follows the Lounge's clock and the member. */
export function houseLetter() {
  const now = Math.max(loungeClock.value, Date.now());
  if (!member.id || !(preview || letterLive(HOUSE_LETTER, now))) return null;
  const { id, title, kicker, heading, letter, signed, signedRole } = HOUSE_LETTER;
  return {
    title,
    team: kicker,
    heading,
    name: units(shownName.value)[0] ?? 'you',
    letter,
    signed_name: signed,
    signed_role: signedRole,
    opened_at: openedBy.value === member.id || (!preview && read(key()) === id),
  };
}

export function markLetterOpened() {
  openedBy.value = member.id;
  if (!preview) store(key(), HOUSE_LETTER.id);
}
