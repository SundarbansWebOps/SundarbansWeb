// Role-aware Search + Filter + Sort bars on Admin Forms and Admin Events.
// Supabase is mocked.
import { test, expect } from '@playwright/test';
import { mockSupabase } from './supabase-mock.js';

const pick = async (scope, label, option) => {
  await scope.getByRole('combobox', { name: label }).click();
  await scope.getByRole('option', { name: option, exact: true }).click();
};

const baseFields = [{ key: 'name', label: 'Name', type: 'text', required: true }];

const formRow = (id, title, extra = {}) => ({
  id,
  title,
  description: '',
  form_kind: 'general',
  group_label: null,
  group_purpose: null,
  community_id: null,
  region_id: null,
  event_id: null,
  joins_community: false,
  archived_at: null,
  published_at: '2026-10-01T00:00:00Z',
  opens_at: null,
  closes_at: null,
  is_open: true,
  can_manage: true,
  created_at: '2026-10-01T00:00:00Z',
  fields: baseFields,
  ...extra,
});

const eventRow = (id, name, extra = {}) => ({
  id,
  name,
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
  ...extra,
});

test('Super Admin filters, searches, sorts, and clears AdminForms; New form keeps marigold button', async ({
  page,
}) => {
  await mockSupabase(page, {
    as: 'sa',
    data: {
      list_events: [],
      get_available_cohorts: { current: '26F3', next: '27F1', options: ['26F3', '27F1'] },
      form_responses: [
        { form_id: '10000000-0000-4000-8000-000000000001' },
        { form_id: '10000000-0000-4000-8000-000000000001' },
        { form_id: '10000000-0000-4000-8000-000000000002' },
      ],
      list_lounge_forms: [
        formRow('10000000-0000-4000-8000-000000000001', 'E-Sports Core Team', {
          form_kind: 'recruitment',
          community_id: 1,
          created_at: '2026-12-01T00:00:00Z',
        }),
        formRow('10000000-0000-4000-8000-000000000002', 'Cultural Core Team', {
          form_kind: 'recruitment',
          community_id: 3,
          created_at: '2026-12-02T00:00:00Z',
        }),
        formRow('10000000-0000-4000-8000-000000000003', 'Patna WhatsApp Group', {
          form_kind: 'group',
          region_id: 1,
          created_at: '2026-12-03T00:00:00Z',
        }),
        formRow('10000000-0000-4000-8000-000000000004', 'House Draft Survey', {
          published_at: null,
          created_at: '2026-12-04T00:00:00Z',
        }),
      ],
    },
  });

  await page.goto('/#/admin?tab=forms');
  const rows = page.locator('.adm-row');
  await expect(rows).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'New form' })).toHaveClass(/\bmari\b/);

  const bar = page.getByRole('search', { name: 'Filter forms' });
  await pick(bar, 'Kind', 'Recruitment');
  await expect(rows).toHaveCount(2);

  await pick(bar, 'Scope', 'Communities');
  await pick(bar, 'Community', 'E-Sports');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('E-Sports Core Team');
  await expect(rows.first().getByRole('button', { name: /Responses/ })).toContainText('2');

  await bar.getByRole('button', { name: 'Clear' }).click();
  await expect(rows).toHaveCount(4);

  await bar.getByRole('searchbox', { name: 'Search' }).fill('patna');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Patna WhatsApp Group');

  await bar.getByRole('searchbox', { name: 'Search' }).fill('zzzz-no-match');
  await expect(page.getByText('No forms match these filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(rows).toHaveCount(4);

  await pick(bar, 'Sort', 'A–Z');
  await expect(rows.first()).toContainText('Cultural Core Team');
});

test('Community Head sees only relevant filters on AdminForms (no Scope/Region/Community)', async ({
  page,
}) => {
  await mockSupabase(page, {
    as: 'head',
    data: {
      list_events: [],
      get_available_cohorts: { current: '26F3', next: '27F1', options: ['26F3', '27F1'] },
      form_responses: [
        { form_id: '10000000-0000-4000-8000-000000000001' },
        { form_id: '10000000-0000-4000-8000-000000000001' },
        { form_id: '10000000-0000-4000-8000-000000000002' },
      ],
      list_lounge_forms: [
        formRow('10000000-0000-4000-8000-000000000010', 'E-Sports Open Form', {
          community_id: 1,
          form_kind: 'recruitment',
        }),
      ],
    },
  });

  await page.goto('/#/admin?tab=forms');
  const bar = page.getByRole('search', { name: 'Filter forms' });
  await expect(bar.getByRole('searchbox', { name: 'Search' })).toBeVisible();
  await expect(bar.getByRole('combobox', { name: 'Status' })).toBeVisible();
  await expect(bar.getByRole('combobox', { name: 'Kind' })).toBeVisible();
  await expect(bar.getByRole('combobox', { name: 'Sort' })).toBeVisible();
  await expect(bar.getByRole('combobox', { name: 'Scope' })).toHaveCount(0);
  await expect(bar.getByRole('combobox', { name: 'Region' })).toHaveCount(0);
  await expect(bar.getByRole('combobox', { name: 'Community' })).toHaveCount(0);
});

