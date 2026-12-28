// Admin on a phone: deciding a request returns to the queue, the bottom bar holds one row for every
// role, the header's Search, rows' More menus, folded filters, responses as cards, and Back.
import { test, expect } from '@playwright/test';
import { callTo, mockSupabase, PEOPLE } from './supabase-mock.js';

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

const request = (n, name) => ({
  id: `b0000000-0000-4000-8000-00000000000${n}`,
  type: 'member_profile_update',
  status: 'pending',
  reason: 'New WhatsApp number',
  requested_change: { phone: '+919990000044' },
  target_snapshot: {},
  review_note: null,
  requested_at: `2026-10-0${9 - n}T10:00:00Z`,
  reviewed_at: null,
  requested_by: PEOPLE.rc.id,
  reviewed_by: null,
  target_member_id: PEOPLE.member.id,
  target: { full_name: name, member_code: `99f900000${n}`, region_id: 1 },
  requester: { full_name: 'Arjun Rao' },
});

// The queue is server state: an approved request leaves it.
async function openQueue(page, names) {
  const queue = names.map((name, i) => request(i + 1, name));
  const data = {
    approval_requests: queue,
    approve_request: ({ p_request_id }) => {
      queue.splice(
        queue.findIndex((r) => r.id === p_request_id),
        1
      );
      return null;
    },
  };
  const calls = await mockSupabase(page, { as: 'sa', data });
  calls.queue = queue;
  await page.goto('/#/admin?tab=requests');
  await expect(page.locator('.queue-row')).toHaveCount(names.length);
  return calls;
}
const approve = (page) => page.getByRole('button', { name: 'Approve', exact: true });

test('approving a request goes back to the queue, never on to the next person', async ({
  page,
}) => {
  const calls = await openQueue(page, ['Asha Nair', 'Bilal Khan']);
  await page.locator('.queue-row', { hasText: 'Asha Nair' }).tap();
  // The decision is on screen without scrolling, clear of the bottom bar.
  const box = await approve(page).boundingBox();
  const bar = await page.locator('.bottom-nav').boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
  await approve(page).tap();
  await expect(page.getByText('Approved and applied.')).toBeVisible();
  await expect(approve(page)).toBeHidden();
  await expect(page.locator('.queue-row')).toHaveCount(1);
  await expect(page.locator('.queue-row')).toContainText('Bilal Khan');
  await expect(page.locator('.queue-row')).toBeVisible();
  const decided = calls.filter((c) => c.path === '/rest/v1/rpc/approve_request');
  expect(decided.map((c) => JSON.parse(c.body).p_request_id)).toEqual([request(1).id]);
});

