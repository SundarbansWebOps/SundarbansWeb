// The letter from the house to every member. It comes in a gift box in the Lounge, and this file is
// all there is to change. It goes live with the next promoted build.
//
// To send a new letter: replace the text, set the dates, and give it a new `id`. Everyone gets it,
// whether or not they opened the last one. `npm run test:unit` checks the length and the dates.
// To see it: /?local-lounge=1&letter=1&newyear=0#/lounge, or with newyear=1 to see it after the New
// Year show. Everyone reads the same words, so never assume they joined, won or led anything.
export const HOUSE_LETTER = {
  /* A new id is a new letter. Keep the id when only fixing a typo, or it comes up again. */
  id: 'new-year-2027',
  /* First and last day, both included, in India: from midnight on `from` to the end of `until`. */
  from: '2027-01-01',
  until: '2027-01-15',
  /* Its name in the profile menu. */
  title: 'New Year letter',
  /* Above the heading, then the heading. The member's first name follows it. */
  kicker: 'To everyone in Sundarbans',
  heading: 'Happy New Year,',
  /* At most 600 characters. A blank line starts a new paragraph. */
  letter: `If you opened this at midnight, we will not ask whether you were celebrating or staring at a pending lecture. If you opened it days later, that is fine too. We also submit things late.

Thank you for being part of Sundarbans in 2026. Even if you only lurked in the group or downloaded one past paper the night before a quiz, you are one of us.

May 2027 bring you steady Wi-Fi, kind deadlines, and a few weekends where you actually do nothing.

See you at Paradox 2027,`,
  /* Who it is from, and what they do. */
  signed: 'Anuraj Jit Saikia',
  signedRole: 'Web Admin, Sundarbans House',
};
