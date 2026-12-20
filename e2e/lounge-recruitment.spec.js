// Recruitment section on Lounge Home, role-gated Copy link, and AdminForms recruitment UX.
// Supabase is mocked.
import { test, expect } from '@playwright/test';
import { callTo, mockSupabase, pick } from './supabase-mock.js';

const ESPORTS_RECRUIT = 'b4f071c2-3155-404a-9ac2-a5293e97537c';
const CULTURAL_RECRUIT = 'fcfd8fb1-fbdb-54e8-9ef6-d46f67615153';
const DRAFT_RECRUIT = '91000000-0000-4000-8000-000000000007';
const CLOSED_RECRUIT = '91000000-0000-4000-8000-000000000006';
const SCHEDULED_RECRUIT = '91000000-0000-4000-8000-000000000005';
const GROUP_TECH = '2fe75761-88af-5422-a3c7-d8e86830d3e2';

const baseFields = [{ key: 'name', label: 'Name', type: 'text', required: true, prefill: 'name' }];

const recruit = (id, title, extra = {}) => ({
  id,
  title,
  description: 'Apply to join the core team.',
  form_kind: 'recruitment',
  group_label: null,
  group_purpose: null,
  community_id: 1,
  community_code: 'esports',
  community_name: 'E-Sports',
  region_id: null,
  event_id: null,
  archived_at: null,
  published_at: '2026-10-01T00:00:00Z',
  opens_at: null,
  closes_at: '2099-01-01T12:00:00Z',
  is_open: true,
  accepting_responses: true,
  can_manage: false,
  submitted: false,
  review_status: null,
  review_reason: null,
  fields: baseFields,
  ...extra,
});

const group = (id, label) => ({
  id,
  title: `${label} application`,
  form_kind: 'group',
  group_label: label,
  group_purpose: 'Community group.',
  community_id: 2,
  region_id: null,
  event_id: null,
  archived_at: null,
  published_at: '2026-10-01T00:00:00Z',
  is_open: true,
  accepting_responses: true,
  submitted: false,
  fields: baseFields,
});

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

test('members see recruitment cards separate from groups, without Copy link, and submit with recruitment copy', async ({
  page,
}) => {
  let openForm = recruit(
    ESPORTS_RECRUIT,
    '🎮Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27'
  );
  await mockSupabase(page, {
    data: {
      list_lounge_forms: () => [
        openForm,
        recruit(CULTURAL_RECRUIT, 'Cultural Core Team Recruitment', {
          community_id: 3,
          community_code: 'cultural',
          community_name: 'Cultural',
          submitted: true,
          review_status: 'pending',
        }),
        recruit(SCHEDULED_RECRUIT, 'Editorial Team Recruitment', {
          community_id: null,
          community_code: null,
          community_name: null,
          opens_at: '2099-02-01T00:00:00Z',
          accepting_responses: false,
        }),
        recruit(CLOSED_RECRUIT, 'Closed Recruitment', {
          is_open: false,
          accepting_responses: false,
          closes_at: '2020-01-01T00:00:00Z',
        }),
        recruit(DRAFT_RECRUIT, 'Draft Recruitment', {
          published_at: null,
          accepting_responses: false,
        }),
        group(GROUP_TECH, 'Technical'),
      ],
      submit_lounge_form: () => {
        openForm = { ...openForm, submitted: true, review_status: 'pending' };
        return { response_id: 'resp-1', invite_url: null, registered: false };
      },
    },
  });

  await page.goto('/#/lounge');
  const recSection = page.locator('#recruitment');
  const groupsSection = page.locator('#groups');

  await expect(recSection).toBeVisible();
  await expect(recSection).toContainText(
    'Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27'
  );
  await expect(recSection).toContainText('Cultural Core Team Recruitment');
  await expect(recSection).toContainText('Editorial Team Recruitment');
  await expect(recSection).not.toContainText('Closed Recruitment');
  await expect(recSection).not.toContainText('Draft Recruitment');
  await expect(groupsSection).not.toContainText('Core Fun Team Recruitment');
  await expect(recSection.getByRole('button', { name: /Copy link/ })).toHaveCount(0);

  await recSection.getByRole('link', { name: /Core Fun Team Recruitment/ }).click();
  const dlg = page.locator('dialog[open]');
  await expect(dlg).toContainText('Recruitment');
  await expect(dlg.getByRole('button', { name: /Copy link/ })).toHaveCount(0);
  // Closing via X, Close button, or Esc must actually close the dialog and keep it closed.
  await dlg.locator('.ld-x').click();
  await expect(dlg).toHaveCount(0);
  await recSection.getByRole('link', { name: /Core Fun Team Recruitment/ }).click();
  await expect(dlg).toBeVisible();
  await dlg.locator('.evd-acts').getByRole('button', { name: 'Close' }).click();
  await expect(dlg).toHaveCount(0);
  await recSection.getByRole('link', { name: /Core Fun Team Recruitment/ }).click();
  await expect(dlg).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await recSection.getByRole('link', { name: /Core Fun Team Recruitment/ }).click();
  await expect(dlg).toBeVisible();
  await dlg.getByLabel(/Name/).fill('Riya Venkataraman');
  await dlg.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(dlg.getByRole('status')).toContainText('The team reviews every response');
  await expect(dlg).not.toContainText('WhatsApp admission');
  await dlg.getByRole('button', { name: 'Back to the river' }).click();
  await expect(dlg).toHaveCount(0);

  await page.goto(`/#/lounge/forms/${ESPORTS_RECRUIT}`);
  await expect(page.getByRole('button', { name: /Copy link/ })).toHaveCount(0);
});

