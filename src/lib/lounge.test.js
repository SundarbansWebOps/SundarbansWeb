import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formAudienceSummary,
  formShareTo,
  formUnavailableMessage,
  groupFormsForMember,
  isFormUuid,
  isRecruitmentVisibleToMember,
  recruitmentFormsForMember,
  recruitmentState,
} from './lounge.js';

const NOW = Date.parse('2026-12-18T12:00:00Z');

test('recruitmentFormsForMember keeps only non-archived standalone recruitment forms', () => {
  const forms = [
    { id: 'r1', form_kind: 'recruitment', archived_at: null, event_id: null },
    { id: 'r2', form_kind: 'recruitment', archived_at: '2026-12-01T00:00:00Z', event_id: null },
    { id: 'r3', form_kind: 'recruitment', archived_at: null, event_id: 'ev-1' },
    { id: 'g1', form_kind: 'group', archived_at: null, event_id: null, region_id: null },
    { id: 'x1', form_kind: 'general', archived_at: null, event_id: null },
  ];
  assert.deepEqual(
    recruitmentFormsForMember(forms).map((f) => f.id),
    ['r1']
  );
  assert.deepEqual(
    groupFormsForMember(forms, 1).map((f) => f.id),
    ['g1']
  );
});

test('recruitmentState maps open, scheduled, submitted, rejected, and preview states', () => {
  assert.equal(
    recruitmentState({ published_at: '2026-12-15T00:00:00Z', accepting_responses: true }, NOW),
    'open'
  );
  assert.equal(
    recruitmentState(
      {
        published_at: '2026-12-15T00:00:00Z',
        opens_at: '2026-12-20T00:00:00Z',
        is_open: true,
        accepting_responses: false,
      },
      NOW
    ),
    'opens-later'
  );
  assert.equal(
    recruitmentState(
      {
        published_at: '2026-12-15T00:00:00Z',
        opens_at: '2026-12-18T11:59:00Z',
        closes_at: '2026-12-20T00:00:00Z',
        is_open: true,
        accepting_responses: false,
      },
      NOW
    ),
    'opens-later'
  );
  assert.equal(
    recruitmentState({ published_at: null, is_open: true, accepting_responses: false }, NOW),
    'preview-draft'
  );
  assert.equal(
    recruitmentState(
      { published_at: '2026-12-15T00:00:00Z', is_open: false, accepting_responses: false },
      NOW
    ),
    'preview-closed'
  );
  assert.equal(
    recruitmentState(
      {
        published_at: '2026-12-15T00:00:00Z',
        closes_at: '2026-12-18T11:00:00Z',
        is_open: true,
        accepting_responses: true,
      },
      NOW
    ),
    'preview-closed'
  );
  assert.equal(recruitmentState({ submitted: true, review_status: 'pending' }, NOW), 'pending');
  assert.equal(recruitmentState({ submitted: true, review_status: 'approved' }, NOW), 'approved');
  assert.equal(
    recruitmentState(
      { submitted: true, review_status: 'rejected', accepting_responses: true },
      NOW
    ),
    'rejected-fixable'
  );
  assert.equal(
    recruitmentState(
      { submitted: true, review_status: 'rejected', accepting_responses: false },
      NOW
    ),
    'rejected-closed'
  );
});

test('isRecruitmentVisibleToMember hides drafts and unsubmitted closed forms', () => {
  assert.equal(
    isRecruitmentVisibleToMember({ published_at: null, accepting_responses: false }, NOW),
    false
  );
  assert.equal(
    isRecruitmentVisibleToMember(
      { published_at: '2026-12-15T00:00:00Z', is_open: false, accepting_responses: false },
      NOW
    ),
    false
  );
  assert.equal(
    isRecruitmentVisibleToMember(
      {
        published_at: '2026-12-15T00:00:00Z',
        opens_at: '2026-12-20T00:00:00Z',
        is_open: true,
        accepting_responses: false,
      },
      NOW
    ),
    true
  );
  assert.equal(
    isRecruitmentVisibleToMember(
      { published_at: '2026-12-15T00:00:00Z', submitted: true, review_status: 'approved' },
      NOW
    ),
    true
  );
});

