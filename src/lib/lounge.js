// Member flows and organizer operations use the same database contracts. The database owns
// eligibility, publication, organizer scope and persistent state; browser hints grant no access.
let client;
const sb = async () => (client ??= (await import('./supabase.js')).supabase);
const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};
async function rpc(name, params) {
  return unwrap(await (await sb()).rpc(name, params));
}
export async function loadLounge() {
  const supabase = await sb();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const uid = data.session?.user?.id;
  if (!uid) throw new Error('Sign in to enter the Lounge.');
  const [profile, events, forms, notices, certificates, awards, regionRequests, gifts] =
    await Promise.all([
      supabase
        .from('members')
        .select(
          'id,member_code,full_name,preferred_name,gender,email,phone,region_id,tour_seen_at,group_forms_hidden,joined_groups_shown,certificate_name,certificate_name_confirmed_at,cohort,region:regions(code,name)'
        )
        .eq('id', uid)
        .single()
        .then(unwrap),
      listLoungeEvents(),
      listForms(),
      listNotices(),
      listCertificates(),
      listAwards(),
      listRegionRequests(),
      listWelcomeGifts(),
    ]);
  return { uid, profile, events, forms, notices, certificates, awards, regionRequests, gifts };
}
export const updateProfile = ({ preferred_name = null, phone = null }) =>
  rpc('update_my_profile', { p_preferred_name: preferred_name, p_phone: phone });
// Full name and gender, each only while empty; afterwards an admin corrects them.
export const completeProfile = ({ full_name = null, gender = null }) =>
  rpc('complete_my_profile', { p_full_name: full_name, p_gender: gender });
// Letters kept for this member (welcome_gifts). Decoration: if they cannot be read, the Lounge
// still opens without them.
export const listWelcomeGifts = () => rpc('list_my_welcome_gifts').catch(() => []);
export const openWelcomeGift = (id) => rpc('open_my_welcome_gift', { p_id: id });
export const markTourSeen = (seen = true) => rpc('set_my_tour_seen', { p_seen: seen });
export const setGroupFormsHidden = (hidden) =>
  rpc('set_group_forms_hidden', { p_hidden: !!hidden });
export const setJoinedGroupsShown = (shown) => rpc('set_joined_groups_shown', { p_shown: !!shown });
export const selectInitialRegion = (regionId) =>
  rpc('select_my_initial_region', { p_region_id: regionId });
export const requestRegionChange = (regionId, reason) =>
  rpc('request_my_region_change', { p_region_id: regionId, p_reason: reason });
export async function listRegionRequests() {
  return unwrap(
    await (
      await sb()
    )
      .from('member_region_requests')
      .select(
        '*, member:members!member_region_requests_member_id_fkey(full_name, preferred_name, email, member_code)'
      )
      .order('requested_at', {
        ascending: false,
      })
  );
}
export const reviewRegionRequest = (id, approve, note = '') =>
  rpc('review_region_change', { p_request_id: id, p_approve: approve, p_note: note || null });
export const listLoungeEvents = () => rpc('list_lounge_events');
export const listPublicPastEvents = () => rpc('list_public_past_events');
// Archive + past + upcoming events marked Public (each with a stage). Falls back to the older
// past-only RPC while a database without list_public_events is still deployed.
export const listPublicEvents = () => rpc('list_public_events').catch(() => listPublicPastEvents());
// PANBS: public registration for events open to all IITM BS (spec 007). Callable signed out.
// The fixed house row only labels the pop-up's house picker; it holds no answer and members never
// see it (see PANBS_DEFAULTS in admin.js).
export const isHouseRow = (field) => field?.fixed === 'house';
export const getPanbsForm = (eventId) => rpc('get_panbs_form', { p_event_id: eventId });
export const getPanbsJoinLink = (eventId) => rpc('get_panbs_join_link', { p_event_id: eventId });
export const submitPanbsRegistration = ({
  formId,
  email,
  name,
  house,
  phone = null,
  answers = {},
}) =>
  rpc('submit_panbs_registration', {
    p_form_id: formId,
    p_email: email,
    p_name: name,
    p_house: house,
    p_phone: phone || null,
    p_answers: answers,
  });