test('recruitment rows align wrapped titles and keep seals clear of text and dividers', async ({
  page,
}) => {
  await mockSupabase(page, {
    data: {
      list_lounge_forms: [
        recruit(ESPORTS_RECRUIT, 'Sundarbans E-Sports Community Core Fun Team Recruitment 2026-27'),
        recruit(CULTURAL_RECRUIT, 'Cultural Core Team', {
          description: 'Lead cultural showcases, open mics, workshops and inter-house festivals.',
          submitted: true,
          review_status: 'pending',
        }),
      ],
    },
  });
  await page.goto('/#/lounge');
  const cards = page.locator('#recruitment .rec-card');
  await expect(cards).toHaveCount(2);
  await page.evaluate(() => document.fonts.ready);

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const boxes = await cards.evaluateAll((items) =>
      items.map((item) => {
        const rect = (selector) => item.querySelector(selector).getBoundingClientRect();
        return {
          card: item.getBoundingClientRect(),
          desc: rect('.rec-desc'),
          foot: rect('.rec-foot'),
          seal: rect('.rec-seal'),
          meta: rect('.rec-meta'),
          action: rect('.rec-btn'),
        };
      })
    );
    for (const { card, desc, foot, seal, meta, action } of boxes) {
      expect(card.right).toBeLessThanOrEqual(width);
      expect(foot.top).toBeGreaterThan(desc.bottom);
      expect(seal.top).toBeGreaterThan(foot.top);
      expect(seal.right).toBeLessThan(meta.left);
      expect(meta.right).toBeLessThan(action.left);
    }
    const [first, second] = boxes;
    if (width === 390) {
      expect(second.card.top).toBeGreaterThan(first.card.bottom);
    } else {
      expect(second.desc.top).toBeCloseTo(first.desc.top);
      expect(second.foot.top).toBeCloseTo(first.foot.top);
      expect(second.action.top).toBeCloseTo(first.action.top);
    }
  }
});

