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
  await visit(page, '2027-01-05T12:00:00+05:30', { still: false });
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

test('the gift covers nothing on Home, at any width', async ({ page }) => {
  await visit(page, '2026-12-31T21:00:00+05:30', {
    data: { list_public_events: [EVENT] },
  });
  await expect(page.locator('.pat-wrap')).toContainText('Unwind and Unfold');
  for (const [width, height] of [
    [320, 640],
    [390, 664],
    [760, 900],
    [761, 900],
    [1021, 700],
    [1366, 650],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(gift(page)).toBeVisible();
    const covered = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const g = box(document.querySelector('.house-gift .hit'));
      const out = g.left < 0 ? ['screen edge'] : [];
      const rest =
        'header a, header button, .seal, h1 .w, .cartouche, .invite, .pat-wrap, .pat .boat-art';
      for (const el of document.querySelectorAll(rest)) {
        const r = box(el);
        const over =
          r.width && r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top;
        if (over) out.push(el.className || el.textContent);
      }
      return out;
    });
    expect(covered, `${width}x${height}`).toEqual([]);
  }
});
