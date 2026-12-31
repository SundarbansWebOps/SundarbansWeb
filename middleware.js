import { GIFT_ABOUT, giftWish } from './src/lib/gift-link.js';

// Launch gate. Runs on Vercel only. Until LAUNCH_AT the production deployment answers every page
// with the maintenance page, which runs the countdown and the launch film; from LAUNCH_AT on, the
// real site is served. Preview links and local dev always show the real site. A Vercel project can
// move the launch with a LAUNCH_AT environment variable (an ISO date).
const LAUNCH_AT = Date.parse(process.env.LAUNCH_AT || '2026-10-17T19:15:00+05:30');

// Served as-is so the maintenance page itself loads. Everything else in the built site,
// including the JS bundle, is answered with the maintenance page.
const OPEN_PATHS = new Set(['/maintenance.html', '/favicon.png', '/apple-touch-icon.png']);

export default async function middleware(request) {
  const { pathname } = new URL(request.url);

  // The launch time and the server's clock, so every visitor's countdown hits zero together.
  if (pathname === '/launch/time') {
    return Response.json(
      { at: LAUNCH_AT, now: Date.now() },
      { headers: { 'cache-control': 'no-store' } }
    );
  }

  if (/^\/gift\/?$/.test(pathname)) return giftPage(request);

  if (process.env.VERCEL_ENV !== 'production' || Date.now() >= LAUNCH_AT) return;
  if (
    OPEN_PATHS.has(pathname) ||
    pathname.startsWith('/maintenance/') ||
    pathname.startsWith('/launch/')
  )
    return;

  // Never cached, so the first load after the launch is the real site.
  const page = await fetch(new URL('/maintenance.html', request.url));
  return new Response(page.body, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

// A shared New Year gift (src/lib/gift-link.js). WhatsApp and others read the preview from the
// page's HTML and never run the app, so the sender's name has to be in it. A browser gets the same
// page, and the app opens the gift.
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function giftPage(request) {
  const url = new URL(request.url);
  const page = await fetch(new URL('/', url), {
    headers: { cookie: request.headers.get('cookie') ?? '' },
  });
  if (!page.ok) return Response.redirect(new URL(`/#/gift${url.search}`, url), 302);

  const meta = {
    'og:title': giftWish(url.searchParams.get('from')),
    'og:description': GIFT_ABOUT,
    'og:image': `${url.origin}/gift-preview.jpg`,
    'twitter:image': `${url.origin}/gift-preview.jpg`,
  };
  let html = await page.text();
  for (const [name, content] of Object.entries(meta))
    html = html.replace(
      new RegExp(`(<meta\\s+(?:property|name)="${name}"\\s+content=")[^"]*`),
      (_, start) => start + escapeHtml(content)
    );
  // Night from the first paint until the app draws the river (data-gift: src/router/index.js).
  html = html.replace(
    '</head>',
    '<style>body:has(#app:empty),[data-gift] body{background:#110c0a}</style></head>'
  );

  const headers = new Headers(page.headers);
  for (const name of ['content-encoding', 'content-length', 'etag', 'last-modified'])
    headers.delete(name);
  headers.set('cache-control', 'no-store');
  return new Response(html, { headers });
}
