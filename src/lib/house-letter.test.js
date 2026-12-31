import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOUSE_LETTER } from '../data/house-letter.js';
import { letterLive } from './house-letter.js';

const letter = { from: '2027-01-01', until: '2027-01-15' };
const live = (time) => letterLive(letter, Date.parse(time));

test('a letter opens at midnight in India and lasts to the end of its last day', () => {
  assert.equal(live('2026-12-31T23:59:59+05:30'), false);
  assert.equal(live('2027-01-01T00:00:00+05:30'), true);
  assert.equal(live('2027-01-15T23:59:59+05:30'), true);
  assert.equal(live('2027-01-16T00:00:00+05:30'), false);
});

/* Anyone may edit the letter: this catches a wrong date or a letter too long for the card. */
test('the letter to everyone is complete, dated and short enough', () => {
  for (const key of ['id', 'title', 'kicker', 'heading', 'letter', 'signed', 'signedRole'])
    assert.ok(HOUSE_LETTER[key].trim(), `${key} is empty`);
  assert.ok(HOUSE_LETTER.letter.length <= 600, `${HOUSE_LETTER.letter.length} characters`);
  for (const key of ['from', 'until']) assert.match(HOUSE_LETTER[key], /^\d{4}-\d\d-\d\d$/);
  assert.ok(letterLive(HOUSE_LETTER, Date.parse(`${HOUSE_LETTER.from}T12:00:00+05:30`)));
});