export const listFormGuests = (formId) => rpc('list_form_guests', { p_form_id: formId });
export const getAvailableCohorts = () => rpc('get_available_cohorts');
export const listForms = () => rpc('list_lounge_forms');
export const saveForm = (form) => rpc('save_lounge_form', { p_form: form });
export const submitForm = (id, answers, savePhone = false) =>
  rpc('submit_lounge_form', { p_form_id: id, p_answers: answers, p_save_phone: savePhone });
export async function getOwnFormResponse(formId, memberId) {
  return unwrap(
    await (
      await sb()
    )
      .from('form_responses')
      .select('answers,field_schema')
      .eq('form_id', formId)
      .eq('member_id', memberId)
      .maybeSingle()
  );
}
export const getFormInvite = (id) => rpc('get_lounge_form_invite', { p_form_id: id });
export const formShareTo = (form) =>
  form?.event_id
    ? { path: '/lounge', query: { view: 'events', register: form.event_id } }
    : { path: '/lounge', query: { form: form?.id } };
export const groupFormsForMember = (forms, regionId) =>
  forms.filter(
    (form) =>
      form.form_kind === 'group' &&
      !form.archived_at &&
      !form.event_id &&
      (form.region_id == null || form.region_id === regionId)
  );
export const recruitmentFormsForMember = (forms) =>
  forms.filter((form) => form.form_kind === 'recruitment' && !form.archived_at && !form.event_id);
// The admin review of a student's response: 'pending' | 'approved' | 'rejected', or null when
// not submitted (or when the database predates review, which behaves as before).
export const reviewOf = (form) => form?.review_status ?? null;
// In the group: an admin marked the student added (forms with a WhatsApp invite), or approved them
// (forms that keep the review). Joined groups leave the Lounge unless the student asks to see them.
export const isJoined = (form) => !!form?.added || reviewOf(form) === 'approved';
// On a form that tracks WhatsApp adds: 'added', 'waiting' for an admin, or null (not tracked, not
// sent, or turned down before tracking began).
export const groupAddState = (form) =>
  !form?.tracks_adds || !form?.submitted || reviewOf(form) === 'rejected'
    ? null
    : form.added
      ? 'added'
      : 'waiting';
export const ADD_STATE_TEXT = {
  added: "You're in the WhatsApp group.",
  waiting: 'Waiting for an admin to add you to the WhatsApp group.',
};
// A response is final unless an admin rejected it; a rejected one can be sent again.
export const isLocked = (form) => !!form?.submitted && reviewOf(form) !== 'rejected';
// Whether the form takes responses right now (the backend's verdict, else the open flag).
// Kept single-argument so array callbacks like `forms.some(isFixable)` never pass an index.
export const canSubmitForm = (form) =>
  !!form && (form.accepting_responses ?? form.is_open ?? false);
// Schedule-aware check used by live views that tick against a clock.
export function canSubmitFormAt(form, now = Date.now()) {
  if (!form || form.archived_at || form.is_open === false) return false;
  const pub = form.published_at ? Date.parse(form.published_at) : NaN;
  if (form.published_at !== undefined && (!Number.isFinite(pub) || pub > now)) return false;
  const opens = form.opens_at ? Date.parse(form.opens_at) : NaN;
  if (Number.isFinite(opens) && opens > now) return false;
  const closes = form.closes_at ? Date.parse(form.closes_at) : NaN;
  if (Number.isFinite(closes) && closes <= now) return false;
  return form.accepting_responses ?? true;
}
// A rejected response the student can still fix: the form has to be taking responses.
export const isFixable = (form) =>
  !!form?.submitted && reviewOf(form) === 'rejected' && canSubmitForm(form);
