// The Home page's one next-event notice: the soonest event, with PAN BS first only on a shared day.
// Supabase is mocked.
import { test, expect } from '@playwright/test';
import { mockSupabase } from './supabase-mock.js';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
});

const event = (n, name, starts_at, more = {}) => ({
  id: `e8000000-0000-4000-8000-00000000000${n}`,
  name,
  starts_at,
  ends_at: new Date(Date.parse(starts_at) + 36e5).toISOString(),
  is_public: true,
  panbs: false,
  registers: false,
  stage: 'upcoming',
  ...more,
});
const PANBS = { panbs: true, registers: true };
const house = event(1, 'House game night', '2026-12-26T14:00:00Z');

async function openHome(page, rows) {
  await mockSupabase(page, { signedIn: false, data: { list_public_events: rows } });
  await page.goto('/#/');
}

for (const [size, width, notice] of [
  ['desktop', 1280, '.pat-wrap'],
  ['phone', 390, '.invite'],
]) {
  test(`${size}: a house event today beats a PAN BS session in two days`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openHome(page, [event(2, 'PAN BS talk', '2026-12-28T13:30:00Z', PANBS), house]);
    await expect(page.locator(notice)).toContainText('House game night');
    await expect(page.locator(notice)).toContainText('Today');
  });
}

test('a PAN BS session leads when it starts on the same IST day', async ({ page }) => {
  // 18:00Z is 11:30 PM IST, still the 26th.
  await openHome(page, [event(2, 'PAN BS talk', '2026-12-26T18:00:00Z', PANBS), house]);
  await expect(page.locator('.pat-wrap')).toContainText('PAN BS talk');
});

test('the day is counted in IST, not UTC', async ({ page }) => {
  // 19:00Z on the 26th is 12:30 AM IST on the 27th.
  await openHome(page, [event(2, 'PAN BS talk', '2026-12-26T19:00:00Z', PANBS), house]);
  await expect(page.locator('.pat-wrap')).toContainText('House game night');
});

test('a PAN BS session offers Join from 10 minutes before, even to a registered guest', async ({
  page,
}) => {
  const talk = event(2, 'PAN BS talk', '2026-12-26T12:10:00Z', PANBS);
  await page.addInitScript(
    (id) => localStorage.setItem('sundarbans-panbs-registered', JSON.stringify([id])),
    talk.id
  );
  await openHome(page, [talk, house]);
  await expect(page.locator('.pat-wrap')).toContainText('PAN BS talk');
  await expect(page.locator('.pat-wrap')).toContainText('Join now');
});

test('a PAN BS session still says Register 11 minutes before', async ({ page }) => {
  await openHome(page, [event(2, 'PAN BS talk', '2026-12-26T12:11:00Z', PANBS)]);
  await expect(page.locator('.pat-wrap')).toContainText('Register');
  await expect(page.locator('.pat-wrap')).not.toContainText('Join now');
});

test('a live event still beats a PAN BS session the same day', async ({ page }) => {
  await openHome(page, [
    event(2, 'PAN BS talk', '2026-12-26T14:00:00Z', PANBS),
    event(3, 'Live quiz', '2026-12-26T11:30:00Z', { stage: 'live' }),
  ]);
  await expect(page.locator('.pat-wrap')).toContainText('Live quiz');
});