test('approving the last request leaves the empty queue, not a dead end', async ({ page }) => {
  await openQueue(page, ['Asha Nair']);
  await page.locator('.queue-row').tap();
  await approve(page).tap();
  await expect(page.getByText('Nothing here')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choose a request' })).toBeHidden();
});

test('a request opened from Overview also returns to the queue once decided', async ({ page }) => {
  await openQueue(page, ['Asha Nair', 'Bilal Khan']);
  await page.goto('/#/admin?tab=overview');
  await page.locator('.request-row', { hasText: 'Asha Nair' }).tap();
  await approve(page).tap();
  await expect(page.locator('.queue-row')).toHaveCount(1);
  await expect(page.locator('.queue-row')).toBeVisible();
  await expect(approve(page)).toBeHidden();
});

test('Back closes the open request, then returns to the section before', async ({ page }) => {
  await openQueue(page, ['Asha Nair', 'Bilal Khan']);
  const bar = page.locator('.bottom-nav');
  await bar.getByRole('button', { name: 'Students' }).tap();
  await expect(page.getByRole('heading', { name: 'Students', level: 1 })).toBeVisible();
  await bar.getByRole('button', { name: 'Requests' }).tap();
  await page.locator('.queue-row', { hasText: 'Bilal Khan' }).tap();
  await expect(page.getByRole('heading', { name: 'Bilal Khan', level: 2 })).toBeVisible();
  await page.goBack();
  await expect(page.locator('.queue-row').first()).toBeVisible();
  await expect(approve(page)).toBeHidden();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Students', level: 1 })).toBeVisible();
});

test('a request decided elsewhere is never swapped for the next one', async ({ page }) => {
  const calls = await openQueue(page, ['Asha Nair', 'Bilal Khan']);
  await page.goto('/#/admin?tab=overview');
  const row = page.locator('.request-row', { hasText: 'Asha Nair' });
  await expect(row).toBeVisible();
  calls.queue.shift(); // another Super Admin decides Asha's
  await row.tap();
  await expect(page.getByText('no longer waiting here')).toBeVisible();
  await expect(page.locator('.queue-row')).toHaveCount(1);
  await expect(page.locator('.queue-row')).toBeVisible();
  await expect(approve(page)).toBeHidden();
});

test('rows cannot be opened while the queue reloads after a decision', async ({ page }) => {
  const calls = await openQueue(page, ['Asha Nair', 'Bilal Khan']);
  await page.locator('.queue-row', { hasText: 'Asha Nair' }).tap();
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route('**/rest/v1/approval_requests*', async (route) => {
    await held;
    await route.fallback();
  });
  await approve(page).tap();
  await expect(page.locator('.queue-row')).toHaveCount(2);
  for (const row of await page.locator('.queue-row').all()) await expect(row).toBeDisabled();
  release();
  await expect(page.locator('.queue-row')).toHaveCount(1);
  await expect(page.locator('.queue-row')).toBeEnabled();
  expect(calls.filter((c) => c.path === '/rest/v1/rpc/approve_request')).toHaveLength(1);
});

test('the A key decides nothing while only the queue shows', async ({ page }) => {
  const calls = await openQueue(page, ['Asha Nair', 'Bilal Khan']);
  const decided = () => calls.filter((c) => c.path === '/rest/v1/rpc/approve_request');
  await page.keyboard.press('a');
  await page.locator('.queue-row', { hasText: 'Bilal Khan' }).tap();
  await expect(approve(page)).toBeVisible();
  // With the request on the screen the key works, so the first press was ignored, not late.
  await page.keyboard.press('a');
  await expect(page.getByText('Approved and applied.')).toBeVisible();
  expect(decided().map((c) => JSON.parse(c.body).p_request_id)).toEqual([request(2).id]);
});

test('a reload keeps the open request, and Back is still one step to the queue', async ({
  page,
}) => {
  await openQueue(page, ['Asha Nair', 'Bilal Khan']);
  const bar = page.locator('.bottom-nav');
  await bar.getByRole('button', { name: 'Students' }).tap();
  await expect(page.getByRole('heading', { name: 'Students', level: 1 })).toBeVisible();
  await bar.getByRole('button', { name: 'Requests' }).tap();
  await page.locator('.queue-row', { hasText: 'Bilal Khan' }).tap();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bilal Khan', level: 2 })).toBeVisible();
  await page.getByRole('button', { name: 'Back to requests' }).tap();
  await expect(page.locator('.queue-row')).toHaveCount(2);
  await expect(page.locator('.queue-row').first()).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Students', level: 1 })).toBeVisible();
});

test('Back with a half-typed form asks before losing it', async ({ page }) => {
  await mockSupabase(page, { as: 'sa', data: { events: [event] } });
  await page.goto('/#/admin');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Events' }).tap();
  await page.getByRole('button', { name: 'New event' }).tap();
  const form = page.getByRole('dialog', { name: 'New event' });
  await form.getByLabel('Name').fill('Half typed');
  await page.evaluate(() => history.back());
  const ask = page.getByRole('dialog', { name: 'Discard your changes?' });
  await ask.getByRole('button', { name: 'Cancel' }).tap();
  await expect(form.getByLabel('Name')).toHaveValue('Half typed');
  await expect(page).toHaveURL(/tab=events/);
  await page.evaluate(() => history.back());
  await ask.getByRole('button', { name: 'Discard' }).tap();
  await expect(form).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Events', level: 1 })).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page.getByRole('heading', { name: 'Events', level: 1 })).toHaveCount(0);
});

// Every section a role has on a computer, and nothing twice.
const SECTIONS = {
  sa: 'Overview Requests Students Events | Forms Notices Certificates Find email Directory Positions Activity',
  webops: 'Overview Requests Students Events | Forms Notices Find email Positions Activity',
  rc: 'Overview Requests Students Events | Forms Notices Find email',
  head: 'Overview Students Events Forms | Requests Find email',
  cohead: 'Overview Students Events Forms | Requests Find email',
};
for (const [role, sections] of Object.entries(SECTIONS))
  test(`the bottom bar is one row for ${role}, and More holds all the rest`, async ({ page }) => {
    await mockSupabase(page, { as: role });
    await page.goto('/#/admin');
    const items = page.locator('.bottom-nav > button');
    await expect(items).toHaveCount(5);
    const tops = await items.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
    const labels = async (locator) =>
      (await locator.allInnerTexts()).map((t) => t.replace(/\d+\s*/, '').trim());
    const bar = (await labels(items)).slice(0, -1);
    await items.last().tap();
    const more = page.getByRole('dialog', { name: 'More' });
    await expect(more).toBeVisible();
    const rest = await labels(more.locator('.menu-list button'));
    expect(`${bar.join(' ')} | ${rest.join(' ')}`).toBe(sections);
    const wide = await page
      .locator('.desk-nav button')
      .evaluateAll((els) => els.map((e) => e.childNodes[1].textContent.trim()));
    expect([...bar, ...rest].sort()).toEqual(wide.sort());
    // The section opened from More takes the focus the closed menu had.
    await more.getByRole('button', { name: 'Find email' }).tap();
    await expect(page.getByRole('heading', { name: 'Find email', level: 1 })).toBeVisible();
    await expect(page.locator('#main-content')).toBeFocused();
  });

test('Search opens from the header and finds a page', async ({ page }) => {
  await mockSupabase(page, { as: 'sa' });
  await page.goto('/#/admin');
  await page.getByRole('button', { name: 'Search and commands' }).tap();
  await page.getByPlaceholder('Search students, pages or actions').fill('notic');
  await page.getByRole('option', { name: 'Notices', exact: true }).tap();
  await expect(page.getByRole('heading', { name: 'Notices', level: 1 })).toBeVisible();
});

const event = {
  id: 'e1000000-0000-4000-8000-000000000001',
  name: 'Winter Quiz',
  description: '',
  location: '',
  community_id: null,
  region_id: null,
  entry_mode: 'register',
  panbs: false,
  is_public: false,
  archive: false,
  cancelled_at: null,
  certificates_released_at: null,
  published_at: '2026-10-01T00:00:00Z',
  starts_at: '2099-01-10T10:00:00Z',
  ends_at: '2099-01-10T12:00:00Z',
};

test('Cancel and Remove wait behind More, and still ask before acting', async ({ page }) => {
  const calls = await mockSupabase(page, { as: 'sa', data: { events: [event] } });
  await page.goto('/#/admin?tab=events');
  const row = page.locator('.adm-row');
  await expect(row.getByRole('button', { name: 'Edit' })).toBeVisible();
  await expect(row.getByRole('button', { name: 'Remove' })).toHaveCount(0);
  await row.getByRole('button', { name: 'More actions for Winter Quiz' }).tap();
  const menu = page.getByRole('dialog', { name: 'Winter Quiz', exact: true });
  await menu.getByRole('button', { name: 'Remove' }).tap();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(calls.some((c) => c.path === '/rest/v1/rpc/soft_delete_event')).toBe(false);
});

test('filters fold behind one button that counts what is set', async ({ page }) => {
  await mockSupabase(page, { as: 'sa', data: { events: [event] } });
  await page.goto('/#/admin?tab=events');
  const bar = page.getByRole('search', { name: 'Filter events' });
  await expect(bar.getByRole('searchbox')).toBeVisible();
  await expect(bar.getByRole('combobox', { name: 'Type' })).toBeHidden();
  await bar.getByRole('button', { name: 'Filters' }).tap();
  await bar.getByRole('combobox', { name: 'Type' }).tap();
  await bar.getByRole('option').nth(1).tap();
  await expect(bar.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
});

test('a response is a card with its answers and decision inside the screen', async ({ page }) => {
  const fields = [{ key: 'why', label: 'Why do you want to join?', type: 'text' }];
  const id = 'a1000000-0000-4000-8000-000000000001';
  const row = {
    id,
    serial: 1,
    email: '26f1000001@ds.study.iitm.ac.in',
    member_full_name: 'Asha Nair',
    member_preferred_name: 'Asha',
    submitted_at: '2026-10-01T10:00:00Z',
    resubmitted_at: null,
    answers: { why: 'I ran the quiz club for two years.' },
    field_schema: fields,
    review_status: 'pending',
  };
  const calls = await mockSupabase(page, {
    as: 'sa',
    data: {
      list_lounge_forms: [
        {
          id: 'f1000000-0000-4000-8000-0000000000aa',
          title: 'Core team',
          fields,
          published_at: '2026-10-01T00:00:00Z',
          is_open: true,
          can_manage: true,
        },
      ],
      export_form_responses: [row],
      review_form_response: { id, review_status: 'approved' },
    },
  });
  await page.goto('/#/admin?tab=forms');
  await page.getByRole('button', { name: 'Responses' }).tap();
  const card = page.getByRole('dialog', { name: 'Core team responses' }).locator('tbody tr');
  for (const part of [
    card.getByText('I ran the quiz club for two years.'),
    card.getByRole('button', { name: /^Approve/ }),
    card.getByRole('button', { name: /^Reject/ }),
  ]) {
    const box = await part.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
  await card.getByRole('button', { name: /^Approve/ }).tap();
  await callTo(calls, '/rest/v1/rpc/review_form_response');
});

test('the page stays locked while a dialog under another is still open', async ({ page }) => {
  await mockSupabase(page, { as: 'sa', data: { events: [event] } });
  await page.goto('/#/admin?tab=events');
  await page.getByRole('button', { name: 'New event' }).tap();
  const form = page.getByRole('dialog', { name: 'New event' });
  await form.getByLabel('Name').fill('Half typed');
  await form.getByRole('button', { name: 'Close' }).tap();
  const ask = page.getByRole('dialog', { name: 'Discard your changes?' });
  await ask.getByRole('button', { name: /Cancel|Keep/ }).tap();
  await expect(ask).toHaveCount(0);
  await expect(form).toBeVisible();
  await expect(page.locator('html.adm-sheet-open')).toHaveCount(1);
});

for (const width of [320, 360])
  test(`no public page is wider than a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    for (const [path, title] of [
      ['/verify-certificate', 'Verify a certificate'],
      ['/help', 'Write to the House'],
      ['/events', 'Events'],
      ['/resources', null],
      ['/grade', 'Grade Calculator'],
      ['/teams', 'Teams'],
    ]) {
      await page.goto('about:blank'); // so the page before cannot be the one measured
      await page.goto(`/#${path}`);
      await expect(page.locator('main')).toBeVisible();
      if (title) await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(wide, path).toBe(width);
      const pills = await page
        .locator('.tree .faces')
        .evaluateAll((els) =>
          els
            .map((e) => [e.getBoundingClientRect(), e.lastElementChild.getBoundingClientRect()])
            .map(([a, b]) => [a.left, b.right])
        );
      for (const [left, right] of pills) {
        expect(left).toBeGreaterThanOrEqual(0);
        expect(right).toBeLessThanOrEqual(width);
      }
    }
  });
