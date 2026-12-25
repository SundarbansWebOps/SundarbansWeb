// One tap to a PDF, with no print window: paints the certificate at print size and saves a file whose
// single page is the certificate, edge to edge. It uses the page's own fonts, so the file matches
// the sheet, and nothing leaves the browser.
import { jpegPdf } from '../../lib/pdf.js';

// 400 dots per inch on A4. iPhones refuse a canvas above 16.7 million pixels; this is 15.5.
const WIDTH = 4677;
const HEIGHT = 3307;

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('A certificate image did not load.'));
    image.src = src;
  });

/** Draws the sheet's SVG. It covers what the certificate uses: shapes, paths, images and text. */
async function paint(ctx, sheet) {
  const toSheet = sheet.getScreenCTM().inverse();
  const scale = WIDTH / 297;
  const use = (el) => {
    const m = toSheet.multiply(el.getScreenCTM());
    ctx.setTransform(scale * m.a, scale * m.b, scale * m.c, scale * m.d, scale * m.e, scale * m.f);
  };
  const box = (el) => ['x', 'y', 'width', 'height'].map((k) => el[k].baseVal.value);

  function shape(el, path) {
    const css = getComputedStyle(el);
    if (css.fill !== 'none') {
      ctx.fillStyle = css.fill;
      ctx.fill(path);
    }
    if (css.stroke !== 'none') {
      ctx.strokeStyle = css.stroke;
      ctx.lineWidth = parseFloat(css.strokeWidth);
      ctx.lineCap = css.strokeLinecap;
      ctx.lineJoin = css.strokeLinejoin;
      ctx.stroke(path);
    }
  }

  async function image(el) {
    const img = await loadImage(el.href.baseVal);
    const [x, y, width, height] = box(el);
    const fit = Math.min(width / img.naturalWidth, height / img.naturalHeight);
    const w = img.naturalWidth * fit;
    const h = img.naturalHeight * fit;
    // preserveAspectRatio: xMinYMax for the signatures, centred for the crest.
    const align = el.getAttribute('preserveAspectRatio') ?? 'xMidYMid';
    const slack = (axis) =>
      align.includes(`${axis}Min`) ? 0 : align.includes(`${axis}Max`) ? 1 : 0.5;
    ctx.drawImage(img, x + (width - w) * slack('x'), y + (height - h) * slack('Y'), w, h);
  }

  function text(el) {
    // The characters as laid out, with white space collapsed, each with the element that styles it.
    const chars = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode())
      for (const char of walk.currentNode.data.replace(/[ \n\t]+/g, ' '))
        if (char !== ' ' || (chars.length && chars.at(-1).char !== ' '))
          chars.push({ char, by: walk.currentNode.parentElement });
    if (chars.at(-1)?.char === ' ') chars.pop();

    const spaced = 'letterSpacing' in ctx;
    let index = 0;
    for (let i = 0; i < chars.length;) {
      const { by } = chars[i];
      let run = '';
      // Without canvas letter-spacing (older Safari) each character goes to its own place.
      do run += chars[i++].char;
      while (spaced && i < chars.length && chars[i].by === by);
      const css = getComputedStyle(by);
      const at = el.getStartPositionOfChar(index);
      index += run.length;
      // Set large and scaled down: browsers round very small font sizes.
      const size = parseFloat(css.fontSize);
      const zoom = 100 / size;
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.scale(1 / zoom, 1 / zoom);
      ctx.font = `${css.fontWeight} 100px ${css.fontFamily}`;
      if (spaced) ctx.letterSpacing = `${(parseFloat(css.letterSpacing) || 0) * zoom}px`;
      ctx.fillStyle = css.fill;
      ctx.fillText(run, 0, 0);
      ctx.restore();
    }
  }

  async function draw(el) {
    ctx.save();
    if (el !== sheet && el.localName === 'svg') {
      // An inner drawing is cropped to its own box.
      use(el.parentNode);
      ctx.beginPath();
      ctx.rect(...box(el));
      ctx.clip();
    }
    if (['svg', 'g'].includes(el.localName)) {
      for (const child of el.children) await draw(child);
    } else {
      use(el);
      const path = new Path2D(el.localName === 'path' ? el.getAttribute('d') : undefined);
      if (el.localName === 'rect') path.rect(...box(el));
      if (el.localName === 'circle')
        path.arc(el.cx.baseVal.value, el.cy.baseVal.value, el.r.baseVal.value, 0, 2 * Math.PI);
      if (el.localName === 'image') await image(el);
      else if (el.localName === 'text') text(el);
      else shape(el, path);
    }
    ctx.restore();
  }
  await draw(sheet);
}

/** Saves the certificate drawn by `sheet` (CertificateSheet's root svg) as an A4 PDF. */
export async function downloadSheet(sheet, filename) {
  // A sheet that was only just drawn refits its text once the typeface has loaded.
  await document.fonts.ready;
  await new Promise((resolve) => setTimeout(resolve));
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  // willReadFrequently asks for painting on the processor. On the graphics card (seen on AMD) Chrome
  // leaves hairlines around filled shapes, which look like joins in the finished certificate.
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  await paint(ctx, sheet);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
  canvas.width = canvas.height = 0; // frees about 60 MB at once on phones
  if (!blob) throw new Error('This device could not make the PDF.');
  const pdf = jpegPdf({
    jpeg: new Uint8Array(await blob.arrayBuffer()),
    width: WIDTH,
    height: HEIGHT,
    title: filename.replace(/\.pdf$/, ''),
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(pdf);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
