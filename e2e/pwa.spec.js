// The site as an installed app: manifest and icons, opening with no connection, what the service
// worker may and may not keep, and the Install app button on Android and iPhone.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { test, expect } from '@playwright/test';
import { mockSupabase } from './supabase-mock.js';

test.use({ serviceWorkers: 'allow' });

const BASE = 'http://127.0.0.1:4173';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';

// Every file kept, whichever build's cache it is in.
const keptPaths = (page) =>
  page.evaluate(async () => {
    const kept = [];
    for (const name of await caches.keys())
      for (const r of await (await caches.open(name)).keys())
        kept.push(r.url.replace(location.origin, ''));
    return kept;
  });
const controlled = (page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
// The files the worker promises an installed app.
const studentPages = (page) =>
  page.evaluate(async () => {
    const source = await (await fetch('/sw.js')).text();
    return JSON.parse(source.match(/const BUILD = (\{.*?\});/)[1]).pages;
  });
// Opened from its icon instead of in a browser tab.
const asApp = (page, saveData = false) =>
  page.addInitScript((save) => {
    const real = window.matchMedia;
    window.matchMedia = (query) =>
      query === '(display-mode: standalone)' ? { matches: true } : real.call(window, query);
    if (save)
      Object.defineProperty(Object.getPrototypeOf(navigator), 'connection', {
        get: () => ({ saveData: true }),
      });
  }, saveData);
const askInstall = (page) =>
  page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = async () => {
      window.prompted = (window.prompted ?? 0) + 1;
    };
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });

test('the manifest names the app and its icons are the sizes it says', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ short_name: 'Sundarbans', display: 'standalone', scope: '/' });
  // Android paints the strip under an installed app in theme_color, whatever theme the site is in.
  // Without one it follows the phone; the page's own theme-color still colours the top bar.
  expect(manifest).not.toHaveProperty('theme_color');
  expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  for (const icon of manifest.icons) {
    const png = await (await request.get(icon.src)).body();
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
  }
  expect(readFileSync(new URL('../index.html', import.meta.url), 'utf8')).toContain(
    'rel="manifest"'
  );
});

test('an installed app opens every student page with no connection', async ({ page, context }) => {
  await openApp(page, '/');
  await context.setOffline(true);
  for (const [path, title] of [
    ['/resources', null],
    ['/events', 'Events'],
    ['/house', null],
    ['/teams', 'Teams'],
    ['/teams/legacy', null],
    ['/grade', 'Grade Calculator'],
    ['/help', 'Write to the House'],
    ['/verify-certificate', 'Verify a certificate'],
    ['/login', null],
  ]) {
    await page.goto(`/#${path}`);
    await page.reload();
    await expect(page.locator('main'), path).toBeVisible();
    if (path === '/events') await expect(page.getByRole('alert')).toContainText('No connection.');
    if (title) await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  }
});

test('on Data Saver the app still opens on its home page offline', async ({ page, context }) => {
  await asApp(page, true);
  await page.goto('/');
  await controlled(page);
  expect((await keptPaths(page)).some((p) => p.startsWith('/assets/TeamsPage'))).toBe(false);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('main h1').first()).toBeVisible();
});

