// The service worker, emitted as /sw.js by the plugin in vite.config.js, which fills in BUILD.
//
// It only ever keeps the site's own built files. Member data, sign-in and every other site
// (Supabase, Google, Cloudinary, Drive) go straight to the network and are never stored.
//
// Each build has its own cache, filled before that build takes over: its page and its files always
// belong together. The page itself is fetched fresh, so a deploy shows at once; the kept copy is
// only for a phone with no connection.
const BUILD = __BUILD__; // { id, shell: files the home page needs, pages: code for the student pages, all: every built file }
const PREFIX = 'sundarbans-build-';
const CACHE = PREFIX + BUILD.id;
const APP = 'sundarbans-app'; // exists once the installed app has opened on this phone
const HOME = '/';

// Some hosts answer a missing file with a web page, which must never be kept as code.
const usable = (response) =>
  response.status === 200 &&
  !response.redirected &&
  !/text\/html/.test(response.headers.get('content-type') ?? '');

// Puts the files in this build's cache, a few at a time so the page being read is not crowded out.
// A file the last build also had is copied, not downloaded again.
async function keepAll(urls) {
  const cache = await caches.open(CACHE);
  const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
  const left = urls.filter((url) => !have.has(url));
  const next = async () => {
    while (left.length) {
      const url = left.shift();
      const same = await caches.match(url);
      const file = same ?? (await fetch(url));
      if (!usable(file)) throw new Error(`Did not get ${url}`);
      await cache.put(url, file);
    }
  };
  await Promise.all(Array.from({ length: 6 }, next));
}

async function prepare() {
  await keepAll(BUILD.shell);
  // An installed app needs all its new pages first. If one fails, the old build stays in charge,
  // complete, and the browser tries again later.
  if ((await caches.has(APP)) && !navigator.connection?.saveData) await keepAll(BUILD.pages);
  const page = await fetch(HOME, { cache: 'reload' });
  if (!page.ok || !(await page.clone().text()).includes(BUILD.shell[0]))
    throw new Error('The page is from another build');
  await (await caches.open(CACHE)).put(HOME, page);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    prepare().then(
      () => self.skipWaiting(),
      async (error) => {
        await caches.delete(CACHE);
        throw error;
      }
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // The build just before this one stays, for tabs still open on it.
      const older = (await caches.keys()).filter((n) => n.startsWith(PREFIX) && n !== CACHE);
      await Promise.all(older.slice(0, -1).map((name) => caches.delete(name)));
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })()
  );
});

// The installed app asks for every student page, so all of them open without a connection. A
// browser visitor never pays for that download. What fails is tried again the next time it opens.
self.addEventListener('message', (event) => {
  if (event.data !== 'keep-pages') return;
  event.waitUntil(
    caches
      .open(APP)
      .then(() => keepAll(BUILD.pages))
      .catch(() => {})
  );
});

async function openPage(event) {
  const kept = () => caches.match(HOME, { cacheName: CACHE }).catch(() => undefined);
  try {
    const response = (await event.preloadResponse) || (await fetch(event.request));
    return response.status >= 500 ? ((await kept()) ?? response) : response;
  } catch (error) {
    const page = await kept();
    if (page) return page;
    throw error;
  }
}

async function openFile(event, path) {
  const file = await caches.match(path).catch(() => undefined);
  if (file) return file;
  const response = await fetch(event.request);
  // Never holds up or breaks the answer: storage may be full or switched off.
  if (usable(response) && BUILD.all.includes(path)) {
    const copy = response.clone();
    event.waitUntil(
      caches
        .open(CACHE)
        .then((cache) => cache.put(path, copy))
        .catch(() => {})
    );
  }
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
  if (/^\/assets\/[^/]+$/.test(url.pathname) && !url.search && !request.headers.has('range'))
    event.respondWith(openFile(event, url.pathname));
});
