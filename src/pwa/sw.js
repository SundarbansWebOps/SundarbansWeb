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
const KEEP = '/keep-pages'; // an empty entry: this phone has the app installed

const missing = async (cache, urls) => {
  const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
  return urls.filter((u) => !have.has(u));
};

// Every student page, a few at a time: quick on a slow connection without crowding out the page
// being read. What fails is tried again the next time the app opens.
async function keepPages(cache) {
  const urls = await missing(cache, BUILD.pages);
  const next = async () => {
    while (urls.length) await cache.add(urls.shift()).catch(() => {});
  };
  await Promise.all(Array.from({ length: 6 }, next));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(await missing(cache, BUILD.shell));
      // An installed app gets the new pages before the old ones go, so it is never left without.
      if ((await cache.match(KEEP)) && !navigator.connection?.saveData) await keepPages(cache);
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
      const current = new Set([HOME, KEEP, ...BUILD.all]);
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
      await cache.put(KEEP, new Response());
      await keepPages(cache);
    })()
  );
});

const kept = (url) => caches.match(url, { cacheName: CACHE }).catch(() => undefined);
// Never holds up or breaks the answer: storage may be full or switched off.
const keep = (event, url, response) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.put(url, response))
      .catch(() => {})
  );

async function openPage(event) {
  try {
    const response = (await event.preloadResponse) || (await fetch(event.request));
    // Only the bare page. A sign-in return carries ?code=…, which a stored response remembers.
    if (response.ok && !response.redirected && !new URL(event.request.url).search)
      keep(event, HOME, response.clone());
    return response;
  } catch (error) {
    const page = await kept(HOME);
    if (page) return page;
    throw error;
  }
}

async function openFile(event) {
  const { url } = event.request;
  const file = await kept(url);
  if (file) return file;
  const response = await fetch(event.request);
  if (response.status === 200 && !/text\/html/.test(response.headers.get('content-type') ?? ''))
    keep(event, url, response.clone());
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
    event.respondWith(openFile(event));
});