test('community owners (Heads) see top-right Copy link and can share, while hiding their unpublished drafts', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await mockSupabase(page, {
    as: 'head',
    data: {
      list_lounge_forms: [
        recruit(
          ESPORTS_RECRUIT,
          '🎮Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27',
          { can_manage: true }
        ),
        recruit(DRAFT_RECRUIT, 'Draft Technical Recruitment', {
          community_id: 2,
          community_code: 'technical',
          community_name: 'Technical',
          published_at: null,
          accepting_responses: false,
          can_manage: true,
        }),
      ],
    },
  });

  await page.goto('/#/lounge');
  const recSection = page.locator('#recruitment');
  await expect(recSection).toBeVisible();
  await expect(recSection).not.toContainText('Draft Technical Recruitment');

  const copy = recSection.getByRole('button', { name: /Copy link to/ });
  await expect(copy).toHaveCount(1);
  const [c, card] = [
    await copy.boundingBox(),
    await recSection.locator('.rec-card').first().boundingBox(),
  ];
  expect(c.x + c.width).toBeGreaterThan(card.x + card.width * 0.65);

  await copy.click();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain(`#/lounge?form=${ESPORTS_RECRUIT}`);

  // Following the copied URL opens the form dialog, clears ?form=, and closes cleanly.
  await page.goto('about:blank');
  await page.goto(url);
  const sharedDlg = page.locator('dialog[open]');
  await expect(sharedDlg).toBeVisible();
  await expect(page).not.toHaveURL(/form=/);
  await sharedDlg.locator('.ld-x').click();
  await expect(sharedDlg).toHaveCount(0);

  await page.goto(`/#/lounge/forms/${ESPORTS_RECRUIT}`);
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
});

test('Web Ops does not see Copy link on recruitment forms', async ({ page }) => {
  await mockSupabase(page, {
    as: 'webops',
    data: {
      list_lounge_forms: [
        recruit(
          ESPORTS_RECRUIT,
          '🎮Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27'
        ),
      ],
    },
  });

  await page.goto('/#/lounge');
  await expect(page.locator('#recruitment')).toBeVisible();
  await expect(page.locator('#recruitment').getByRole('button', { name: /Copy link/ })).toHaveCount(
    0
  );
});

test('Super Admin sees drafts and closed forms as previews in Recruitment', async ({ page }) => {
  await mockSupabase(page, {
    as: 'sa',
    data: {
      list_lounge_forms: [
        recruit(CLOSED_RECRUIT, 'Closed Recruitment', {
          is_open: false,
          accepting_responses: false,
        }),
        recruit(DRAFT_RECRUIT, 'Draft Recruitment', {
          published_at: null,
          accepting_responses: false,
        }),
      ],
    },
  });

  await page.goto('/#/lounge');
  const recSection = page.locator('#recruitment');
  await expect(recSection).toContainText('Closed Recruitment');
  await expect(recSection).toContainText('Draft Recruitment');
  await expect(recSection).toContainText('Draft preview');
  await expect(recSection).toContainText('Preview only');
});

