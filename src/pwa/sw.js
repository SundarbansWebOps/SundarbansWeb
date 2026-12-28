// The service worker, emitted as /sw.js by the plugin in vite.config.js, which fills in BUILD.
//
// It only ever keeps the site's own built files. Member data, sign-in and every other site
// (Supabase, Google, Cloudinary, Drive) go straight to the network and are never stored.
//
// The page is always fetched fresh, so a deploy shows at once; the kept copy is only for a phone
// with no connection. Built files have a hash in their name, so a kept one is never out of date.
const BUILD = __BUILD__; // { shell: files the first page needs, pages: code for the student pages, all: every built file }
const CACHE = 'sundarbans-v1';
const HOME = '/';

const missing = async (cache, urls) => {
  const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
  return urls.filter((u) => !have.has(u));
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(await missing(cache, BUILD.shell));
      await cache.add(new Request(HOME, { cache: 'reload' }));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Drop files that belong to older builds.
      const current = new Set([HOME, ...BUILD.all]);
      for (const request of await cache.keys())
        if (!current.has(new URL(request.url).pathname)) await cache.delete(request);
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })()
  );
});

// The installed app asks for every student page, so all of them open without a connection. A
// browser visitor never pays for that download.
self.addEventListener('message', (event) => {
  if (event.data !== 'keep-pages') return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const urls = await missing(cache, BUILD.pages);
      // A few at a time: quick on a slow connection without crowding out the page being read.
      const next = async () => {
        while (urls.length) await cache.add(urls.shift()).catch(() => {});
      };
      await Promise.all(Array.from({ length: 6 }, next));
    })()
  );
});

async function openPage(event) {
  const cache = await caches.open(CACHE);
  try {
    const response = (await event.preloadResponse) || (await fetch(event.request));
    // Stored under "/" alone: a sign-in return carries ?code=… and must not be kept by its URL.
    if (response.ok && !response.redirected) await cache.put(HOME, response.clone());
    return response;
  } catch (error) {
    const kept = await cache.match(HOME);
    if (kept) return kept;
    throw error;
  }
}

async function openFile(request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request.url);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.status === 200 && !/text\/html/.test(response.headers.get('content-type') ?? ''))
    await cache.put(request.url, response.clone()).catch(() => {}); // storage full: still served
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (url.pathname === HOME) event.respondWith(openPage(event));
    return;
  }
  // Directly under /assets/ is the build's own output; folders inside it are plain public files.
  if (/^\/assets\/[^/]+$/.test(url.pathname) && !request.headers.has('range'))
    event.respondWith(openFile(request));
});
