import { test, expect } from '@playwright/test';
import { mockSupabase, adminSections } from './supabase-mock.js';

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

const FACTS = {
  code: 'SH26-K7M4QX',
  name: 'Riya Venkataraman',
  kind: 'winner',
  placement: 'first',
  custom_title: null,
  community_code: 'cultural',
  event_name: 'Open Mic Night',
  event_date: '2026-12-12',
  event_end_date: null,
  team: null,
  issued_at: '2026-12-25T06:00:00Z',
};
const SIGNERS = ['Secretary', 'Deputy Secretary'].map((role) => ({
  name: `Test ${role}`,
  role: `${role}, Sundarbans House`,
  signature:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 4"><path d="M0 0h9v4z"/></svg>',
}));

test.describe('the public Verify page', () => {
  const open = async (page, id, record) => {
    const calls = await mockSupabase(page, {
      signedIn: false,
      data: { verify_certificate: record },
    });
    await page.goto(`/#/verify-certificate?id=${id}`);
    return calls;
  };

  test('shows who earned what, so a changed name gives itself away', async ({ page }) => {
    await open(page, FACTS.code, { ...FACTS, status: 'valid', cancelled_at: null });
    const card = page.getByRole('region', { name: 'Certificate record' });
    await expect(card.getByRole('heading', { name: 'Riya Venkataraman' })).toBeVisible();
    await expect(card.getByText('First Place, Open Mic Night')).toBeVisible();
    await expect(card.getByText('Verified', { exact: true })).toBeVisible();
    await expect(card.getByText('12 December 2026')).toBeVisible();
  });

  test('says plainly when a certificate was cancelled', async ({ page }) => {
    await open(page, FACTS.code, {
      ...FACTS,
      status: 'cancelled',
      cancelled_at: '2026-12-26T06:00:00Z',
    });
    await expect(page.getByText(/withdrew this certificate on 26 December 2026/)).toBeVisible();
    await expect(page.getByText('Verified', { exact: true })).toHaveCount(0);
  });

  test('does not find an unknown ID', async ({ page }) => {
    await open(page, 'SH26-ZZZZZZ', null);
    await expect(page.getByRole('heading', { name: 'No certificate with that ID' })).toBeVisible();
  });

  test('still verifies the hand-made 2025–26 certificates', async ({ page }) => {
    const calls = await open(page, 'sh2526w001', null);
    await expect(page.getByText('Verified', { exact: true })).toBeVisible();
    await expect(page.getByText('Appreciation Certificate')).toBeVisible();
    expect(calls.some((c) => c.path.endsWith('/rpc/verify_certificate'))).toBe(false);
  });
});