test('AdminForms recruitment editor hides event/joins_community and offers Copy link on published rows', async ({
  page,
}) => {
  await mockSupabase(page, {
    as: 'head',
    data: {
      list_events: [],
      get_available_cohorts: { current: '26F3', next: '27F1', options: ['26F1', '26F2', '26F3'] },
      list_lounge_forms: [
        recruit(
          ESPORTS_RECRUIT,
          '🎮Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27',
          { community_id: 2, can_manage: true }
        ),
      ],
    },
  });

  await page.goto('/#/admin?tab=forms');
  await expect(page.locator('.adm-row').getByText('Recruitment', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();

  await page.getByRole('button', { name: 'New form' }).click();
  const dlg = page.locator('dialog[open]');
  await expect(dlg.getByText(/Joins the community/)).toBeVisible();
  await dlg.getByRole('combobox', { name: 'Form kind' }).click();
  await page.getByRole('option', { name: 'Recruitment' }).click();
  await expect(dlg.getByText(/Joins the community/)).toHaveCount(0);
  await expect(dlg.getByText(/Short card title/)).toBeVisible();
});

test('leaving Lounge clears an open form and missing ?form links show a soft not-found notice', async ({
  page,
}) => {
  await mockSupabase(page, {
    data: {
      list_lounge_forms: [
        recruit(
          ESPORTS_RECRUIT,
          '🎮Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27'
        ),
      ],
    },
  });

  await page.goto('/#/lounge');
  await page
    .locator('#recruitment')
    .getByRole('link', { name: /Core Fun Team Recruitment/ })
    .click();
  await expect(page.locator('dialog[open]')).toBeVisible();

  await page.goto('/#/');
  await page.goto('/#/lounge');
  await expect(page.locator('#recruitment')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await page.goto('/#/lounge?form=00000000-0000-4000-8000-000000000099');
  await expect(page).toHaveURL(/\/#\/lounge\/forms\/00000000-0000-4000-8000-000000000099$/);
  await expect(page.getByRole('heading', { name: 'Form not found' })).toBeVisible();
  await expect(page.getByText('We couldn’t find this form.')).toBeVisible();
  await expect(page.getByText(/unavailable to your account/)).toHaveCount(0);
  await expect(page.getByText(/Signed-in members only/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Form', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Browse recruitment' })).toBeVisible();
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Back to the Lounge' })
  ).toBeVisible();
});

// A WhatsApp message folded behind "Read more" cuts the link: the id is only a UUID prefix.
const CUT_ID = 'b4f071c2-3155-404a';

test('a cut-off form link shows recovery help and never opens the form it starts like', async ({
  page,
}) => {
  await mockSupabase(page, {
    data: {
      list_lounge_forms: [
        recruit(
          ESPORTS_RECRUIT,
          '🎮Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27'
        ),
      ],
    },
  });
  const incomplete = page.getByRole('heading', { name: 'This form link looks incomplete' });

  await page.goto(`/#/lounge/forms/${CUT_ID}`);
  await expect(incomplete).toBeVisible();
  await expect(page.getByText(/Read more/)).toBeVisible();
  await expect(page.getByText(/Core Fun Team Recruitment/)).toHaveCount(0);
  await expect(page.getByText(/Signed-in members only/)).toHaveCount(0);
  await expect(page.getByText('House form', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/unavailable to your account|couldn’t find/)).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);

  // The shared ?form= link, cut the same way, lands on the same help.
  await page.goto('/#/');
  await page.goto(`/#/lounge?form=${CUT_ID}`);
  await expect(page).toHaveURL(new RegExp(`/#/lounge/forms/${CUT_ID}$`));
  await expect(incomplete).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Cut right after /forms: still the help, not a 404.
  await page.goto('/#/');
  await page.goto('/#/lounge/forms');
  await expect(incomplete).toBeVisible();

  const browse = page.getByRole('link', { name: 'Browse recruitment' });
  await expect(browse).toHaveAttribute('href', '#/lounge?room=recruitment');
  await browse.click();
  await expect(page.locator('#recruitment')).toBeVisible();
  await expect(page.locator('#recruitment')).toContainText('Core Fun Team Recruitment');
  await expect(page).toHaveURL(/\/#\/lounge$/);

  // Pasting the full link over the cut one in the same tab opens the form.
  await page.goto(`/#/lounge/forms/${CUT_ID}`);
  await expect(incomplete).toBeVisible();
  await page.goto(`/#/lounge/forms/${ESPORTS_RECRUIT}`);
  await expect(incomplete).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /Core Fun Team Recruitment/ })).toBeVisible();
});

