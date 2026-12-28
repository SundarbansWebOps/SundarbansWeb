import test from 'node:test';
import assert from 'node:assert/strict';
import { noConnection } from './no-connection.js';

test('recognises each browser’s own words for a lost connection', () => {
  for (const message of [
    'TypeError: Failed to fetch',
    'Load failed',
    'NetworkError when attempting to fetch resource.',
  ])
    assert.equal(noConnection({ message }), true, message);
});

test('leaves the database’s messages alone', () => {
  for (const error of [null, {}, { message: 'This event is full.' }])
    assert.equal(noConnection(error), false);
});
