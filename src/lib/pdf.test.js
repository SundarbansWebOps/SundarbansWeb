import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import test from 'node:test';
import { jpegPdf } from './pdf.js';

test('every offset in the file points at its object, whatever bytes the image holds', async () => {
  const jpeg = Uint8Array.from({ length: 700 }, (_, i) => i % 256);
  const blob = jpegPdf({ jpeg, width: 20, height: 10, title: 'Asha ☂' });
  const file = Buffer.from(await blob.arrayBuffer());
  const text = file.toString('latin1');
  const xref = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.equal(text.slice(xref, xref + 4), 'xref');
  const offsets = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
  assert.equal(offsets.length, 6);
  offsets.forEach((at, i) => assert.ok(text.slice(at).startsWith(`${i + 1} 0 obj`)));
  assert.ok(file.includes(Buffer.from(jpeg)));
  assert.match(text, /<feff00410073006800610020 ?2602>/);
});