test('AdminForms separates who manages a form from who can open it', async ({ page }) => {
  await mockSupabase(page, {
    as: 'sa',
    data: {
      list_events: [],
      list_lounge_forms: [],
      get_available_cohorts: { current: '26F3', next: '27F1', options: ['26F3', '27F1'] },
    },
  });
  await page.goto('/#/admin?tab=forms');
  await page.getByRole('button', { name: 'New form' }).click();
  const dlg = page.getByRole('dialog', { name: 'New form' });
  await expect(dlg.getByRole('heading', { name: 'Placement & ownership' })).toBeVisible();
  await expect(dlg.getByRole('combobox', { name: 'Scope' })).toContainText(
    'House (all Sundarbans members)'
  );
  await expect(dlg.getByText('Who can open it: All Sundarbans members')).toBeVisible();

  await pick(dlg, 'Scope', 'Community');
  await expect(dlg.getByRole('combobox', { name: 'Community' })).toContainText('E-Sports');
  await expect(dlg.getByText('Who can open it: All Sundarbans members')).toBeVisible();
  await pick(dlg, 'Form kind', 'Recruitment');
  await expect(
    dlg.getByText('All Sundarbans members can apply; E-Sports heads review applications.')
  ).toBeVisible();

  await pick(dlg, 'Scope', 'Region');
  await expect(dlg.getByText('Who can open it: Patna members only')).toBeVisible();
  await expect(dlg.getByText(/heads review applications/)).toHaveCount(0);
});

test('a Super Admin confirms before moving a saved form to another owner', async ({ page }) => {
  const calls = await mockSupabase(page, {
    as: 'sa',
    data: {
      list_events: [],
      list_lounge_forms: [
        recruit(ESPORTS_RECRUIT, 'E-Sports core team', { community_id: 1, can_manage: true }),
      ],
      save_lounge_form: ESPORTS_RECRUIT,
      get_available_cohorts: { current: '26F3', next: '27F1', options: ['26F3', '27F1'] },
    },
  });
  await page.goto('/#/admin?tab=forms');
  const row = page.locator('.adm-row').filter({ hasText: 'E-Sports core team' });
  await expect(row).toContainText('E-Sports community · all Sundarbans members');
  await row.getByRole('button', { name: 'Edit' }).click();
  const dlg = page.locator('dialog[open]');
  const warning = dlg.getByText(/E-Sports community Heads and Co-Heads will lose access/);
  await expect(warning).toHaveCount(0);

  await pick(dlg, 'Community', 'Technical');
  await expect(warning).toBeVisible();
  await expect(dlg.getByText(/to the Technical community/)).toBeVisible();

  const saves = () => calls.filter((c) => c.path === '/rest/v1/rpc/save_lounge_form');
  await dlg.getByRole('button', { name: 'Save changes' }).click();
  const confirm = page.getByRole('dialog', { name: 'Change who manages this form?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toHaveCount(0);
  expect(saves()).toHaveLength(0);

  await dlg.getByRole('button', { name: 'Save changes' }).click();
  await confirm.getByRole('button', { name: 'Change owner and save' }).click();
  const saved = JSON.parse((await callTo(calls, '/rest/v1/rpc/save_lounge_form')).body);
  expect(saved.p_form).toMatchObject({ id: ESPORTS_RECRUIT, community_id: 2, region_id: null });
});

test('copied ?form link waits for initial region selection and closes cleanly', async ({
  page,
}) => {
  let regionChosen = false;
  await mockSupabase(page, {
    profile: { region_id: null, region: null },
    data: {
      list_lounge_forms: () =>
        regionChosen
          ? [
              recruit(
                ESPORTS_RECRUIT,
                '🎮Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27',
                { region_id: 1 }
              ),
            ]
          : [],
    },
  });
  await page.route('**/rest/v1/rpc/select_my_initial_region', (route) => {
    regionChosen = true;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'a9000000-0000-4000-8000-000000000004',
        member_code: '99f9000004',
        full_name: 'Riya Venkataraman',
        preferred_name: 'Riya Venkataraman',
        email: '99f9000004@ds.study.iitm.ac.in',
        phone: '+919990000004',
        cohort: '26F1',
        tour_seen_at: '2026-10-01T00:00:00Z',
        group_forms_hidden: false,
        region_id: 1,
        region: { id: 1, code: 'region_01', name: 'Patna' },
      }),
    });
  });
  await page.route('**/rest/v1/members?**', (route) => {
    const row = {
      id: 'a9000000-0000-4000-8000-000000000004',
      member_code: '99f9000004',
      full_name: 'Riya Venkataraman',
      preferred_name: 'Riya Venkataraman',
      email: '99f9000004@ds.study.iitm.ac.in',
      phone: '+919990000004',
      cohort: '26F1',
      tour_seen_at: '2026-10-01T00:00:00Z',
      group_forms_hidden: false,
      region_id: regionChosen ? 1 : null,
      region: regionChosen ? { code: 'region_01', name: 'Patna' } : null,
    };
    const obj = /pgrst\.object/.test(route.request().headers().accept || '');
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(obj ? row : [row]),
    });
  });

  await page.goto(`/#/lounge?form=${ESPORTS_RECRUIT}`);
  const regionDlg = page.locator('dialog[open]');
  await expect(regionDlg).toContainText(/Which region are you in/i);
  await regionDlg.getByLabel('Region').selectOption('1');
  await regionDlg.getByRole('button', { name: 'Save region' }).click();

  const formDlg = page.locator('dialog[open]');
  await expect(formDlg).toContainText('Core Fun Team Recruitment');
  await formDlg.locator('.ld-x').click();
  await expect(formDlg).toHaveCount(0);
});

