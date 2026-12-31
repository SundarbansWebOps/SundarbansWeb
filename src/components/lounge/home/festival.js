// Festival window for the Lounge's Diwali layer. Tiny on purpose: Home imports only this, and
// the layer itself (DiwaliLayer.vue, fireworks.js) is a separate chunk fetched only while the
// window is open. Outside it, members download nothing.

/* Lakshmi Puja (main Diwali night) by year, as the New Delhi panchang date (drikpanchang.com,
   dekhopanchang.com, vedpanchang.com). The lunar date moves 10–20 days a year and leap months
   (adhik maas) defeat a simple new-moon rule, so it is a table. Panchangs can differ by a day
   between cities; the 9-day window absorbs that. Extend the table before 2036: a year without
   an entry shows nothing. */
const DIWALI = {
  2026: '2026-11-08',
  2027: '2027-10-29',
  2028: '2028-10-17',
  2029: '2029-11-05',
  2030: '2030-10-26',
  2031: '2031-11-14',
  2032: '2032-11-02',
  2033: '2033-10-22',
  2034: '2034-11-09',
  2035: '2035-10-30',
};
const DAYS_BEFORE = 5;
const DAYS_AFTER = 3;
const IST_MS = 5.5 * 3600e3;
const DAY_MS = 864e5;

/* ?diwali=1 forces the layer on (to preview it any day), ?diwali=0 forces it off. */
export function diwaliOn(now = new Date(), search = location.search) {
  const force = new URLSearchParams(search).get('diwali');
  if (force === '1') return true;
  if (force === '0') return false;
  const ist = new Date(now.getTime() + IST_MS);
  const date = DIWALI[ist.getUTCFullYear()];
  if (!date) return false;
  const [y, m, d] = date.split('-').map(Number);
  const today = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  const offset = (today - Date.UTC(y, m - 1, d)) / DAY_MS;
  return offset >= -DAYS_BEFORE && offset <= DAYS_AFTER;
}

/* Christmas on the river (ChristmasLayer.vue, XmasTrim.vue): Santa's sleigh by the moon or
   sun, fairy lights across the water, ornaments hung in the day sky, and the lantern, kite,
   boat, mangrove and ticket dressed for it. 20 to 27 December in India: New Year takes over on
   the 28th. It falls inside winter (season.js), so the snow is already falling. ?christmas=1
   forces it on (to preview it any day), ?christmas=0 forces it off. */
export function christmasOn(now = new Date(), search = location.search) {
  const force = new URLSearchParams(search).get('christmas');
  if (force === '1') return true;
  if (force === '0' || newYearOn(now, search)) return false;
  const ist = new Date(now.getTime() + IST_MS);
  const y = ist.getUTCFullYear();
  const today = Date.UTC(y, ist.getUTCMonth(), ist.getUTCDate());
  const offset = (today - Date.UTC(y, 11, 25)) / DAY_MS;
  return offset >= -DAYS_BEFORE && offset <= DAYS_AFTER;
}

/* New Year (NewYearLayer.vue, NewYearGift.vue, NewYearNight.vue): the gift Santa forgot, and
   fireworks by night. 28 December to 15 January in India, from the day Christmas comes down: a
   closed gift waits on the boat, can be opened in advance from 8 PM on the 31st, opens by itself
   at midnight or on a member's first visit in the new year, and stays as an empty box they can
   tap to see it again. ?newyear=gift previews the wait, eve the evening before, midnight the
   last 75 seconds, 1 the opening (every time); 0 forces it off. */
export function newYearOn(now = new Date(), search = location.search) {
  const force = new URLSearchParams(search).get('newyear');
  if (['1', 'gift', 'eve', 'midnight'].includes(force)) return true;
  if (force === '0') return false;
  const ist = new Date(now.getTime() + IST_MS);
  const day = ist.getUTCDate();
  return ist.getUTCMonth() === 11 ? day >= 28 : ist.getUTCMonth() === 0 && day <= 15;
}