export function recruitmentState(form, now = Date.now()) {
  if (!form) return 'preview-closed';
  if (form.submitted) {
    const review = reviewOf(form);
    if (review === 'approved') return 'approved';
    if (review === 'rejected')
      return canSubmitFormAt(form, now) ? 'rejected-fixable' : 'rejected-closed';
    return 'pending';
  }
  if (canSubmitFormAt(form, now)) return 'open';
  const pub = form.published_at ? Date.parse(form.published_at) : NaN;
  const opens = form.opens_at ? Date.parse(form.opens_at) : NaN;
  const closes = form.closes_at ? Date.parse(form.closes_at) : NaN;
  if (!Number.isFinite(pub) || pub > now) return 'preview-draft';
  if (
    form.is_open !== false &&
    Number.isFinite(opens) &&
    (!Number.isFinite(closes) || closes > now)
  ) {
    return 'opens-later';
  }
  return 'preview-closed';
}
export function isRecruitmentVisibleToMember(form, now = Date.now()) {
  const state = recruitmentState(form, now);
  return state !== 'preview-draft' && state !== 'preview-closed';
}
// A form link carries the form's full UUID. Chat apps that fold long messages ("Read more")
// can cut it short; a prefix is never resolved to a form, so it only ever shows recovery help.
const FORM_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isFormUuid = (value) => typeof value === 'string' && FORM_UUID.test(value);

// Who can open a form, from its placement: shown live in the admin editor. `community` is the
// lookup row ({ name, members_only }), `region` the region's name.
export function formAudienceSummary({ scope, kind, community, region, cohorts } = {}) {
  let who = 'All Sundarbans members';
  if (scope === 'event') who = 'Event registrants / audience';
  else if (scope === 'region') who = `${region || 'Region'} members only`;
  else if (scope === 'community' && community?.members_only) {
    who = `${community.name} community members only`;
  }
  const hasCohorts = Array.isArray(cohorts) && cohorts.length > 0;
  if (hasCohorts) who += ', filtered by selected cohorts';
  let review = '';
  if (scope === 'community' && kind === 'recruitment' && community) {
    const applicants = community.members_only
      ? hasCohorts
        ? `Eligible ${community.name} community members`
        : `${community.name} community members`
      : hasCohorts
        ? 'Sundarbans members in the selected cohorts'
        : 'All Sundarbans members';
    review = `${applicants} can apply; ${community.name} heads review applications.`;
  }
  return { who, review };
}

export function formUnavailableMessage(form, regionId, cohort) {
  if (!form) {
    return 'We couldn’t find this form. It may be closed, unpublished, or restricted to another region or cohort.';
  }
  if (form.archived_at) return 'This form is archived.';
  if (!form.published_at) return 'This form is not published.';
  if (!form.is_open) return 'The organizer has closed this form.';
  const now = Date.now();
  if (Date.parse(form.published_at) > now) return 'This form is not published yet.';
  if (form.opens_at && Date.parse(form.opens_at) > now) return 'This form is not open yet.';
  if (form.closes_at && Date.parse(form.closes_at) <= now) {
    return 'This form’s response window has ended.';
  }
  if (form.region_id != null && form.region_id !== regionId) {
    return 'This form is for another region and is available only to members assigned to that region.';
  }
  const cohorts = Array.isArray(form.audience_cohorts) ? form.audience_cohorts : [];
  if (cohorts.length && !cohorts.includes(cohort)) {
    return 'This form is only available to members in its listed cohort.';
  }
  if (form.event_id) return 'This event form is not currently available to your account.';
  return 'This form is not accepting responses right now.';
}

// Every group the student applied to, joined ones included: the Lounge hides those (`joined`)
// unless the student switched them back on, so the switch never needs a refetch.
export async function listGroups(forms = null, regionId = null) {
  const submitted = groupFormsForMember(forms ?? (await listForms()), regionId).filter(
    (form) => form.submitted
  );
  return Promise.all(
    submitted.map(async (form) => {
      const review = {
        review_status: reviewOf(form),
        review_reason: form.review_reason ?? null,
        joined: isJoined(form),
        add_state: groupAddState(form),
      };
      // A rejected response has no invite to show: the student fills the form again.
      if (review.review_status === 'rejected') {
        return {
          id: form.id,
          name: form.group_label || form.title,
          purpose: form.group_purpose || '',
          invite_url: '',
          applied: true,
          region_id: form.region_id,
          community_id: form.community_id,
          fixable: canSubmitForm(form),
          ...review,
        };
      }
      try {
        const invite = await getFormInvite(form.id);
        return {
          id: form.id,
          name: form.group_label || form.title,
          purpose: form.group_purpose || '',
          invite_url: invite || '',
          invite_unavailable: !invite,
          applied: true,
          region_id: form.region_id,
          community_id: form.community_id,
          ...review,
        };
      } catch (error) {
        return {
          id: form.id,
          name: form.group_label || form.title,
          purpose: form.group_purpose || '',
          invite_url: '',
          invite_error: error?.message || 'Invite link is not available yet.',
          applied: true,
          region_id: form.region_id,
          community_id: form.community_id,
          ...review,
        };
      }
    })
  );
}
export const listNotices = () => rpc('list_my_notices');
export const setNoticeState = (id, { read = true, dismiss = false } = {}) =>
  rpc('set_my_notice_state', { p_announcement_id: id, p_read: read, p_dismiss: dismiss });
