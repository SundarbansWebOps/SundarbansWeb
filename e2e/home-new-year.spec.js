import { test, expect } from '@playwright/test';
import { mockSupabase } from './supabase-mock.js';

const EVENT = {
  id: 'e8000000-0000-4000-8000-000000000001',
  name: 'Unwind and Unfold: The Year-End Soirée',
  starts_at: '2027-01-02T19:00:00+05:30',
  ends_at: '2027-01-02T20:00:00+05:30',
  is_public: true,
  panbs: false,
  registers: false,
  stage: 'upcoming',
};

async function visit(page, time, { url = '/#/', data = {}, still = true } = {}) {
  if (still) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date(time) });
  await mockSupabase(page, { signedIn: false, data });
  await page.goto(url);
}
const gift = (page) => page.locator('.house-gift button');
const said = (page, text) => page.getByRole('status').filter({ hasText: text });

test('the gift hangs on Home from 28 December to 15 January, and costs nothing outside it', async ({
  page,
}) => {
  const code = [];
  page.on('request', (r) => /HomeGift|gift-(box|lid)/.test(r.url()) && code.push(r.url()));
  await visit(page, '2026-12-27T23:00:00+05:30');
  for (const [day, shown] of [
    ['2026-12-27T23:00:00+05:30', 0],
    ['2026-12-28T00:30:00+05:30', 1],
    ['2027-01-15T23:00:00+05:30', 1],
    ['2027-01-16T00:30:00+05:30', 0],
  ]) {
    await page.clock.setSystemTime(new Date(day));
    code.length = 0;
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#pat-title')).toBeVisible();
    await expect(gift(page)).toHaveCount(shown);
    expect(code.length > 0).toBe(!!shown);
  }
});

test('a page left open takes the gift down after the last night', async ({ page }) => {
  await visit(page, '2027-01-15T23:58:00+05:30');
  await expect(gift(page)).toBeVisible();
  await page.clock.fastForward('03:10');
  await expect(gift(page)).toHaveCount(0);
});

