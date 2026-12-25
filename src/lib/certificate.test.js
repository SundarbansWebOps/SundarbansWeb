import assert from 'node:assert/strict';
import test from 'node:test';
import {
  awardName,
  eventDates,
  issuedOn,
  parseAwardList,
  pdfName,
  sheetProps,
} from './certificate.js';

test('a sheet with name columns gives winners and participants', () => {
  const { rows, errors } = parseAwardList(
    'No\tFirst\tLast\tEmail\tRank\n1\tAsha \tDas  Rao \t 26F1@ds.example.in\t1st\n\nBina\tSen\tb@es.example.in\t\n'
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(rows, [
    { email: '26f1@ds.example.in', name: 'Asha Das Rao', placement: 'first' },
    { email: 'b@es.example.in', name: 'Bina Sen' },
  ]);
});

test('commas, custom titles and teams', () => {
  const { rows } = parseAwardList(
    'a@x.in, Best Speaker, Tide\nb@x.in,Third Place\nc@x.in,participation,"Reef"\nd@x.in'
  );
  assert.deepEqual(rows, [
    { email: 'a@x.in', placement: 'custom', custom_title: 'Best Speaker', team: 'Tide' },
    { email: 'b@x.in', placement: 'third' },
    { email: 'c@x.in', team: 'Reef' },
    { email: 'd@x.in' },
  ]);
});

test('lines that cannot be used are named', () => {
  const { errors } = parseAwardList(`a@x.in\nBina, 2nd\nc@x.in,${'x'.repeat(41)}`);
  assert.deepEqual(errors, [
    'Line 2 has no valid email.',
    'Line 3: the award is longer than 40 characters.',
  ]);
  assert.equal(parseAwardList('broken@').errors.length, 1);
});

test('event dates and the issue day read naturally', () => {
  assert.equal(eventDates({ event_date: '2026-12-02' }), '2 December 2026');
  assert.equal(
    eventDates({ event_date: '2026-12-12', event_end_date: '2026-12-14' }),
    '12–14 December 2026'
  );
  assert.equal(
    eventDates({ event_date: '2026-11-30', event_end_date: '2026-12-02' }),
    '30 November – 2 December 2026'
  );
  // 20:00 UTC is already the next day in India.
  assert.equal(issuedOn('2026-12-25T20:00:00Z'), '26 December 2026');
});

test('a row without a placement is a Participation certificate', () => {
  const row = {
    community_code: 'girls',
    event_name: 'Voices',
    event_date: '2026-12-12',
    issued_at: '2026-12-25T00:00:00Z',
    name: 'Asha',
    code: 'SH26-000000',
  };
  assert.equal(awardName(row), 'Participation');
  assert.equal(sheetProps(row).kind, 'participation');
  assert.equal(pdfName({ ...row, event_name: 'A/B: C?' }), 'Asha - Participation - A B  C .pdf');
  assert.equal(
    awardName({ ...row, placement: 'custom', custom_title: 'Best Voice' }),
    'Best Voice'
  );
});
