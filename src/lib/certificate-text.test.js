import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitBox, fitLines, wrapRuns } from './certificate-text.js';

// Every character is half as wide as the text is tall.
const measure = (text) => text.length * 0.5;
const box = { width: 100, max: 20, min: 10, twoLineMax: 14, weight: 700 };

test('a short name prints on one line at full size', () => {
  assert.deepEqual(fitLines('Asha Roy', box, measure), { lines: ['Asha Roy'], size: 20 });
});

test('a longer name shrinks before it wraps', () => {
  const fit = fitLines('Riya Venkataraman', box, measure);
  assert.equal(fit.lines.length, 1);
  assert.ok(fit.size < 20 && fit.size >= 10);
});

test('a very long name becomes two balanced lines that fit', () => {
  const fit = fitLines('Venkata Satyanarayana Subrahmanya Raghavendra', box, measure);
  assert.deepEqual(fit.lines, ['Venkata Satyanarayana', 'Subrahmanya Raghavendra']);
  for (const line of fit.lines) assert.ok(measure(line) * fit.size <= box.width + 1e-9);
});

test('one unbreakable word still fits the width', () => {
  const fit = fitLines('x'.repeat(60), box, measure);
  assert.equal(fit.lines.length, 1);
  assert.ok(measure(fit.lines[0]) * fit.size <= box.width + 1e-9);
});

test('runs wrap at words and keep their weights', () => {
  const lines = wrapRuns(
    [
      { text: 'for taking part in', weight: 450 },
      { text: 'Rang Utsav', weight: 700 },
    ],
    { width: 40, size: 4 },
    measure
  );
  assert.deepEqual(lines, [
    [{ text: 'for taking part in', weight: 450 }],
    [{ text: 'Rang Utsav', weight: 700 }],
  ]);
});

test('fitBox shrinks until the wrapped text fits the box both ways', () => {
  const wide = (text) => text.length * 0.5;
  assert.deepEqual(fitBox('Open Mic', { width: 50, height: 23, max: 7, weight: 700 }, wide), {
    lines: ['Open Mic'],
    size: 7,
  });
  const long = 'Sundarbans Inter-Region Classical and Contemporary Dance Championship 2026';
  for (const text of [long, 'x'.repeat(120)]) {
    const { lines, size } = fitBox(text, { width: 50, height: 23, max: 7, weight: 700 }, wide);
    assert.equal(lines.join(' '), text);
    assert.ok(lines.length * size * 1.1 <= 23);
    assert.ok(Math.max(...lines.map(wide)) * size <= 50);
  }
});