test('Super Admin gets role-appropriate search, filters, and sort on AdminEvents', async ({
  page,
}) => {
  await mockSupabase(page, {
    as: 'sa',
    data: {
      get_available_cohorts: { current: '26F3', next: '27F1', options: ['26F3', '27F1'] },
      event_registrations: [
        { event_id: 'e0000000-0000-4000-8000-000000000001' },
        { event_id: 'e0000000-0000-4000-8000-000000000001' },
        { event_id: 'e0000000-0000-4000-8000-000000000001' },
      ],
      events: [
        eventRow('e0000000-0000-4000-8000-000000000001', 'BGMI Clash', {
          community_id: 1,
          starts_at: '2099-02-01T10:00:00Z',
          ends_at: '2099-02-01T12:00:00Z',
        }),
        eventRow('e0000000-0000-4000-8000-000000000002', 'Open PAN BS Talk', {
          panbs: true,
          is_public: true,
          entry_mode: 'open',
          starts_at: '2099-01-15T10:00:00Z',
          ends_at: '2099-01-15T12:00:00Z',
        }),
        eventRow('e0000000-0000-4000-8000-000000000003', 'Patna Chai Meetup', {
          region_id: 1,
          location: 'Eco Park',
          starts_at: '2099-03-01T10:00:00Z',
          ends_at: '2099-03-01T12:00:00Z',
        }),
      ],
    },
  });

  await page.goto('/#/admin?tab=events');
  const rows = page.locator('.adm-row');
  await expect(rows).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'New event' })).toHaveClass(/\bmari\b/);

  const bar = page.getByRole('search', { name: 'Filter events' });
  await pick(bar, 'Scope', 'Communities');
  await pick(bar, 'Community', 'E-Sports');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('BGMI Clash');
  await expect(rows.first()).toContainText('3 registered');

  await bar.getByRole('button', { name: 'Clear' }).click();
  await pick(bar, 'Scope', 'PAN BS');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Open PAN BS Talk');

  await bar.getByRole('button', { name: 'Clear' }).click();
  await bar.getByRole('searchbox', { name: 'Search' }).fill('eco park');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Patna Chai Meetup');

  await bar.getByRole('button', { name: 'Clear' }).click();
  await pick(bar, 'Sort', 'Earliest start');
  await expect(rows.first()).toContainText('Open PAN BS Talk');
  await pick(bar, 'Sort', 'Latest start');
  await expect(rows.first()).toContainText('Patna Chai Meetup');
});

test('RC sees Scope filter only on Drafts in AdminEvents, without Communities', async ({
  page,
}) => {
  await mockSupabase(page, {
    as: 'rc',
    data: {
      get_available_cohorts: { current: '26F3', next: '27F1', options: ['26F3', '27F1'] },
      event_registrations: [
        { event_id: 'e0000000-0000-4000-8000-000000000001' },
        { event_id: 'e0000000-0000-4000-8000-000000000001' },
        { event_id: 'e0000000-0000-4000-8000-000000000001' },
      ],
      events: [
        eventRow('e0000000-0000-4000-8000-000000000010', 'Patna Meetup', {
          region_id: 1,
        }),
        eventRow('e0000000-0000-4000-8000-000000000011', 'House Draft Talk', {
          published_at: null,
        }),
      ],
    },
  });

  await page.goto('/#/admin?tab=events');
  const bar = page.getByRole('search', { name: 'Filter events' });
  await expect(bar.getByRole('combobox', { name: 'Scope' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Drafts' }).click();
  await bar.getByRole('combobox', { name: 'Scope' }).click();
  await expect(bar.getByRole('option', { name: 'My region' })).toBeVisible();
  await expect(bar.getByRole('option', { name: 'House' })).toBeVisible();
  await expect(bar.getByRole('option', { name: 'PAN BS' })).toBeVisible();
  await expect(bar.getByRole('option', { name: 'Communities' })).toHaveCount(0);
});
