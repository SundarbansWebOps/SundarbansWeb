import { test, expect } from '@playwright/test';
import { adminSections, mockSupabase, PEOPLE, callTo } from './supabase-mock.js';

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

const TEAM = (overrides = {}) => ({
  can_add: false,
  can_end: false,
  rows: [
    {
      member_id: PEOPLE.webops.id,
      full_name: 'Kabir Sen',
      preferred_name: null,
      email: PEOPLE.webops.email,
      member_code: '99f9000006',
      google_avatar_url: null,
      started_at: '2026-12-01T00:00:00Z',
      added_by: { id: PEOPLE.sa.id, full_name: 'House Secretary', email: PEOPLE.sa.email },
    },
  ],
  ...overrides,
});

// An event and a form in a community Web Ops does not lead: they see both, with no actions.
const EVENT = {
  id: 'e0000000-0000-4000-8000-000000000001',
  name: 'Durga Puja meetup',
  starts_at: '2099-10-01T10:00:00Z',
  ends_at: '2099-10-01T12:00:00Z',
  published_at: '2026-11-01T00:00:00Z',
  region_id: null,
  community_id: 3,
  archive: false,
  deleted_at: null,
};
const FORM = {
  id: 'f0000000-0000-4000-8000-000000000001',
  title: 'Cultural night sign-up',
  region_id: null,
  community_id: 3,
  fields: [],
  published_at: '2026-11-01T00:00:00Z',
  created_at: '2026-11-01T00:00:00Z',
};

test('Web Ops sees the whole admin lounge read-only, without the Directory', async ({ page }) => {
  const calls = await mockSupabase(page, {
    as: 'webops',
    data: { events: [EVENT], lounge_forms: [FORM], list_web_ops: TEAM() },
  });
  await page.goto('/#/admin');
  const nav = adminSections(page);
  for (const label of [
    'Overview',
    'Requests',
    'Students',
    'Events',
    'Forms',
    'Notices',
    'Find email',
    'Positions',
    'Activity',
  ])
    await expect(nav.getByRole('button', { name: new RegExp(`^${label}`) })).toBeVisible();
  await expect(nav.getByRole('button', { name: /^Directory/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Create', exact: true })).toHaveCount(0);
  await expect(page.getByRole('note')).toContainText('you can see everything here');

  await nav.getByRole('button', { name: /^Events/ }).click();
  await expect(page.getByText('Durga Puja meetup')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New event' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);

  await nav.getByRole('button', { name: /^Forms/ }).click();
  await expect(page.getByText('Cultural night sign-up')).toBeVisible();
  await expect(page.getByText('1 form in the house.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New form' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  // Forms come from the read policy on lounge_forms, not the managed-forms RPC.
  expect(calls.some((c) => c.path === '/rest/v1/rpc/list_lounge_forms')).toBe(false);

  await nav.getByRole('button', { name: /^Positions/ }).click();
  await expect(page.getByText('Kabir Sen')).toBeVisible();
  await expect(page.getByText('Added 1 Dec 2026 by House Secretary')).toBeVisible();
  await expect(page.getByLabel('Member email')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^End Web Ops access/ })).toHaveCount(0);
});

test('the WebAdmin adds a Web Ops member by email; a Super Admin ends access', async ({ page }) => {
  const calls = await mockSupabase(page, {
    as: 'sa',
    data: {
      list_web_ops: TEAM({ can_add: true, can_end: true }),
      add_web_ops: 'a0000000-0000-4000-8000-000000000001',
      end_web_ops: 'a0000000-0000-4000-8000-000000000001',
    },
  });
  await page.goto('/#/admin?tab=positions');
  await page.getByLabel('Member email').fill('21f1000020@ds.study.iitm.ac.in');
  await page.getByRole('button', { name: 'Add to Web Ops' }).click();
  const added = await callTo(calls, '/rest/v1/rpc/add_web_ops');
  expect(JSON.parse(added.body)).toEqual({ p_email: '21f1000020@ds.study.iitm.ac.in' });
  await expect(page.getByRole('status')).toContainText('is on Web Ops now');

  await page.getByRole('button', { name: 'End Web Ops access for Kabir Sen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'End access' }).click();
  const ended = await callTo(calls, '/rest/v1/rpc/end_web_ops');
  expect(JSON.parse(ended.body)).toEqual({ p_member_id: PEOPLE.webops.id });
});