test('formShareTo targets event sheet for event forms and Lounge form dialog otherwise', () => {
  assert.deepEqual(formShareTo({ id: 'f1', event_id: null }), {
    path: '/lounge',
    query: { form: 'f1' },
  });
  assert.deepEqual(formShareTo({ id: 'f1', event_id: 'e1' }), {
    path: '/lounge',
    query: { view: 'events', register: 'e1' },
  });
});

test('isFormUuid accepts only a whole canonical UUID', () => {
  assert.equal(isFormUuid('b4f071c2-3155-404a-9c1e-2f3a4b5c6d7e'), true);
  assert.equal(isFormUuid('B4F071C2-3155-404A-9C1E-2F3A4B5C6D7E'), true);
  // A link cut short by a folded chat message ("Read more").
  assert.equal(isFormUuid('b4f071c2-3155-404a'), false);
  assert.equal(isFormUuid('b4f071c2-3155-404a-9c1e-2f3a4b5c6d7e…'), false);
  assert.equal(isFormUuid(' b4f071c2-3155-404a-9c1e-2f3a4b5c6d7e'), false);
  assert.equal(isFormUuid('b4f071c23155404a9c1e2f3a4b5c6d7e'), false);
  assert.equal(isFormUuid(''), false);
  assert.equal(isFormUuid(undefined), false);
  assert.equal(isFormUuid(null), false);
  assert.equal(isFormUuid(['b4f071c2-3155-404a-9c1e-2f3a4b5c6d7e']), false);
});

test('formUnavailableMessage for a missing form names no account', () => {
  const text = formUnavailableMessage(null);
  assert.match(text, /couldn’t find this form/);
  assert.doesNotMatch(text, /your account/);
});

test('formAudienceSummary says who can open a form from its placement', () => {
  const esports = { name: 'E-Sports', members_only: false };
  const girls = { name: 'Girls', members_only: true };
  assert.deepEqual(formAudienceSummary({ scope: 'house', kind: 'general' }), {
    who: 'All Sundarbans members',
    review: '',
  });
  assert.equal(
    formAudienceSummary({ scope: 'community', kind: 'general', community: esports }).who,
    'All Sundarbans members'
  );
  assert.equal(
    formAudienceSummary({ scope: 'community', kind: 'general', community: girls }).who,
    'Girls community members only'
  );
  assert.equal(
    formAudienceSummary({ scope: 'region', region: 'Chennai' }).who,
    'Chennai members only'
  );
  assert.equal(formAudienceSummary({ scope: 'event' }).who, 'Event registrants / audience');
  assert.equal(
    formAudienceSummary({ scope: 'house', cohorts: ['26F3'] }).who,
    'All Sundarbans members, filtered by selected cohorts'
  );
  assert.equal(
    formAudienceSummary({ scope: 'community', kind: 'recruitment', community: esports }).review,
    'All Sundarbans members can apply; E-Sports heads review applications.'
  );
  assert.equal(
    formAudienceSummary({
      scope: 'community',
      kind: 'recruitment',
      community: esports,
      cohorts: ['26F3'],
    }).review,
    'Sundarbans members in the selected cohorts can apply; E-Sports heads review applications.'
  );
  assert.equal(
    formAudienceSummary({ scope: 'community', kind: 'recruitment', community: girls }).review,
    'Girls community members can apply; Girls heads review applications.'
  );
  assert.equal(
    formAudienceSummary({
      scope: 'community',
      kind: 'recruitment',
      community: girls,
      cohorts: ['26F3'],
    }).review,
    'Eligible Girls community members can apply; Girls heads review applications.'
  );
  assert.equal(formAudienceSummary({ scope: 'house', kind: 'recruitment' }).review, '');
});
