// The letter to every member (src/data/house-letter.js). Its own words are not checked here, so
// changing them never breaks a test; its dates are those of the New Year letter.
import { test, expect } from '@playwright/test';
import { mockSupabase } from './supabase-mock.js';

const profile = { preferred_name: 'Riya Sen', tour_seen_at: '2026-10-09T12:00:00Z' };
const personal = {
  id: '92000000-0000-4000-8000-000000000001',
  name: 'Riya Sen',
  team: 'Public Relations Team',
  role: 'Member',
  letter: 'Glad you are here.',
  signed_name: 'Asha Rao',
  signed_role: 'Web Admin',
  opened_at: null,
};

async function visit(page, time, data = {}) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date(time) });
  await mockSupabase(page, { data, profile, houseLetter: true });
  await page.goto('/#/lounge');
}
const box = (page) => page.getByRole('button', { name: /For Riya\s*Tap to open/ });
const heading = (page) => page.getByRole('heading', { name: 'Happy New Year, Riya' });
const greeting = (page) =>
  page.getByRole('status').filter({ hasText: 'Happy New Year 2027, Riya' });
const profileMenu = (page) => page.getByRole('button', { name: /^Your profile/ });
const inMenu = (page) => page.getByRole('button', { name: 'New Year letter' });

test('the letter comes after the New Year greeting, once, and stays in the profile', async ({
  page,
}) => {
  await visit(page, '2027-01-01T00:05:00+05:30');
  await expect(greeting(page)).toHaveCount(1, { timeout: 15_000 });
  // The greeting stays until it is closed: no letter over it, however long that takes.
  await page.clock.runFor(8000);
  await expect(box(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Close' }).click();
  await box(page).click();
  await expect(heading(page)).toBeFocused();
  await expect(page.locator('.wg-role')).toHaveCount(0);
  await page.getByRole('button', { name: 'Go to the Lounge' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByRole('button', { name: 'See your New Year greeting again' })
  ).toBeVisible();
  await page.clock.runFor(8000);
  await expect(page.locator('.wg')).toHaveCount(0);
  await profileMenu(page).click();
  await inMenu(page).click();
  await expect(heading(page)).toBeVisible();
});

test('opening the New Year gift early does not bring the letter before midnight', async ({
  page,
}) => {
  await visit(page, '2026-12-31T21:00:00+05:30');
  await page.getByRole('button', { name: 'Open your New Year gift early' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.clock.runFor(10_000);
  await expect(page.locator('.wg')).toHaveCount(0);
  await profileMenu(page).click();
  await expect(page.getByRole('button', { name: 'My certificates' })).toBeVisible();
  await expect(inMenu(page)).toHaveCount(0);
});

test('left closed it comes back on the next visit, until the end of 15 January', async ({
  page,
}) => {
  await visit(page, '2027-01-15T23:30:00+05:30');
  await expect(greeting(page)).toHaveCount(1, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(box(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.reload();
  await expect(box(page)).toBeVisible();

  await page.clock.setSystemTime(new Date('2027-01-16T00:00:30+05:30'));
  await page.reload();
  await expect(page.locator('.home')).toBeVisible();
  await page.clock.runFor(10_000);
  await expect(page.locator('.wg')).toHaveCount(0);
  await profileMenu(page).click();
  await expect(page.getByRole('button', { name: 'My certificates' })).toBeVisible();
  await expect(inMenu(page)).toHaveCount(0);
});

test('a personal letter comes first, and opening one leaves the other sealed', async ({ page }) => {
  const gift = { ...personal };
  const calls = [];
  await visit(page, '2027-01-02T12:00:00+05:30', {
    list_my_welcome_gifts: () => [gift],
    open_my_welcome_gift: (body) => {
      calls.push(body);
      return (gift.opened_at ??= new Date().toISOString());
    },
  });
  await page.getByRole('button', { name: /Riya Sen\s*Tap to open/ }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Riya Sen' })).toBeVisible();
  await page.getByRole('button', { name: 'Go to the Lounge' }).click();
  await expect(greeting(page)).toHaveCount(1, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Close' }).click();
  await box(page).click();
  await expect(heading(page)).toBeVisible();
  expect(calls).toHaveLength(1);
});
