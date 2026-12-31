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

test('from 8 PM on the 31st the gift opens in advance, then waits again for midnight', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '2026-12-31T19:59:30+05:30');
  const early = page.getByRole('button', { name: 'Open your New Year gift early' });
  const send = page.getByRole('button', { name: 'Send to a friend' });
  await expect(
    page.getByRole('timer', { name: '4 hours 1 minutes to 2027 in India' })
  ).toBeVisible();
  await expect(early).toHaveCount(0);
  await expect(send).toHaveCount(0);

  await page.clock.runFor(31_000);
  await early.click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Happy New Year in advance, Riya' })
  ).toHaveCount(1);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(early).toBeVisible();
  await expect(send).toBeVisible();
});

test('at midnight the gift opens by itself, even after it was opened in advance', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '2026-12-31T23:59:00+05:30');
  await page.getByRole('button', { name: 'Open your New Year gift early' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.clock.fastForward('00:40');
  await page.clock.runFor(12_000);
  await expect(page.locator('.nc-big')).toBeVisible();
  await page.clock.runFor(12_000);
  await expect(
    page.getByRole('status').filter({ hasText: 'Happy New Year 2027, Riya' })
  ).toHaveCount(1);
});

test('a gift is sent as a link signed with the name of the member', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '2026-12-31T21:00:00+05:30');
  await page.getByRole('button', { name: 'Send to a friend' }).click();
  await expect(page.getByText('Riya Sen wishes you a Happy New Year in advance')).toBeVisible();
  const href = await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href');
  expect(new URL(href).searchParams.get('text')).toContain('/gift?from=Riya+Sen');
});

test('a shared gift opens for someone who is not signed in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2027-01-01T09:00:00+05:30') });
  await mockSupabase(page, { signedIn: false });
  await page.goto('/gift?from=Riya+Sen');
  await expect(
    page.getByRole('heading', { name: 'Riya Sen sent you a New Year gift' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Open your gift' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Happy New Year 2027, from Riya' })
  ).toHaveCount(1);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(
    page.getByRole('heading', { name: 'Riya Sen wishes you a Happy New Year 2027' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Send one to a friend' }).click();
  const whatsapp = page.getByRole('link', { name: 'Send on WhatsApp' });
  await whatsapp.click();
  await expect(page.getByText('Add your name so they know it’s you.')).toBeVisible();
  await page.getByLabel('Your name').fill('Aman');
  expect(new URL(await whatsapp.getAttribute('href')).searchParams.get('text')).toContain(
    '/gift?from=Aman'
  );
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'visit our site' }).click();
  await expect(page.locator('html')).not.toHaveClass(/lounge-active/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('midnight is not missed while the member is on Events', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '2026-12-31T23:50:00+05:30');
  await expect(page.getByRole('button', { name: 'Open your New Year gift early' })).toBeVisible();
  await page.getByRole('link', { name: 'Events' }).first().click();
  await expect(page.locator('.home')).toHaveCount(0);
  await page.clock.fastForward('15:00');
  await page.getByRole('link', { name: 'Home' }).first().click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Happy New Year 2027, Riya' })
  ).toHaveCount(1, { timeout: 12_000 });
});