test('scheduled recruitment retries across opens_at and flips to Apply without disappearing', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-18T11:59:30Z') });
  let listCalls = 0;
  let serverOpen = false;
  let failRefresh = false;

  await mockSupabase(page, {
    data: {
      list_lounge_forms: () => {
        listCalls += 1;
        return [
          recruit(SCHEDULED_RECRUIT, 'Editorial Team Recruitment', {
            published_at: '2026-12-15T00:00:00Z',
            opens_at: '2026-12-18T12:00:00Z',
            closes_at: '2026-12-25T12:00:00Z',
            accepting_responses: serverOpen,
          }),
        ];
      },
    },
  });
  await page.route('**/rest/v1/rpc/list_lounge_forms', async (route) => {
    if (!failRefresh) return route.fallback();
    listCalls += 1;
    return route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Transient error' }),
    });
  });

  await page.goto('/#/lounge');
  const recSection = page.locator('#recruitment');
  await expect(recSection).toContainText('Opens soon');
  await expect(recSection.locator('.rec-btn')).toHaveCount(0);

  const callsBeforeOpen = listCalls;
  failRefresh = true;
  await page.clock.fastForward(31_000);
  await expect.poll(() => listCalls).toBeGreaterThan(callsBeforeOpen);
  await expect(recSection).toContainText('Editorial Team Recruitment');
  await expect(recSection).toContainText('Opening shortly');

  const callsAfterFail = listCalls;
  failRefresh = false;
  serverOpen = true;
  await page.clock.fastForward(60_000);
  await expect.poll(() => listCalls).toBeGreaterThan(callsAfterFail);
  await expect(recSection).toContainText('Now recruiting');
  await expect(recSection.locator('.rec-btn')).toHaveText('Apply');
});

test('open dialog for a shared scheduled link unlocks in place after opens_at', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-18T11:59:30Z') });
  let serverOpen = false;

  await mockSupabase(page, {
    data: {
      list_lounge_forms: () => [
        recruit(SCHEDULED_RECRUIT, 'Editorial Team Recruitment', {
          published_at: '2026-12-15T00:00:00Z',
          opens_at: '2026-12-18T12:00:00Z',
          closes_at: '2026-12-25T12:00:00Z',
          accepting_responses: serverOpen,
        }),
      ],
    },
  });

  await page.goto(`/#/lounge?form=${SCHEDULED_RECRUIT}`);
  const dlg = page.locator('dialog[open]');
  await expect(dlg).toContainText('This form is not open yet.');
  await expect(dlg.getByRole('button', { name: 'Send' })).toHaveCount(0);

  serverOpen = true;
  await page.clock.fastForward(31_000);
  await expect(dlg.getByRole('textbox', { name: 'Name' })).toBeVisible();
  await expect(dlg.getByRole('button', { name: 'Send' })).toBeVisible();
});

