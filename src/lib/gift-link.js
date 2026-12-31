// The New Year gift a student shares: /gift?from=Riya+Sen. No account is needed to open it, and
// nothing is stored: the link itself carries the sender's name. Used by the Lounge (which makes
// the link), the gift page (which reads it) and middleware.js (which puts the name in the
// preview WhatsApp shows), so it must not touch the browser.

const IST_MS = 5.5 * 3600e3;
const EVE_MS = 4 * 3600e3;

/* The new year nearest to `now` in India: its number, the moment it begins, and 8 PM the evening
   before, from when a gift can be opened in advance. */
export function newYearAt(now = Date.now()) {
  const ist = new Date(now + IST_MS);
  const year = ist.getUTCFullYear() + (ist.getUTCMonth() > 5 ? 1 : 0);
  const opensAt = Date.UTC(year, 0, 1) - IST_MS;
  return { year, opensAt, eveAt: opensAt - EVE_MS };
}

/* Anyone can edit a link, so only what a name is made of gets through: letters of any script,
   spaces, and . ' - (never a web address, a number or markup), cut to a name's length. */
export function cleanSender(raw) {
  const name = String(raw ?? '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\u200c\u200d .'’-]/gu, ' ')
    .replace(/\.(?=[^ ])/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
  const short = [...name].slice(0, 40).join('').trim();
  return /\p{L}/u.test(short) ? short : 'A friend';
}

/* What the link is, for someone who has never heard of us: a bare "open your gift" reads as spam. */
export const GIFT_ABOUT =
  'An animated New Year greeting from Sundarbans House, IIT Madras BS. No sign-in needed.';

export function giftLink(origin, name) {
  return `${origin}/gift?${new URLSearchParams({ from: cleanSender(name) })}`;
}

export function giftWish(name, now = Date.now()) {
  const { year, opensAt } = newYearAt(now);
  return `${cleanSender(name)} wishes you a Happy New Year ${now < opensAt ? 'in advance' : year}`;
}
