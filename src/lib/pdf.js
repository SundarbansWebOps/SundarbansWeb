// A one-page A4 landscape PDF holding one JPEG, edge to edge. This is all a certificate needs, so
// the site carries no PDF library.
const WIDTH = 841.89; // 297 mm in points
const HEIGHT = 595.28; // 210 mm

const hex = (text) =>
  [...`\uFEFF${text}`]
    .flatMap((c) => Array.from({ length: c.length }, (_, i) => c.charCodeAt(i)))
    .map((n) => n.toString(16).padStart(4, '0'))
    .join('');

/** @param {{ jpeg: Uint8Array, width: number, height: number, title: string }} page size in pixels */
export function jpegPdf({ jpeg, width, height, title }) {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [];
  let length = 0;
  const add = (part) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (...body) => {
    offsets.push(length);
    add(`${offsets.length} 0 obj\n`);
    body.forEach(add);
    add('\nendobj\n');
  };
  const draw = `q ${WIDTH} 0 0 ${HEIGHT} 0 0 cm /Im Do Q`;

  add('%PDF-1.4\n');
  add(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // marks the file as binary
  object('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Contents 4 0 R /Resources << /XObject << /Im 5 0 R >> >> >>`
  );
  object(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  object(
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    jpeg,
    '\nendstream'
  );
  object(`<< /Title <${hex(title)}> >>`);

  const start = length;
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  for (const at of offsets) add(`${String(at).padStart(10, '0')} 00000 n \n`);
  add(
    `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${start}\n%%EOF\n`
  );
  return new Blob(parts, { type: 'application/pdf' });
}
