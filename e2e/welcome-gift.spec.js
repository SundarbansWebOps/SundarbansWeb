import { test, expect } from '@playwright/test';
import { mockSupabase } from './supabase-mock.js';

const letter = {
  id: '92000000-0000-4000-8000-000000000001',
  name: 'Riya Sen',
  team: 'Public Relations Team',
  role: 'Co-head',
  letter: 'Thanks for stopping by the Lounge to read this.',
  signed_name: 'Asha Rao',
  signed_role: 'Web Admin, Sundarbans House',
  opened_at: null,
};
/* One sealed letter that stays opened once it has been opened, like the real row. */
function gifts() {
  const gift = { ...letter };
  return {
    list_my_welcome_gifts: () => [gift],
    open_my_welcome_gift: () => (gift.opened_at ??= new Date().toISOString()),
  };
}
const opened = (calls) =>
  calls.filter((c) => c.path === '/rest/v1/rpc/open_my_welcome_gift').map((c) => c.body);
const box = (page) => page.getByRole('button', { name: /Riya Sen.*Tap to open/ });
const words = (page) => page.getByRole('heading', { name: 'Welcome, Riya Sen' });

test('the mail link opens the gift, one tap plays it to the letter, and it opens only once', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const calls = await mockSupabase(page, { data: gifts() });
  await page.goto('/#/lounge?room=gift');
  await box(page).click();
  await expect(page.locator('.wg.opening')).toBeVisible();
  await expect(page.locator('.wg.open')).toBeVisible({ timeout: 12000 });
  await expect(words(page)).toBeFocused();
  await expect(page.getByText(letter.letter)).toBeVisible();
  await expect(page.getByText('Co-head', { exact: true })).toBeVisible();
  expect(opened(calls)).toEqual([JSON.stringify({ p_id: letter.id })]);

  await page.getByRole('button', { name: 'Go to the Lounge' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/lounge$/);

  // It does not come back by itself, and stays in the profile, already open.
  await page.reload();
  await expect(page.locator('.home')).toBeVisible();
  await page.waitForTimeout(2200);
  await expect(page.locator('.wg')).toHaveCount(0);
  await page.getByRole('button', { name: /^Your profile/ }).click();
  await page.getByRole('button', { name: 'Your letter' }).click();
  await expect(words(page)).toBeVisible();
  expect(opened(calls)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('a sealed gift comes up by itself, a second tap skips, and Back closes it', async ({
  page,
}) => {
  await mockSupabase(page, { data: gifts() });
  await page.goto('/#/lounge');
  await box(page).click();
  await page.locator('.wg.opening').click({ position: { x: 5, y: 200 } });
  await expect(words(page)).toBeFocused({ timeout: 1500 });
  await page.goBack();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/lounge$/);
  await expect(page.locator('.home')).toBeVisible();
});

test('reduced motion goes straight to the letter', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockSupabase(page, { data: gifts() });
  await page.goto('/#/lounge?room=gift');
  await box(page).click();
  await expect(words(page)).toBeFocused({ timeout: 1000 });
  await expect(page.getByRole('button', { name: 'Open again' })).toHaveCount(0);
});

test('the mail link still opens the gift after signing in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockSupabase(page, { signedIn: false, data: gifts() });
  await page.goto('/#/lounge?room=gift');
  await page.getByRole('button', { name: /Google/ }).click();
  await expect(box(page)).toBeVisible({ timeout: 15000 });
});

test('an account without a letter is told which address it is on', async ({ page }) => {
  const calls = await mockSupabase(page);
  await page.goto('/#/lounge?room=gift');
  await expect(page.getByRole('heading', { name: 'No letter on this account' })).toBeVisible();
  await expect(page.locator('.wg-none b')).toHaveText(/@/);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(opened(calls)).toEqual([]);
});

test('the letter fits a small phone and scrolls to its buttons', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockSupabase(page, { data: gifts() });
  await page.goto('/#/lounge?room=gift');
  await box(page).click();
  const go = page.getByRole('button', { name: 'Go to the Lounge' });
  await go.scrollIntoViewIfNeeded();
  await expect(go).toBeInViewport();
  expect(await page.locator('.wg-card').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true
  );
});