// The built site on its own port. After deploy(n) every script and stylesheet has a new name and
// the old names are gone, as on the real host. `broken` files answer 503.
async function builds() {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  let build = 1;
  let broken = null;
  let answer = 503;
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    const type = TYPES[extname(path === '/' ? '/index.html' : path)];
    if (broken?.test(path))
      return res.writeHead(answer, { 'content-type': 'text/html' }).end('<p>Not here</p>');
    try {
      const of = Number(path.match(/_v(\d)\./)?.[1] ?? 1);
      if (path.startsWith('/assets/') && type && of !== build) throw new Error('not in this build');
      const file = path === '/' ? '/index.html' : path.replace(/_v\d\./, '.');
      let body = readFileSync(new URL(`../dist${file}`, import.meta.url));
      if (type && build > 1)
        body = body.toString().replace(/(-[\w-]{8})\.(js|css)\b/g, `$1_v${build}.$2`);
      // Its caches are named after the build, like the real one's.
      if (path === '/sw.js') body = body.toString().replace(/"id":"/, `"id":"${build}`);
      res.writeHead(200, { 'content-type': type ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    deploy: (n, failing = null, status = 503) => {
      answer = status;
      build = n;
      broken = failing;
    },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
const site = test.extend({
  site: async ({}, use) => {
    const it = await builds();
    await use(it);
    it.close();
  },
});
// Looks for build n, and says how its worker ended: 'activated', or 'redundant' if it failed. The
// browser also looks by itself after a page load, so it may be under way or done already.
const update = (page, n) =>
  page.evaluate(async (build) => {
    const registration = await navigator.serviceWorker.ready;
    for (;;) {
      const worker = registration.installing ?? registration.waiting;
      if (worker)
        return new Promise((resolve) => {
          const check = () => /activated|redundant/.test(worker.state) && resolve(worker.state);
          worker.addEventListener('statechange', check);
          check();
        });
      const kept = (await caches.keys()).some((k) => k.startsWith(`sundarbans-build-${build}`));
      if (kept && registration.active.state === 'activated') return 'activated';
      await registration.update().catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }, n);
const teamsKept = async (page) =>
  (await keptPaths(page)).filter((p) => /\/TeamsPage-.*\.js$/.test(p));
const council = (page) => page.getByRole('button', { name: /Lower House Council/ });

// The installed app, with every page of build 1 on the phone.
async function openApp(page, url) {
  await asApp(page);
  await page.goto(url);
  await controlled(page);
  const pages = await studentPages(page);
  await expect
    .poll(
      async () => {
        const kept = new Set(await keptPaths(page));
        return pages.filter((p) => !kept.has(p)).length;
      },
      { timeout: 20_000 }
    )
    .toBe(0);
}

site(
  'a deploy gives an installed app every new page before it takes over',
  async ({ page, context, site }) => {
    await openApp(page, site.url);
    site.deploy(2);
    expect(await update(page, 2)).toBe('activated');
    // Straight away, with nothing left to fetch.
    await context.setOffline(true);
    expect((await teamsKept(page)).some((p) => p.includes('_v2.'))).toBe(true);
    // The screen still open is build 1's; it can move on too.
    await page.getByRole('link', { name: 'Teams' }).first().click();
    await expect(council(page)).toBeVisible();
    await page.reload();
    await expect(council(page)).toBeVisible();
    // The build before last is dropped.
    await context.setOffline(false);
    site.deploy(3);
    expect(await update(page, 3)).toBe('activated');
    await expect
      .poll(async () => (await teamsKept(page)).map((p) => p.match(/_v\d/)?.[0]).sort())
      .toEqual(['_v2', '_v3']);
  }
);

site(
  'a deploy that only half downloads leaves the last build working offline',
  async ({ page, context, site }) => {
    await openApp(page, site.url);
    site.deploy(2, /TeamsPage/);
    expect(await update(page, 2)).toBe('redundant');
    // Another page opened meanwhile brings the new build's HTML; it must not replace the kept one.
    const other = await context.newPage();
    await other.goto(site.url);
    await expect(other.locator('main')).toBeVisible();
    await other.close();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('main')).toBeVisible();
    await page.getByRole('link', { name: 'Teams' }).first().click();
    await expect(council(page)).toBeVisible();
    expect((await teamsKept(page)).some((p) => p.includes('_v2.'))).toBe(false);
    await context.setOffline(false);
    // A web page in place of a missing script is not kept as one.
    site.deploy(2, /TeamsPage/, 200);
    expect(await update(page, 2)).toBe('redundant');
    // The host itself is down: the kept page opens instead of an error.
    site.deploy(1, /^\/$/);
    await page.reload();
    await expect(council(page)).toBeVisible();
    site.deploy(2);
    expect(await update(page, 2)).toBe('activated');
  }
);

site(
  'a tab left open across a deploy still opens pages whose files were renamed',
  async ({ browser, site }) => {
    // No service worker: the plain browser tab, whose old files are simply gone.
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.goto(`${site.url}/#/help`);
    await expect(page.locator('main h1').first()).toBeVisible();
    site.deploy(2);
    await page.getByRole('link', { name: 'Teams' }).first().click();
    await expect(council(page)).toBeVisible();
    await expect(page).toHaveURL(/#\/teams$/);
    // Certificates loads inside Admin, not through the router.
    await mockSupabase(page, { as: 'sa' });
    await page.goto('about:blank');
    await page.goto(`${site.url}/#/admin`);
    const section = page.locator('.desk-nav').getByRole('button', { name: 'Certificates' });
    await expect(section).toBeVisible();
    site.deploy(3);
    await section.click();
    await expect(page.getByRole('heading', { name: 'Give certificates' })).toBeVisible();
    // Still broken after the reload: it says so instead of reloading for ever.
    await page.goto('about:blank');
    site.deploy(3, /AdminCertificates/);
    await page.goto(`${site.url}/#/admin?tab=certificates`);
    await expect(page.getByRole('alert')).toContainText('did not load');
    await context.close();
  }
);

test('offline, a page that was never kept says so and leaves the reader where they are', async ({
  page,
  context,
}) => {
  await page.goto('/#/help');
  await controlled(page);
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Teams' }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'You are offline' })).toBeVisible();
  await expect(page).toHaveURL(/#\/help$/);
});

test('only the site’s own files are kept, never member data or a sign-in return', async ({
  page,
  context,
}) => {
  // On the context, so requests are answered here whichever way they leave the browser.
  await mockSupabase(context, { as: 'member' });
  await page.goto('/#/lounge');
  await expect(page.locator('.home, .tour').first()).toBeVisible();
  await controlled(page);
  await page.reload();
  await expect(page.locator('.home, .tour').first()).toBeVisible();
  await page.goto('/?code=secret-code');
  await page.evaluate(async () => {
    const [script] = document.querySelectorAll('script[type=module][src]');
    await fetch(`${script.getAttribute('src')}?code=secret-code`);
  });
  await expect(page.locator('main, .door, .login').first()).toBeAttached();
  const kept = await keptPaths(page);
  expect(kept.length).toBeGreaterThan(2);
  for (const path of kept) expect(path).toMatch(/^\/($|assets\/[^/?]+$)/);
  // A stored response also remembers the address it came from.
  const from = await page.evaluate(async () => {
    const urls = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const r of await cache.keys()) urls.push((await cache.match(r)).url);
    }
    return urls.join(' ');
  });
  expect(from).not.toContain('secret-code');
});

test('Install app shows only when the browser offers it, and opens its prompt', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/help');
  const install = page.getByRole('button', { name: 'Install app' });
  await expect(page.getByRole('link', { name: 'WhatsApp channel' })).toBeVisible();
  await expect(install).toHaveCount(0);
  expect(await askInstall(page)).toBe(true);
  await install.click();
  expect(await page.evaluate(() => window.prompted)).toBe(1);
  await expect(install).toHaveCount(0);
});

test('a member installs from the Lounge profile menu', async ({ page, context }) => {
  await mockSupabase(context, { as: 'member' });
  await page.goto('/#/lounge');
  await expect(page.locator('.home')).toBeVisible();
  await askInstall(page);
  await page.getByRole('button', { name: /Your profile/ }).click();
  await page.getByRole('button', { name: 'Install app' }).click();
  expect(await page.evaluate(() => window.prompted)).toBe(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('an iPhone is shown the Add to Home Screen steps', async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: BASE,
    userAgent: IPHONE,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.goto('/#/help');
  await page.getByRole('button', { name: 'Install app' }).click();
  const steps = page.getByRole('dialog', { name: 'Add Sundarbans to your phone' });
  await expect(steps.getByText('Add to Home Screen')).toBeVisible();
  await page.screenshot({ path: 'test-results/install-iphone.png' });
  await steps.getByRole('button', { name: 'Got it' }).click();
  await expect(steps).toHaveCount(0);
  await context.close();
});
