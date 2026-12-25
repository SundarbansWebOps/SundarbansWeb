import { readFile } from 'node:fs/promises';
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

test('My certificates shows the real certificate and downloads it in one tap', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mockSupabase(page, {
    data: { list_my_awards: [{ ...FACTS, id: 'a1', signers: SIGNERS }] },
  });
  await page.goto('/#/lounge?room=certificates');
  const thumbnail = page.getByRole('img', {
    name: 'First Place, Open Mic Night: awarded to Riya Venkataraman',
  });
  await expect(thumbnail).toBeVisible();
  await expect(page.getByText('Test Deputy Secretary')).toBeVisible();
  await expect(page.getByText(/confirm/i)).toHaveCount(0);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Riya Venkataraman - First Place - Open Mic Night.pdf');
  const pdf = (await readFile(await file.path())).toString('latin1');
  // One A4 landscape page, filled by the certificate.
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
  expect(pdf).toContain('/MediaBox [0 0 841.89 595.28]');
  expect(pdf).toContain('q 841.89 0 0 595.28 0 0 cm /Im Do Q');
  await expect(page).toHaveURL(/#\/lounge/);

  // The same button is on the full-size view.
  await thumbnail.click();
  await expect(page.getByRole('link', { name: /Verify link/ })).toBeVisible();
  const again = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  await again;
  expect(errors).toEqual([]);
});

test('without any name, the certificate says what to do', async ({ page }) => {
  await mockSupabase(page, {
    data: {
      list_my_awards: [
        { ...FACTS, id: 'a1', code: null, name: null, issued_at: null, signers: [] },
      ],
    },
  });
  await page.goto('/#/lounge?room=certificates');
  await page.getByRole('button', { name: /Needs your name/ }).click();
  await expect(page.getByText(/Add your full name in Edit profile/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download PDF' })).toHaveCount(0);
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
      get_certificate: { ...FACTS, signers: SIGNERS },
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
    { email: 'riya@ds.study.iitm.ac.in', name: 'Riya Venkataraman', placement: 'first' },
    { email: 'bina@x.in', name: 'Bina Sen' },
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

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download the certificate for Riya' }).click();
  expect((await download).suggestedFilename()).toContain('Riya Venkataraman');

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
