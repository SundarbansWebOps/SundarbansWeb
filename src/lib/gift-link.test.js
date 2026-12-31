import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanSender, giftLink, giftWish, newYearAt } from './gift-link.js';

const at = (s) => Date.parse(s);

test('the gift opens in advance from 8 PM in India and for real at midnight', () => {
  const { year, opensAt, eveAt } = newYearAt(at('2026-12-31T17:00:00+05:30'));
  assert.equal(year, 2027);
  assert.equal(eveAt, at('2026-12-31T20:00:00+05:30'));
  assert.equal(opensAt, at('2027-01-01T00:00:00+05:30'));
  assert.equal(newYearAt(at('2027-01-01T00:30:00+05:30')).year, 2027);
});

test('the wish says "in advance" until midnight in India', () => {
  assert.equal(
    giftWish('Riya Sen', at('2026-12-31T23:59:59+05:30')),
    'Riya Sen wishes you a Happy New Year in advance'
  );
  assert.equal(
    giftWish('Riya Sen', at('2027-01-01T00:00:00+05:30')),
    'Riya Sen wishes you a Happy New Year 2027'
  );
});

test('a name survives the link, in any script', () => {
  for (const name of ['Riya Sen', "K. R. D'Souza", 'রিয়া সেন', 'José', 'Anne-Marie'])
    assert.equal(
      cleanSender(new URL(giftLink('https://x.test', name)).searchParams.get('from')),
      name
    );
});

test('an edited link cannot carry markup, an address or a long message', () => {
  assert.equal(cleanSender('<b onload="x">Riya</b>'), 'b onload x Riya b');
  assert.equal(cleanSender('evil.com/win 500'), 'evil. com win');
  assert.ok(cleanSender('a'.repeat(500)).length <= 40);
  for (const empty of [null, undefined, '', '  ', '123', '...'])
    assert.equal(cleanSender(empty), 'A friend');
});