test('FormPage clears prior invites across forms, supports uppercase UUIDs, and recovers from failed hydration on cut links', async ({
  page,
}) => {
  let failList = false;
  await mockSupabase(page, {
    data: {
      list_lounge_forms: [
        recruit(ESPORTS_RECRUIT, 'E-Sports Core Team', {
          submitted: true,
          review_status: 'pending',
        }),
        recruit(CULTURAL_RECRUIT, 'Cultural Core Team', {
          submitted: false,
          accepting_responses: true,
        }),
      ],
      get_lounge_form_invite: ({ p_form_id }) =>
        p_form_id === ESPORTS_RECRUIT ? 'https://chat.whatsapp.com/esports-invite' : null,
    },
  });
  await page.route('**/rest/v1/rpc/list_lounge_forms', (route) =>
    failList
      ? route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Offline' }),
        })
      : route.fallback()
  );

  // Open submitted form A (loads invite), cut link, then open form B: B must not leak A's invite.
  await page.goto(`/#/lounge/forms/${ESPORTS_RECRUIT}`);
  await expect(page.getByRole('link', { name: /Open WhatsApp invite/i })).toBeVisible();

  await page.goto(`/#/lounge/forms/${CUT_ID}`);
  await expect(
    page.getByRole('heading', { name: 'This form link looks incomplete' })
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /Open WhatsApp invite/i })).toHaveCount(0);

  await page.goto(`/#/lounge/forms/${CULTURAL_RECRUIT.toUpperCase()}`);
  await expect(page.getByRole('heading', { name: 'Cultural Core Team' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Open WhatsApp invite/i })).toHaveCount(0);

  // Uppercase ?form= links open cleanly too.
  await page.goto(`/#/lounge?form=${CULTURAL_RECRUIT.toUpperCase()}`);
  await expect(page.locator('dialog[open]')).toContainText('Cultural Core Team');

  // Even when Lounge hydration would fail, a cut ?form= link lands on recovery help immediately.
  failList = true;
  await page.goto(`/#/lounge?form=${CUT_ID}`);
  await expect(
    page.getByRole('heading', { name: 'This form link looks incomplete' })
  ).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('editing a standalone draft stays unlocked when previewing Bound to an event', async ({
  page,
}) => {
  await mockSupabase(page, {
    as: 'sa',
    data: {
      list_events: [
        {
          id: 'e9000000-0000-4000-8000-000000000001',
          name: 'House Townhall',
          description: 'Monthly catch-up.',
          entry_mode: 'register',
          published_at: '2026-10-01T00:00:00Z',
          starts_at: '2099-01-01T10:00:00Z',
          ends_at: '2099-01-01T12:00:00Z',
          archive: false,
          cancelled_at: null,
        },
      ],
      list_lounge_forms: [
        {
          id: DRAFT_RECRUIT,
          title: 'Standalone General Draft',
          description: 'Draft note.',
          form_kind: 'general',
          community_id: null,
          region_id: null,
          event_id: null,
          published_at: null,
          opens_at: null,
          closes_at: null,
          is_open: true,
          joins_community: false,
          can_manage: true,
          fields: baseFields,
        },
      ],
      get_available_cohorts: { current: '26F3', next: '27F1', options: ['26F3', '27F1'] },
    },
  });

  await page.goto('/#/admin?tab=forms');
  const row = page.locator('.adm-row').filter({ hasText: 'Standalone General Draft' });
  await row.getByRole('button', { name: 'Edit' }).click();
  const dlg = page.locator('dialog[open]');

  await pick(dlg, 'Scope', 'Bound to an event');
  await expect(dlg.getByRole('combobox', { name: 'Scope' })).toBeEnabled();
  await expect(dlg.getByRole('combobox', { name: 'Event' })).toBeEnabled();

  await pick(dlg, 'Scope', 'Community');
  await expect(dlg.getByRole('combobox', { name: 'Community' })).toBeVisible();
});