test('a waiting certificate asks for the name, then opens and prints', async ({ page }) => {
  let confirmed = false;
  await mockSupabase(page, {
    data: {
      // A banner notice must not hide the certificate.
      list_my_notices: [
        {
          id: 'n1',
          title: 'House meeting',
          body: 'Tonight.',
          starts_at: new Date(Date.now() - 3600_000).toISOString(),
          show_banner: true,
        },
      ],
      list_my_awards: () => [
        { ...FACTS, id: 'a1', ...(confirmed ? {} : { code: null, name: null, issued_at: null }) },
      ],
      confirm_my_certificate_name: ({ p_name }) => {
        confirmed = true;
        return p_name;
      },
      get_certificate: { ...FACTS, signers: SIGNERS },
    },
  });
  await page.goto('/#/lounge');
  await page.getByRole('button', { name: /You have a certificate waiting/ }).click();
  await expect(page.getByLabel('Name on the certificate')).toHaveValue('Riya Venkataraman');
  await page.getByRole('button', { name: 'Confirm name' }).click();
  await expect(
    page.getByRole('img', { name: 'First Place, Open Mic Night: awarded to Riya Venkataraman' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /certificate waiting/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Open to save as PDF' }).click();
  await expect(page).toHaveURL(/#\/certificate\/SH26-K7M4QX/);
  await expect(page.getByRole('button', { name: 'Save as PDF' })).toBeVisible();
  await expect(page.getByText('Test Secretary')).toBeVisible();
  // On paper only the sheet is left, on one A4 page.
  await page.emulateMedia({ media: 'print', reducedMotion: 'reduce' });
  await expect(page.getByRole('button', { name: 'Save as PDF' })).toBeHidden();
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
});

test('a certificate that is not yours does not open', async ({ page }) => {
  await mockSupabase(page, { data: { get_certificate: null } });
  await page.goto('/#/certificate/SH26-K7M4QX');
  await expect(page.getByRole('alert')).toContainText('not yours');
  await expect(page.getByRole('button', { name: 'Save as PDF' })).toHaveCount(0);
});

test('a Super Admin checks a pasted list, then gives and cancels', async ({ page }) => {
  let saved = [];
  const sent = [];
  await mockSupabase(page, {
    as: 'sa',
    data: {
      list_certificate_awards: () => ({ signers: SIGNERS, rows: saved }),
      award_certificates: ({ p_batch, p_rows, p_check_only }) => {
        sent.push({ p_batch, p_rows, p_check_only });
        if (!p_check_only)
          saved = [{ ...FACTS, id: 'a1', email: p_rows[0].email, state: 'issued' }];
        return p_rows.map((r, i) => ({
          email: r.email,
          name: ['Riya Venkataraman', null][i],
          state: ['issued', 'not_on_list'][i],
        }));
      },
      cancel_certificate_award: () => {
        saved = saved.map((r) => ({ ...r, state: 'cancelled', cancel_reason: 'Wrong place' }));
        return 'a1';
      },
    },
  });
  await page.goto('/#/admin?tab=certificates');
  await page.getByRole('button', { name: 'Check the list' }).click();
  await expect(page.getByText('Enter the event name.')).toBeVisible();
  expect(sent).toEqual([]);

  await page.getByLabel('Event name').fill('Open Mic Night');
  await page.getByLabel('Event date').fill('2026-12-12');
  await page
    .getByLabel(/^Students/)
    .fill('Riya\tVenkataraman\triya@ds.study.iitm.ac.in\t1st\nBina\tSen\tbina@x.in\t');
  await page.getByRole('button', { name: 'Check the list' }).click();
  await expect(page.getByText('Not on the house list')).toBeVisible();
  await expect(page.getByRole('img', { name: /First Place, Open Mic Night/ })).toBeVisible();
  expect(sent[0].p_check_only).toBe(true);
  expect(sent[0].p_rows).toEqual([
    { email: 'riya@ds.study.iitm.ac.in', placement: 'first' },
    { email: 'bina@x.in' },
  ]);

  // Editing the list after checking takes the Give button away.
  await page.getByLabel('Event name').fill('Open Mic Night 2');
  await expect(page.getByRole('button', { name: 'Give 1 certificate' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Check the list' }).click();
  await page.getByRole('button', { name: 'Give 1 certificate' }).click();
  await page.getByRole('button', { name: 'Give certificates' }).click();
  await expect(page.getByText('Gave 1 certificate. 1 issued now')).toBeVisible();
  expect(sent.at(-1)).toMatchObject({
    p_check_only: false,
    p_batch: { event_name: 'Open Mic Night 2', event_end_date: null },
  });

  await page.getByRole('button', { name: 'Cancel the certificate for Riya' }).click();
  await page.getByLabel(/Reason/).fill('Wrong place');
  await page.getByRole('button', { name: 'Cancel certificate', exact: true }).click();
  await expect(page.getByRole('cell', { name: /Cancelled/ })).toBeVisible();
});

test('organizers have no Certificates section', async ({ page }) => {
  await mockSupabase(page, { as: 'rc' });
  await page.goto('/#/admin?tab=certificates');
  await expect(adminSections(page).getByRole('button', { name: 'Events' })).toBeVisible();
  await expect(adminSections(page).getByRole('button', { name: 'Certificates' })).toHaveCount(0);
});