export const deleteNotice = (id) => rpc('delete_announcement', { p_announcement_id: id });
export const saveNotice = (notice) => rpc('save_announcement', { p_announcement: notice });
export const setNoticePublished = (id, published) =>
  rpc('set_announcement_published', { p_announcement_id: id, p_published: published });
export const listCertificates = () => rpc('list_my_certificates');
export const confirmCertificateName = (name) =>
  rpc('confirm_my_certificate_name', { p_name: name });
export const requestCertificateNameChange = (name, reason) =>
  rpc('request_certificate_name_change', { p_name: name, p_reason: reason });
export async function listCertificateNameRequests() {
  return unwrap(
    await (
      await sb()
    )
      .from('certificate_name_requests')
      .select(
        '*, member:members!certificate_name_requests_member_id_fkey(full_name, preferred_name, email, member_code)'
      )
      .order('requested_at', {
        ascending: false,
      })
  );
}
export const reviewCertificateNameRequest = (id, approve, note = '') =>
  rpc('review_certificate_name_change', {
    p_request_id: id,
    p_approve: approve,
    p_note: note || null,
  });
// Community certificates (Winner and Participation). A database without them yet has none.
export const listAwards = () =>
  rpc('list_my_awards').catch((error) => {
    if (error?.code === 'PGRST202') return [];
    throw error;
  });
// The printable certificate with its signatures, for its owner and Super Admins; null otherwise.
export const getCertificate = (code) => rpc('get_certificate', { p_code: code });

/**
 * The public record behind a printed ID, or null. Certificates from 2025–26 (SH2526…) were made by
 * hand and live in a public file; their records carry `legacy: true`.
 */
export async function verifyCertificate(id) {
  if (/^SH2526/i.test(id)) {
    const res = await fetch('/data/certificates.json');
    if (!res.ok) throw new Error('The older certificate records did not load.');
    const record = (await res.json())[id.toUpperCase()];
    return record?.valid ? { ...record, legacy: true } : null;
  }
  return rpc('verify_certificate', { p_code: id });
}
export const importAttendance = (eventId, rows, options = {}) =>
  rpc('import_event_attendance', {
    p_event_id: eventId,
    p_rows: rows,
    p_mode: options.mode ?? 'merge',
    p_source_id: options.sourceId ?? 'default',
  });
export async function listAttendance(eventId) {
  return unwrap(
    await (
      await sb()
    )
      .from('event_attendance')
      .select(
        'event_id,row_key,import_source,import_sources,email,member_id,duration_seconds,reviewed_eligible,category,imported_at'
      )
      .eq('event_id', eventId)
      .order('category')
      .order('email')
  );
}
export const releaseCertificates = (eventId) =>
  rpc('release_event_certificates', { p_event_id: eventId });
export const exportFormResponses = (formId) => rpc('export_form_responses', { p_form_id: formId });
export const exportEventRecords = (eventId) => rpc('export_event_records', { p_event_id: eventId });
export async function uploadCertificateTemplate(eventId, file) {
  const extensions = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
  const extension = extensions[file.type];
  if (!extension || file.size > 10 * 1024 * 1024)
    throw new Error('Choose a PNG, JPEG or WebP signed template under 10 MB.');
  const supabase = await sb();
  const path = `${eventId}/${crypto.randomUUID()}.${extension}`;
  unwrap(
    await supabase.storage.from('certificate-templates').upload(path, file, {
      contentType: file.type,
      upsert: false,
    })
  );
  return supabase.storage.from('certificate-templates').getPublicUrl(path).data.publicUrl;
}