test('before 8 PM on the 31st a tap says when it opens; from 8 PM it opens in advance', async ({
  page,
}) => {
  await visit(page, '2026-12-31T19:59:30+05:30');
  await expect(gift(page)).toContainText(/2027 in 4:00:\d\d/);
  await gift(page).click();
  await expect(said(page, 'Not yet! It opens at 8 PM')).toHaveCount(1);
  await expect(page).toHaveURL(/#\/$/);

  await page.clock.runFor(31_000);
  await expect(gift(page)).toContainText('Open your gift early');
  await gift(page).click();
  await expect(said(page, 'Happy New Year in advance, from Sundarbans')).toHaveCount(1);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('link', { name: 'visit our site' }).click();
  // The real one is still to come.
  await expect(gift(page)).toContainText('Open your gift early');
});

test('at midnight Home counts down and stays put: the gift waits for a tap', async ({ page }) => {
  await visit(page, '2026-12-31T23:59:40+05:30');
  await expect(gift(page)).toContainText('2027 in 0:00:');
  await page.clock.runFor(13_000);
  await expect(page.locator('.house-gift .big')).toHaveText(/^\d$/);
  await page.clock.runFor(12_000);
  await expect(gift(page)).toContainText('Happy New Year!');
  await expect(gift(page)).toContainText('Open your gift');
  await expect(page).toHaveURL(/#\/$/);
});

test('in the new year one tap opens it, and afterwards it can be seen again', async ({ page }) => {
  await visit(page, '2027-01-05T12:00:00+05:30');
  await page.getByRole('button', { name: /^Open your gift: / }).click();
  await expect(said(page, 'Happy New Year 2027, from Sundarbans')).toHaveCount(1);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(
    page.getByRole('heading', { name: 'Sundarbans House wishes you a Happy New Year 2027' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send one to a friend' })).toBeVisible();

  await page.getByRole('link', { name: 'visit our site' }).click();
  await expect(gift(page)).toContainText('See it again');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(gift(page)).toContainText('See it again');
  // A member's own gift in the Lounge is not used up by this one.
  expect(await page.evaluate(() => localStorage.getItem('lounge-new-year-seen'))).toBeNull();
});

test('with motion the gift lands on the boat and opens by itself', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await visit(page, '2027-01-05T12:00:00+05:30', { still: false });
  await expect(page.locator('.house-gift.deck')).toBeVisible();
  await gift(page).click({ timeout: 15_000 });
  await expect(page.locator('.home')).toHaveAttribute('data-ny', 'dark', { timeout: 15_000 });
  await expect(page.locator('html')).not.toHaveAttribute('data-sail');
  await expect(page.locator('.gr-foot')).toBeHidden();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('.gr-foot h1')).toBeVisible({ timeout: 15_000 });
});

test('a gift shared as a link still waits for its own tap', async ({ page }) => {
  await visit(page, '2027-01-05T12:00:00+05:30', { url: '/gift?from=Riya+Sen' });
  await expect(
    page.getByRole('heading', { name: 'Riya Sen sent you a New Year gift' })
  ).toBeVisible();
  await page.clock.runFor(5000);
  await expect(said(page, 'Happy New Year')).toHaveCount(0);
});

const EVENTS = { data: { list_public_events: [EVENT] } };

test('on a desktop the gift stands on the boat, on phones and short windows it hangs from the rod', async ({
  page,
}) => {
  await visit(page, '2026-12-31T21:00:00+05:30', EVENTS);
  await expect(page.locator('.pat-wrap')).toContainText('Unwind and Unfold');
  for (const [width, height, place] of [
    [1920, 1080, 'deck'],
    [1440, 900, 'deck'],
    [1366, 650, 'deck'],
    [1366, 600, 'hung'],
    [1366, 650, 'deck'],
    [820, 1100, 'hung'],
    [390, 844, 'hung'],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.house-gift'), `${width}x${height}`).toHaveClass(
      new RegExp(`\\b${place}\\b`)
    );
    if (place !== 'deck') continue;
    // Between the boatman and the prow, its base inside the hull.
    const off = () =>
      page.evaluate(() => {
        const boat = document.querySelector('.pat .boat').getBoundingClientRect();
        const g = document.querySelector('.house-gift .gift').getBoundingClientRect();
        const x = (g.left + g.width / 2 - boat.left) / boat.width;
        const y = (g.bottom - boat.top) / boat.height;
        return Math.max(Math.abs(x - 0.725), Math.abs(y - 0.725));
      });
    await expect.poll(off, { message: `${width}x${height}` }).toBeLessThan(0.01);
  }
});

for (const [when, time, midnight] of [
  ['with its tag', '2026-12-31T21:00:00+05:30', false],
  ['at midnight', '2026-12-31T23:59:40+05:30', true],
])
  test(`the gift covers nothing on Home at any width, ${when}`, async ({ page }) => {
    await visit(page, time, EVENTS);
    await expect(page.locator('.pat-wrap')).toContainText('Unwind and Unfold');
    await expect(gift(page)).toBeVisible();
    if (midnight) {
      await page.clock.pauseAt(new Date('2026-12-31T23:59:58+05:30'));
      await page.clock.runFor(2500);
      await expect(page.locator('.house-gift .big')).toHaveText('2027');
    }
    for (const [width, height] of [
      [320, 640],
      [390, 664],
      [760, 900],
      [761, 900],
      [1021, 700],
      [1280, 720],
      [1366, 600],
      [1366, 650],
      [1440, 900],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await page.clock.runFor(100); // the gift finds its place again
      const covered = await page.evaluate(() => {
        const box = (el) => el.getBoundingClientRect();
        const out = [];
        const parts = document.querySelectorAll('.house-gift :is(.gift, .tag, .big)');
        const rest =
          'header a, header button, .seal, h1 .w, .cartouche, .line, .invite, .pat-wrap, .bank, .roll.end';
        for (const part of parts) {
          const g = box(part);
          if (g.left < 0) out.push(`${part.className} off the edge`);
          for (const el of document.querySelectorAll(rest)) {
            const r = box(el);
            const over =
              r.width &&
              r.left < g.right &&
              r.right > g.left &&
              r.top < g.bottom &&
              r.bottom > g.top;
            if (over) out.push(`${part.className} over ${el.className || el.textContent}`);
          }
        }
        return out;
      });
      expect(covered, `${width}x${height}`).toEqual([]);
    }
  });
