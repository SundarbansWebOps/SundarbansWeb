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

test("Web Ops sees the whole admin lounge, without the Directory or others' actions", async ({
  page,
}) => {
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
  await expect(page.getByRole('button', { name: 'Add students' })).toHaveCount(0);
  await expect(page.getByRole('note')).toContainText('What you create stays a draft');

  await nav.getByRole('button', { name: /^Events/ }).click();
  await expect(page.getByText('Durga Puja meetup')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New event' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);

  await nav.getByRole('button', { name: /^Forms/ }).click();
  await expect(page.getByText('Cultural night sign-up')).toBeVisible();
  await expect(page.getByText('1 form in the house.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New form' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  // Every form comes from the read policy on lounge_forms; the managed-forms RPC marks their own.
  await callTo(calls, '/rest/v1/lounge_forms');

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

// Web Ops' own unpublished house-wide records: they edit these and ask a Super Admin to publish.
const MY_DRAFT_EVENT = {
  ...EVENT,
  id: 'e0000000-0000-4000-8000-000000000002',
  name: 'Site launch walkthrough',
  published_at: null,
  community_id: null,
  entry_mode: 'open',
  gmail_link: 'https://meet.google.com/abc-defg-hij',
  created_by: PEOPLE.webops.id,
};
const MY_DRAFT_NOTICE = {
  id: 'a1000000-0000-4000-8000-000000000001',
  title: 'New site is live',
  body: 'Tell us what breaks.',
  region_id: null,
  community_id: null,
  audience_cohorts: [],
  starts_at: '2026-12-01T00:00:00Z',
  ends_at: null,
  published_at: null,
  created_by: PEOPLE.webops.id,
};
const MY_DRAFT_FORM = {
  id: 'f2000000-0000-4000-8000-000000000001',
  title: 'Site feedback',
  fields: [{ key: 'name', label: 'Name', type: 'text' }],
  region_id: null,
  community_id: null,
  event_id: null,
  published_at: null,
  is_open: true,
  created_by: PEOPLE.webops.id,
};
// A live regional form a member who is also an RC manages through that position: the database
// lets them edit it, but the Web Ops view keeps it read-only.
const POSITION_FORM = {
  ...MY_DRAFT_FORM,
  id: 'f2000000-0000-4000-8000-000000000002',
  title: 'Region 1 meetup signup',
  region_id: 1,
  published_at: '2026-11-01T00:00:00Z',
};
const SA_NOTICE = {
  ...MY_DRAFT_NOTICE,
  id: 'a1000000-0000-4000-8000-000000000002',
  title: 'Holiday schedule',
  published_at: '2026-12-01T00:00:00Z',
  created_by: PEOPLE.sa.id,
};

test('Web Ops drafts house-wide events, notices and forms for a Super Admin to publish', async ({
  page,
}) => {
  const calls = await mockSupabase(page, {
    as: 'webops',
    data: {
      events: [MY_DRAFT_EVENT, { ...EVENT, published_at: null }],
      announcements: [MY_DRAFT_NOTICE, SA_NOTICE],
      lounge_forms: [MY_DRAFT_FORM, POSITION_FORM],
      list_lounge_forms: [
        { ...MY_DRAFT_FORM, can_manage: true },
        { ...POSITION_FORM, can_manage: true },
      ],
      save_lounge_form: MY_DRAFT_FORM.id,
      request_form_publish: 'b0000000-0000-4000-8000-000000000042',
      request_event_publish: 'b0000000-0000-4000-8000-000000000041',
      save_announcement: 'a1000000-0000-4000-8000-000000000003',
    },
  });
  await page.goto('/#/admin?tab=events');
  await page.getByRole('button', { name: 'Drafts' }).click();
  await expect(page.getByText('Durga Puja meetup')).toBeVisible();
  // Only their own draft has actions.
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit' }).click();
  const eventDialog = page.getByRole('dialog', { name: 'Edit event' });
  await expect(eventDialog).toContainText('Web Ops drafts house-wide events.');
  await eventDialog.getByRole('button', { name: 'Ask a Super Admin to publish' }).click();
  await page.getByRole('button', { name: /^Send/ }).click();
  const asked = await callTo(calls, '/rest/v1/rpc/request_event_publish');
  expect(JSON.parse(asked.body).p_event_id).toBe(MY_DRAFT_EVENT.id);
  const saved = await callTo(calls, '/rest/v1/events', 'PATCH');
  expect(JSON.parse(saved.body)).toMatchObject({ region_id: null, community_id: null });
  expect(JSON.parse(saved.body)).not.toHaveProperty('published_at');

  await adminSections(page)
    .getByRole('button', { name: /^Notices/ })
    .click();
  await expect(page.getByText('Holiday schedule')).toBeVisible();
  // Their draft: Edit and Delete, never Publish. The Super Admin's notice: nothing.
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'New notice' }).click();
  const noticeDialog = page.getByRole('dialog', { name: 'New notice' });
  await noticeDialog.getByLabel('Title').fill('Bug bash on Friday');
  await noticeDialog.getByLabel('Body').fill('Join the web team.');
  await expect(noticeDialog.getByRole('button', { name: 'Publish now' })).toHaveCount(0);
  await noticeDialog.getByRole('button', { name: 'Save draft' }).click();
  const notice = await callTo(calls, '/rest/v1/rpc/save_announcement');
  expect(JSON.parse(notice.body).p_announcement).toMatchObject({
    title: 'Bug bash on Friday',
    region_id: null,
    community_id: null,
  });
  await expect(page.getByRole('status')).toContainText('A Super Admin publishes it.');

  // A new form starts house-wide.
  await adminSections(page)
    .getByRole('button', { name: /^Forms/ })
    .click();
  await page.getByRole('button', { name: 'New form' }).click();
  const formDialog = page.getByRole('dialog', { name: 'New form' });
  await expect(formDialog.getByRole('combobox', { name: 'Scope' })).toContainText(
    'House (all Sundarbans members)'
  );
  await formDialog.getByRole('button', { name: 'Close' }).click();

  // Only their own house draft is editable; publishing it is a request.
  const positionRow = page.locator('.adm-row').filter({ hasText: POSITION_FORM.title });
  await expect(positionRow).toBeVisible();
  await expect(positionRow.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await page
    .locator('.adm-row')
    .filter({ hasText: MY_DRAFT_FORM.title })
    .getByRole('button', { name: 'Edit' })
    .click();
  await page.getByRole('button', { name: 'Ask a Super Admin to publish' }).click();
  const formSave = await callTo(calls, '/rest/v1/rpc/save_lounge_form');
  expect(JSON.parse(formSave.body).p_form).toMatchObject({
    id: MY_DRAFT_FORM.id,
    region_id: null,
    community_id: null,
    published_at: null,
  });
  const formAsk = await callTo(calls, '/rest/v1/rpc/request_form_publish');
  expect(JSON.parse(formAsk.body).p_form_id).toBe(MY_DRAFT_FORM.id);
});

// A pending event request freezes its forms and approval publishes them as they stand, so the
// editor saves the registration form before it asks.
test('asking to publish a registration event saves its form first', async ({ page }) => {
  const event = { ...MY_DRAFT_EVENT, entry_mode: 'register' };
  const bound = {
    ...MY_DRAFT_FORM,
    id: 'f2000000-0000-4000-8000-000000000003',
    title: event.name,
    event_id: event.id,
    event: {
      region_id: null,
      community_id: null,
      published_at: null,
      created_by: PEOPLE.webops.id,
    },
  };
  const calls = await mockSupabase(page, {
    as: 'webops',
    data: {
      events: [event],
      lounge_forms: [bound],
      list_lounge_forms: [{ ...bound, event: undefined, can_manage: true }],
      save_lounge_form: bound.id,
      request_event_publish: 'b0000000-0000-4000-8000-000000000043',
    },
  });
  await page.goto('/#/admin?tab=events');
  await page.getByRole('button', { name: 'Drafts' }).click();
  await page.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit event' });
  await dialog.getByLabel('Name').fill('Site launch walkthrough, live');
  await dialog.getByRole('button', { name: 'Ask a Super Admin to publish' }).click();
  await page.getByRole('button', { name: /^Send/ }).click();
  const asked = await callTo(calls, '/rest/v1/rpc/request_event_publish');
  expect(JSON.parse(asked.body).p_event_id).toBe(event.id);
  const eventSave = await callTo(calls, '/rest/v1/events', 'PATCH');
  expect(JSON.parse(eventSave.body)).toMatchObject({ name: 'Site launch walkthrough, live' });
  const order = calls.map((c) => c.path);
  const saved = order.indexOf('/rest/v1/rpc/save_lounge_form');
  expect(saved).toBeGreaterThan(-1);
  expect(saved).toBeLessThan(order.indexOf('/rest/v1/rpc/request_event_publish'));
  const form = JSON.parse(calls[saved].body).p_form;
  expect(form).toMatchObject({
    id: bound.id,
    title: 'Site launch walkthrough, live',
    event_id: event.id,
    published_at: null,
  });
  await expect(page.getByRole('status')).toContainText('Sent to a Super Admin.');
});

test('a refused request after the event saved says the event was saved', async ({ page }) => {
  await mockSupabase(page, { as: 'webops', data: { events: [MY_DRAFT_EVENT] } });
  // Registered after the mock, so this route wins.
  const message =
    'A form on this event is waiting for a Super Admin; cancel that request first, since approving the event publishes its forms';
  await page.route('**/rest/v1/rpc/request_event_publish', (route) =>
    route.fulfill({
      status: 409,
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      contentType: 'application/json',
      body: JSON.stringify({ code: 'PT409', message }),
    })
  );
  await page.goto('/#/admin?tab=events');
  await page.getByRole('button', { name: 'Drafts' }).click();
  await page.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit event' });
  await dialog.getByRole('button', { name: 'Ask a Super Admin to publish' }).click();
  await page.getByRole('button', { name: /^Send/ }).click();
  await expect(dialog).toContainText(`The event was saved, but: ${message}`);
});

test('Web Ops asks for a student change; Super Admin-only actions stay hidden', async ({
  page,
}) => {
  const kavya = {
    id: 'b0000000-0000-4000-8000-000000000020',
    member_code: '21f1000020',
    full_name: 'Kavya Iyer',
    preferred_name: 'Kavya',
    email: '21f1000020@ds.study.iitm.ac.in',
    phone: null,
    gender: 'Female',
    region_id: 2,
    account_status: 'active',
    deleted_at: null,
    created_at: '2026-10-20T00:00:00Z',
    last_login_at: null,
  };
  const calls = await mockSupabase(page, {
    as: 'webops',
    data: {
      list_students: {
        total: 1,
        rows: [{ ...kavya, kind: 'member', joined_at: kavya.created_at, communities: [] }],
      },
      members: [kavya],
      request_member_deletion: 'b0000000-0000-4000-8000-000000000032',
    },
  });
  await page.goto('/#/admin?tab=students');
  await page.getByRole('button', { name: 'Open Kavya' }).click();
  await expect(page.getByText('Ask for a change')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit details' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Blacklist' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change login email' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Give a position' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByLabel('Why').fill('Duplicate account');
  await page.getByRole('button', { name: 'Ask to delete' }).click();
  const filed = await callTo(calls, '/rest/v1/rpc/request_member_deletion');
  expect(JSON.parse(filed.body).p_member_id).toBe(kavya.id);
});
