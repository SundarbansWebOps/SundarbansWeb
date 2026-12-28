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

const keptPaths = (page) =>
  page.evaluate(async () => {
    const cache = await caches.open('sundarbans-v1');
    return (await cache.keys()).map((r) => r.url.replace(location.origin, ''));
  });
const controlled = (page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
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
  await asApp(page);
  await page.goto('/');
  await controlled(page);
  const pages = await page.evaluate(async () => {
    const source = await (await fetch('/sw.js')).text();
    return JSON.parse(source.match(/const BUILD = (\{.*?\});/)[1]).pages;
  });
  await expect
    .poll(
      async () => {
        const kept = new Set(await keptPaths(page));
        return pages.filter((p) => !kept.has(p)).length;
      },
      { timeout: 20_000 }
    )
    .toBe(0);
  await context.setOffline(true);
  for (const [path, title] of [
    ['/resources', null],
    ['/events', 'Events'],
    ['/grade', 'Grade Calculator'],
  ]) {
    await page.goto(`/#${path}`);
    await page.reload();
    await expect(page.locator('main')).toBeVisible();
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

// The built site on its own port. After deploy() every script and stylesheet has a new name and
// the old names are gone, as on the real host.
async function twoBuilds() {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  let deployed = false;
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    const type = TYPES[extname(path === '/' ? '/index.html' : path)];
    try {
      if (path.startsWith('/assets/') && type && path.includes('_v2.') !== deployed)
        throw new Error('not in this build');
      const file = path === '/' ? '/index.html' : path.replace('_v2.', '.');
      let body = readFileSync(new URL(`../dist${file}`, import.meta.url));
      if (type && deployed) body = body.toString().replace(/(-[\w-]{8})\.(js|css)\b/g, '$1_v2.$2');
      res.writeHead(200, { 'content-type': type ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    deploy: () => (deployed = true),
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

test('a deploy gives an installed app the new pages before the old ones go', async ({
  page,
  context,
}) => {
  const site = await twoBuilds();
  const teams = async () =>
    (await keptPaths(page))
      .filter((p) => p.includes('/TeamsPage-'))
      .sort((a, b) => extname(a).localeCompare(extname(b)));
  await asApp(page);
  await page.goto(site.url);
  await controlled(page);
  await expect.poll(teams, { timeout: 20_000 }).toHaveLength(2);
  site.deploy();
  await page.evaluate(async () => {
    const changed = new Promise((resolve) =>
      navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })
    );
    await (await navigator.serviceWorker.ready).update();
    await changed;
  });
  await controlled(page);
  await expect
    .poll(teams, { timeout: 20_000 })
    .toEqual([expect.stringMatching(/_v2\.css$/), expect.stringMatching(/_v2\.js$/)]);
  await context.setOffline(true);
  await page.goto(`${site.url}/#/teams`);
  await page.reload();
  await expect(page.getByRole('button', { name: /Lower House Council/ })).toBeVisible();
  site.close();
});

test('a tab left open across a deploy still opens a page whose files were renamed', async ({
  browser,
}) => {
  // No service worker: the plain browser tab, whose old files are simply gone.
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const site = await twoBuilds();
  await page.goto(`${site.url}/#/help`);
  await expect(page.locator('main h1').first()).toBeVisible();
  site.deploy();
  await page.getByRole('link', { name: 'Teams' }).first().click();
  await expect(page.getByRole('button', { name: /Lower House Council/ })).toBeVisible();
  await expect(page).toHaveURL(/#\/teams$/);
  await context.close();
  site.close();
});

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
  await expect(page.locator('main, .door, .login').first()).toBeAttached();
  const kept = await keptPaths(page);
  expect(kept.length).toBeGreaterThan(2);
  for (const path of kept) expect(path).toMatch(/^\/($|assets\/[^/?]+$)/);
  // A stored response also remembers the address it came from.
  const from = await page.evaluate(async () => {
    const cache = await caches.open('sundarbans-v1');
    const found = await Promise.all((await cache.keys()).map((r) => cache.match(r)));
    return found.map((r) => r.url).join(' ');
  });
  expect(from).not.toContain('secret-code');
});

test('files from an older build are dropped', async ({ page }) => {
  await page.goto('/');
  await controlled(page);
  await page.evaluate(async () => {
    const cache = await caches.open('sundarbans-v1');
    await cache.put('/assets/old-abc123.js', new Response('old'));
    await (await navigator.serviceWorker.ready).unregister();
  });
  await page.goto('/?again=1');
  await controlled(page);
  await expect.poll(() => keptPaths(page)).not.toContain('/assets/old-abc123.js');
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
