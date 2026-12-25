import { test, expect } from '@playwright/test';
import { mockSupabase } from './supabase-mock.js';

const data = {
  list_lounge_events: [],
  list_lounge_forms: [],
  list_my_notices: [],
  list_my_certificates: [],
  list_public_past_events: [],
};
const profile = { preferred_name: 'Riya Sen', tour_seen_at: '2026-10-09T12:00:00Z' };

async function visit(page, time) {
  await page.clock.install({ time: new Date(time) });
  await mockSupabase(page, { data, profile });
  await page.goto('/#/lounge');
}

test('the New Year gift waits on the boat until 2027', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '2026-12-30T12:00:00+05:30');
  const gift = page.getByRole('button', { name: 'A gift on the boat for Riya: open in 2027' });
  await gift.click();
  await expect(page.getByRole('status').filter({ hasText: 'Not yet! 2 days to go' })).toHaveCount(
    1
  );
  await expect(page.locator('.home.xmas')).toHaveCount(0);
});

test('the gift opens by itself once, on the first visit of the new year', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '2027-01-02T12:00:00+05:30');
  const greeting = page.getByRole('status').filter({ hasText: 'Happy New Year 2027, Riya' });
  await expect(greeting).toHaveCount(1, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.home')).not.toHaveAttribute('data-ny');

  await page.reload();
  const again = page.getByRole('button', { name: 'See your New Year greeting again' });
  await expect(again).toBeVisible();
  await page.clock.runFor(8000);
  await expect(greeting).toHaveCount(0);
  await again.click();
  await expect(greeting).toHaveCount(1);
});

test('Christmas ends on the 27th and the New Year scene runs until 15 January', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const gift = page.locator('.ny-gift');
  await visit(page, '2026-12-27T23:00:00+05:30');
  await expect(page.locator('.home.xmas')).toHaveCount(1);
  for (const [day, shown] of [
    ['2026-12-28T00:30:00+05:30', 1],
    ['2027-01-15T23:00:00+05:30', 1],
    ['2027-01-16T00:30:00+05:30', 0],
  ]) {
    await page.clock.setSystemTime(new Date(day));
    await page.reload();
    await expect(page.locator('.home')).toBeVisible();
    await expect(gift).toHaveCount(shown);
    await expect(page.locator('.home.xmas')).toHaveCount(0);
  }
});

test('turning the Lounge to night sets off fireworks, and so does a tap on the night sky', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('sundarbans-theme', 'light'));
  await visit(page, '2026-12-30T12:00:00+05:30');
  const fireworks = page.locator('.nn');
  await expect(fireworks).toHaveCount(1);
  await expect(page.locator('.home')).not.toHaveClass(/intro/, { timeout: 15_000 });
  const tapSky = () => page.locator('.hero').click({ position: { x: 90, y: 70 } });
  await tapSky();
  await expect(fireworks).toBeHidden();
  await page.getByRole('button', { name: 'Switch to night' }).first().click();
  await expect(fireworks).toBeVisible({ timeout: 10_000 });
  await expect(fireworks).toBeHidden({ timeout: 25_000 });
  await tapSky();
  await expect(fireworks).toBeVisible();
});