test('FormPage invite Try again works and a delayed submit cannot overwrite the next form', async ({
  page,
}) => {
  let inviteFails = true;
  let esportsSubmitted = false;
  let markStarted;
  let releaseSubmit;
  const submitStarted = new Promise((resolve) => {
    markStarted = resolve;
  });
  const submitPending = new Promise((resolve) => {
    releaseSubmit = resolve;
  });

  await mockSupabase(page, {
    data: {
      list_lounge_forms: () => [
        recruit(ESPORTS_RECRUIT, 'E-Sports Core Team', {
          submitted: esportsSubmitted,
          review_status: esportsSubmitted ? 'pending' : null,
          accepting_responses: true,
        }),
        recruit(CULTURAL_RECRUIT, 'Cultural Core Team', {
          submitted: false,
          accepting_responses: true,
        }),
        recruit(SCHEDULED_RECRUIT, 'Editorial Team Recruitment', {
          submitted: true,
          review_status: 'pending',
        }),
      ],
    },
  });
  await page.route('**/rest/v1/rpc/get_lounge_form_invite', (route) => {
    if (inviteFails) {
      return route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Invite lookup failed' }),
      });
    }
    const { p_form_id } = JSON.parse(route.request().postData() || '{}');
    const url =
      p_form_id === ESPORTS_RECRUIT
        ? 'https://chat.whatsapp.com/late-esports'
        : 'https://chat.whatsapp.com/retry-ok';
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(url),
    });
  });
  await page.route('**/rest/v1/rpc/submit_lounge_form', async (route) => {
    markStarted();
    await submitPending;
    esportsSubmitted = true;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        response_id: 'r1',
        invite_url: 'https://chat.whatsapp.com/late-esports',
      }),
    });
  });

  // 1. Failed invite lookup recovers when clicking "Try again".
  await page.goto(`/#/lounge/forms/${SCHEDULED_RECRUIT}`);
  const retryBtn = page.getByRole('button', { name: 'Try again' });
  await expect(retryBtn).toBeVisible();
  inviteFails = false;
  await retryBtn.click();
  await expect(page.getByRole('link', { name: /Open WhatsApp invite/i })).toHaveAttribute(
    'href',
    'https://chat.whatsapp.com/retry-ok'
  );

  // 2. Navigating A -> B while A is in flight must not corrupt B; returning to A before completion still reveals A's invite.
  await page.goto(`/#/lounge/forms/${ESPORTS_RECRUIT}`);
  await page.getByRole('button', { name: 'Send' }).click();
  await submitStarted;

  await page.goto(`/#/lounge/forms/${CULTURAL_RECRUIT}`);
  await expect(page.getByRole('heading', { name: 'Cultural Core Team' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();

  await page.goto(`/#/lounge/forms/${ESPORTS_RECRUIT}`);
  await expect(page.getByRole('heading', { name: 'E-Sports Core Team' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();

  // Fail the post-submit Lounge refresh so recovery relies on preserving the submit response itself.
  await page.route('**/rest/v1/rpc/list_lounge_forms', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Offline' }),
    })
  );

  const submitDone = page.waitForResponse((res) =>
    res.url().includes('/rest/v1/rpc/submit_lounge_form')
  );
  const refreshDone = page.waitForResponse((res) =>
    res.url().includes('/rest/v1/rpc/list_lounge_forms')
  );
  releaseSubmit();
  await submitDone;
  await refreshDone;

  await expect(page.getByRole('button', { name: 'Send' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Open WhatsApp invite/i })).toHaveAttribute(
    'href',
    'https://chat.whatsapp.com/late-esports'
  );
});
