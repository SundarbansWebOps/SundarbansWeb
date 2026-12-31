import { decodeFileAnswer } from './form-files.js';
// Admin lounge data: every call goes through Supabase as the signed-in organizer, and
// the database decides what they may see or change (row-level security plus the RPC checks).
// Changes to a student's record are requests; a different Super Admin approves them.
// Student region corrections are reviewed by the current-region RC or a Super Admin (Q15).
import { supabase } from './supabase.js';
import { auth, isHead, isRc, isSuperAdmin, isWebOps } from './auth.js';
import {
  isHouseRow,
  exportEventRecords as loungeExportEventRecords,
  exportFormResponses as loungeExportFormResponses,
  listFormGuests as loungeListFormGuests,
  getAvailableCohorts as loungeGetAvailableCohorts,
  importAttendance as loungeImportAttendance,
  listAttendance as loungeListAttendance,
  listCertificateNameRequests as loungeListCertificateNameRequests,
  listForms as loungeListForms,
  listRegionRequests as loungeListRegionRequests,
  releaseCertificates as loungeReleaseCertificates,
  reviewCertificateNameRequest as loungeReviewCertificateNameRequest,
  reviewRegionRequest as loungeReviewRegionRequest,
  saveForm as loungeSaveForm,
  saveNotice as loungeSaveNotice,
  deleteNotice as loungeDeleteNotice,
  setNoticePublished as loungeSetNoticePublished,
  uploadCertificateTemplate as loungeUploadCertificateTemplate,
} from './lounge.js';

const unwrap = ({ data, error, count }) => {
  if (error) throw error;
  return count === undefined || count === null ? data : { data, count };
};

const asList = (data) => (Array.isArray(data) ? data : []);

export const PAGE = 50;
export const FORM_FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'phone',
  'select',
  'checkbox',
  'multiselect',
];
export const PREFILL_KEYS = ['name', 'phone', 'email'];
// The questions every PAN BS registration asks first (spec 007). They live in the form's field
// list marked `fixed`, so organizers can reword them; the public pop-up and the server still own
// how they are answered. Name, email and phone prefill like any question. The house row is never
// answered as a question: the pop-up sends the house separately, and members never see it.
// Its options mirror private.iitm_houses() only so the server's select validation accepts the row.
// Level is an ordinary required dropdown (guests and members answer it like any question); its
// options are fixed to BS_LEVELS.
export const BS_LEVELS = ['Foundation', 'Diploma', 'Degree'];
export const PANBS_DEFAULTS = [
  { fixed: 'name', key: 'name', label: 'Name', type: 'text', prefill: 'name', required: true },
  {
    fixed: 'email',
    key: 'email',
    label: 'Student email',
    type: 'email',
    prefill: 'email',
    required: true,
  },
  { fixed: 'house', key: 'house', label: 'Your house', type: 'select', required: false },
  {
    fixed: 'phone',
    key: 'phone',
    label: 'Phone',
    type: 'phone',
    prefill: 'phone',
    required: false,
  },
  {
    fixed: 'level',
    key: 'level',
    label: 'Level',
    type: 'select',
    required: true,
    options: BS_LEVELS,
  },
];
// Every other event-bound form starts with the same questions minus the house (no house picker
// outside PAN BS). Same `fixed` marking: organizers reword them but cannot remove or reorder them.
export const EVENT_DEFAULTS = PANBS_DEFAULTS.filter((d) => d.fixed !== 'house');
export const IITM_HOUSES = [
  'Bandipur',
  'Corbett',
  'Gir',
  'Kanha',
  'Kaziranga',
  'Namdapha',
  'Nallamala',
  'Nilgiri',
  'Pichavaram',
  'Saranda',
  'Sundarbans',
  'Wayanad',
  'Not allotted yet',
];
export const MEET_ELIGIBLE_SECONDS = 1200;
export const TEMPLATE_MAX_BYTES = 10485760;
export const TEMPLATE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const REQUEST_LABEL = {
  event_publish: 'Publish house-wide event',
  form_publish: 'Publish form',
  form_delete: 'Remove form',
  member_deletion: 'Delete member',
  member_blacklist: 'Blacklist member',
  member_hard_delete: 'Erase permanently',
  member_profile_update: 'Edit details',
  member_contact_change: 'Change login email',
  member_status_change: 'Change status',
  position_change: 'Change position',
  community_record_update: 'Edit community record',
  community_record_deletion: 'Delete community record',
  community_tag_removal: 'Remove from community',
};

export const POSITION_LABEL = { rc: 'Regional Coordinator', head: 'Head', co_head: 'Co-Head' };
export const STATUS_ACTION_LABEL = {
  suspend: 'Suspend',
  reinstate: 'Reinstate',
  restore: 'Restore',
  lift_blacklist: 'Lift blacklist',
};

export function isInternationalRegion(region) {
  return region?.code === 'international' || /^international$/i.test(region?.name ?? '');
}

export function fieldKeyFromLabel(label, used = []) {
  let key = String(label || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  if (!/^[a-z]/.test(key)) key = `f_${key}`.slice(0, 64);
  if (!key) key = 'field';
  let out = key;
  let n = 2;
  while (used.includes(out)) {
    out = `${key.slice(0, 60)}_${n}`;
    n += 1;
  }
  return out;
}

// Lookups

export async function loadLookups() {
  const [regions, communities] = await Promise.all([
    supabase.from('regions').select('id, code, name').order('code'),
    supabase.from('communities').select('id, code, name, members_only').order('id'),
  ]);
  return { regions: unwrap(regions), communities: unwrap(communities) };
}

// The audience line for an item a members-only community owns, or null for an ordinary
// community (whose items reach every matching house member). The database enforces it.
export function membersOnlyAudience(lookups, communityId) {
  const community = lookups?.communities?.find((c) => c.id === communityId);
  return community?.members_only ? `Only ${community.name} Community members` : null;
}

// Overview counts (each one already scoped by the database).

// RC: pending counts their own requests; Super Admin: the whole queue (RLS decides).
export async function loadCounts() {
  const head = { count: 'exact', head: true };
  const now = new Date().toISOString();
  const [members, roster, events, pending] = await Promise.all([
    supabase.from('members').select('id', head).neq('account_status', 'deleted'),
    supabase.from('member_roster').select('email', head),
    supabase.from('events').select('id', head).is('deleted_at', null).gte('ends_at', now),
    supabase.from('approval_requests').select('id', head).eq('status', 'pending'),
  ]);
  for (const result of [members, roster, events, pending]) if (result.error) throw result.error;
  return {
    members: members.count ?? 0,
    roster: roster.count ?? 0,
    events: events.count ?? 0,
    pending: pending.count ?? 0,
  };
}

// Students

// The one Students list: signed-in students and roster students who have not signed in yet,
// scoped by the database (Super Admin: all; RC: own region; Head/Co-Head: own community's tags).
// Each row has kind 'member' or 'roster' and the community ids the caller may see.
export async function listStudents({
  query = '',
  status = 'current',
  regionId = null,
  communityId = null,
  page = 0,
} = {}) {
  return unwrap(
    await supabase.rpc('list_students', {
      p_query: query || null,
      p_status: status,
      p_region: regionId,
      p_community: communityId,
      p_offset: page * PAGE,
    })
  );
}

const MEMBER_COLS =
  'id, member_code, full_name, preferred_name, email, phone, gender, region_id, account_status, deleted_at, created_at, last_login_at';

export async function searchMembers(query, includeDeleted = false) {
  return unwrap(
    await supabase.rpc('search_members', { p_query: query, p_include_deleted: includeDeleted })
  );
}

// House-wide exact-email check for any admin. The database audits every lookup.
export async function lookupEmail(email) {
  return unwrap(await supabase.rpc('admin_lookup_email', { p_email: email }));
}

// Super Admin search of the student directory (name, email or phone). Audited by the database.
export async function searchDirectory(query) {
  return unwrap(await supabase.rpc('search_student_directory', { p_query: query }));
}

export async function getMember(id) {
  const [m, pos, reg] = await Promise.all([
    supabase.from('members').select(MEMBER_COLS).eq('id', id).maybeSingle(),
    supabase
      .from('admin_assignments')
      .select('id, position, region_id, community_id, started_at')
      .eq('member_id', id)
      .is('ended_at', null)
      .maybeSingle(),
    supabase
      .from('regional_registrations')
      .select('answers, updated_at')
      .eq('member_id', id)
      .maybeSingle(),
  ]);
  const member = unwrap(m);
  return { member, position: pos.error ? null : pos.data, regional: reg.error ? null : reg.data };
}

// Requests about a student

export const requestUpdate = (memberId, changes, reason) =>
  supabase
    .rpc('request_member_update', { p_member_id: memberId, p_changes: changes, p_reason: reason })
    .then(unwrap);
export const requestDeletion = (memberId, reason) =>
  supabase.rpc('request_member_deletion', { p_member_id: memberId, p_reason: reason }).then(unwrap);
export const requestBlacklist = (memberId, reason) =>
  supabase.rpc('request_blacklist', { p_member_id: memberId, p_reason: reason }).then(unwrap);
export const requestStatus = (memberId, action, reason) =>
  supabase
    .rpc('request_status_change', { p_member_id: memberId, p_action: action, p_reason: reason })
    .then(unwrap);
export const requestPosition = (memberId, action, position, communityId, reason) =>
  supabase
    .rpc('request_position_change', {
      p_member_id: memberId,
      p_action: action,
      p_position: position ?? null,
      p_community_id: communityId ?? null,
      p_reason: reason,
    })
    .then(unwrap);
// Login email: one Super Admin files, another approves through change-member-contact.
export const requestContactChange = (memberId, email, reason) =>
  supabase
    .rpc('request_contact_change', { p_member_id: memberId, p_email: email, p_reason: reason })
    .then(unwrap);
export const requestHardDelete = (memberId, reason) =>
  supabase.rpc('request_hard_delete', { p_member_id: memberId, p_reason: reason }).then(unwrap);

// Roster (students who have not signed in yet)

export const rosterAdd = (row) =>
  supabase
    .rpc('roster_add', {
      p_email: row.email,
      p_full_name: row.full_name || null,
      p_phone: row.phone || null,
      p_region_id: row.region_id || null,
      p_gender: row.gender || null,
    })
    .then(unwrap);
export const rosterAddMany = (rows) =>
  supabase.rpc('roster_add_many', { p_rows: rows }).then(unwrap);
export const rosterRemove = (email) =>
  supabase.rpc('roster_remove', { p_email: email }).then(unwrap);

// Community tags, by email. A Super Admin adds and removes them; approving a response on a join
// form also adds one. A Head or Co-Head asks a Super Admin to remove one through Requests.

export const COMMUNITY_ADD_MAX = 2000;

export const addCommunityMembers = (communityId, emails) =>
  supabase
    .rpc('add_community_members', { p_community_id: communityId, p_emails: emails })
    .then(unwrap);
export const removeCommunityMember = (communityId, email) =>
  supabase
    .rpc('remove_community_member', { p_community_id: communityId, p_email: email })
    .then(unwrap);
export const requestTagRemoval = (communityId, email, reason) =>
  supabase
    .rpc('request_community_tag_removal', {
      p_community_id: communityId,
      p_email: email,
      p_reason: reason,
    })
    .then(unwrap);

// Every distinct address in pasted text: one per line, or separated by commas, tabs or spaces.
// Words without an @ (a header, a name copied beside the email) are left out; the server
// reports anything else it cannot accept.
export function emailsFromText(text) {
  const seen = new Set();
  for (const token of String(text ?? '').split(/[\s,;]+/)) {
    const email = normalizeEmail(token.replace(/^[<"']+|[>"']+$/g, ''));
    if (email.includes('@')) seen.add(email);
  }
  return [...seen];
}

// A CSV with an "Email Address" column (a Google Form export) or an "Email" column.
export function emailsFromCsv(rows) {
  const headers = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const i = ['email address', ...HEADER_ALIASES.email]
    .map((name) => headers.indexOf(name))
    .find((index) => index >= 0);
  if (i === undefined) return { emails: [], error: 'The CSV needs an Email Address column.' };
  return {
    emails: emailsFromText(
      rows
        .slice(1)
        .map((r) => r[i] ?? '')
        .join('\n')
    ),
    error: '',
  };
}

function regionIdFrom(value, regions) {
  if (!value) return null;
  const key = String(value).trim().toLowerCase();
  if (!key) return null;
  const byCode = new Map(regions.map((r) => [r.code.toLowerCase(), r.id]));
  const byName = new Map(regions.map((r) => [r.name.toLowerCase(), r.id]));
  return byCode.get(key) ?? byName.get(key) ?? null;
}

// Gender is stored as Female or Male (members_gender_choice). Spreadsheets say it many ways.
export const GENDER_OPTIONS = [
  { value: '', label: 'Not set' },
  { value: 'Female', label: 'Female' },
  { value: 'Male', label: 'Male' },
];
const GENDER_WORDS = {
  f: 'Female',
  female: 'Female',
  girl: 'Female',
  m: 'Male',
  male: 'Male',
  boy: 'Male',
};
// '' and unknown words both give null; gender_error names the unknown one.
const genderFields = (raw) => {
  const gender = raw ? (GENDER_WORDS[raw.toLowerCase()] ?? null) : null;
  return { gender, gender_error: raw && !gender ? `Unknown gender: ${raw}` : null };
};

// One student per line, tab- or comma-separated: email[, full name][, phone][, region][, gender].
// Name, phone, region and gender may be left empty. Spreadsheet copies paste as tabs.
export function parseRosterPaste(text, regions) {
  return text
    .split(/\r?\n/)
    .map((line) => line.split(line.includes('\t') ? '\t' : ',').map((c) => c.trim()))
    .filter((c) => c.length >= 1 && c[0] && !/^e-?mail$/i.test(c[0]))
    .map(([email, full_name, phone, region, gender]) => ({
      email,
      full_name: full_name || null,
      phone: phone || null,
      region_id: regionIdFrom(region, regions),
      region_error:
        isSuperAdmin.value && region && !regionIdFrom(region, regions)
          ? `Unknown region: ${region}`
          : null,
      ...genderFields(gender),
    }));
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let q = false;
  const pushCell = () => {
    row.push(cell);
    cell = '';
  };
  const pushRow = () => {
    if (row.some((c) => c.trim())) rows.push(row.map((c) => c.trim()));
    row = [];
  };
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') pushCell();
    else if (ch === '\n') {
      pushCell();
      pushRow();
    } else if (ch !== '\r') cell += ch;
  }
  pushCell();
  pushRow();
  return rows;
}

const HEADER_ALIASES = {
  email: ['email', 'e-mail', 'student_email', 'student email', 'mail'],
  full_name: ['full name', 'name', 'full_name', 'student name', 'student_name'],
  phone: ['phone', 'mobile', 'whatsapp', 'phone number'],
  region: ['region', 'allocated_region', 'allocated region', 'house region'],
  gender: ['gender'],
};

function headerIndex(headers, aliases) {
  const lower = headers.map((h) => h.toLowerCase());
  for (const a of aliases) {
    const i = lower.indexOf(a);
    if (i >= 0) return i;
  }
  return -1;
}

export function suggestRosterMapping(headers) {
  return {
    email: headerIndex(headers, HEADER_ALIASES.email),
    full_name: headerIndex(headers, HEADER_ALIASES.full_name),
    phone: headerIndex(headers, HEADER_ALIASES.phone),
    region: headerIndex(headers, HEADER_ALIASES.region),
    gender: headerIndex(headers, HEADER_ALIASES.gender),
  };
}

export function rowsFromRosterCsv(rows, mapping, regions) {
  if (!rows.length) return [];
  const [headers, ...body] = rows;
  const col = (name, line) => {
    const i = mapping[name];
    return i >= 0 ? (line[i] ?? '').trim() : '';
  };
  const seen = new Map();
  const out = [];
  for (const line of body) {
    const email = col('email', line).toLowerCase();
    if (!email) continue;
    const rawRegion = col('region', line);
    const row = {
      email,
      full_name: col('full_name', line) || null,
      phone: col('phone', line) || null,
      region_id: regionIdFrom(rawRegion, regions),
      region_error:
        isSuperAdmin.value && rawRegion && !regionIdFrom(rawRegion, regions)
          ? `Unknown region: ${rawRegion}`
          : null,
      ...genderFields(col('gender', line)),
      _headers: headers,
      _raw: line,
    };
    if (seen.has(email)) {
      row.duplicate = true;
    } else {
      seen.set(email, row);
    }
    out.push(row);
  }
  return out;
}

export function toCsv(rows, columns) {
  const esc = (v) => {
    let s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    // Member-typed text must never run as a spreadsheet formula.
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const cols = columns ?? [
    ...new Set(rows.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : []))),
  ];
  const columnKey = (column) => (typeof column === 'object' ? column.key : column);
  const columnLabel = (column) => (typeof column === 'object' ? column.label : column);
  return [
    cols.map((column) => esc(columnLabel(column))).join(','),
    ...rows.map((r) => cols.map((column) => esc(r?.[columnKey(column)])).join(',')),
  ].join('\n');
}

export function downloadCsv(filename, rows, columns) {
  const blob = new Blob([toCsv(rows, columns)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function flattenExportRows(value) {
  if (Array.isArray(value)) {
    return value.map((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return { value: row };
      const out = {};
      for (const [k, v] of Object.entries(row)) {
        out[k] = v && typeof v === 'object' ? JSON.stringify(v) : v;
      }
      return out;
    });
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([section, rows]) =>
      flattenExportRows(rows).map((row) => ({ section, ...row }))
    );
  }
  return [];
}

// Events

const EVENT_COLS =
  'id, name, description, registration_link, gmail_link, starts_at, ends_at, community_id, region_id, published_at, audience_cohorts, attendance_mode, certificate_template_url, certificates_released_at, archive, source_key, display_date, image_url, event_type, wing, location, image_width, image_height, attendee_count, attendee_display, cancelled_at, deleted_at, created_at, updated_at, is_public, panbs, entry_mode, created_by';

async function countByKey(table, col, ids) {
  if (!ids.length) return new Map();
  const counts = new Map();
  for (let from = 0; ; from += 1000) {
    const res = await supabase
      .from(table)
      .select(col)
      .in(col, ids)
      .range(from, from + 999);
    if (res.error) return null;
    const page = res.data || [];
    for (const row of page) {
      const k = row[col];
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    if (page.length < 1000) break;
  }
  return counts;
}

export async function listEvents({ view = 'upcoming' } = {}) {
  const now = new Date().toISOString();
  let q = supabase.from('events').select(EVENT_COLS).is('deleted_at', null);
  if (view === 'drafts') {
    q = q.is('published_at', null).order('updated_at', { ascending: false }).order('id');
  } else if (view === 'past') {
    q = q.not('published_at', 'is', null).order('starts_at', { ascending: false }).order('id');
  } else {
    q = q
      .not('published_at', 'is', null)
      .eq('archive', false)
      .gte('ends_at', now)
      .order('starts_at')
      .order('id');
  }
  const rows = [];
  for (let from = 0; ; from += 200) {
    const page = unwrap(await q.range(from, from + 199));
    rows.push(...page);
    if (page.length < 200) break;
  }
  const visible =
    view === 'past' ? rows.filter((e) => e.archive || (e.ends_at && e.ends_at < now)) : rows;
  const countableIds = visible
    .filter((e) => e.entry_mode !== 'open' && canManageEvent(e))
    .map((e) => e.id);
  // House-wide drafts an RC, Head or Web Ops asked to publish (RLS: requesters see their own; Super
  // Admins and Web Ops see all, so `mine` decides who may cancel).
  const [pending, regCounts] = await Promise.all([
    supabase
      .from('approval_requests')
      .select('id, target_event_id, requested_by')
      .eq('type', 'event_publish')
      .eq('status', 'pending')
      .then(unwrap),
    countByKey('event_registrations', 'event_id', countableIds),
  ]);
  const pendingByEvent = new Map(pending.map((r) => [r.target_event_id, r]));
  return visible.map((event) => {
    const req = pendingByEvent.get(event.id);
    const managed = canManageEvent(event);
    return {
      ...event,
      can_manage: managed,
      registration_count:
        regCounts && managed && event.entry_mode !== 'open' ? (regCounts.get(event.id) ?? 0) : null,
      pending_request_id: req?.id ?? null,
      pending_request_mine: !!req && req.requested_by === auth.profile?.id,
    };
  });
}

// An RC's, Web Ops member's or (members-only community) Head's own unpublished house-wide draft; once a Super Admin publishes it,
// only they manage it.
export const isMyHouseDraft = (event) =>
  (isRc.value || isHead.value || isWebOps.value) &&
  event.region_id == null &&
  event.community_id == null &&
  !event.published_at &&
  event.created_by === auth.profile?.id;

// RLS can expose events to members who may read public history. Keep organizer actions
// aligned with the dashboard scope while the RPC remains the authoritative write check.
export function canManageEvent(event) {
  if (!event || !auth.dashboard) return false;
  if (isSuperAdmin.value) return true;
  if (isWebOps.value) return isMyHouseDraft(event);
  if (isRc.value)
    return (
      (event.region_id === auth.dashboard.region_id && event.community_id == null) ||
      isMyHouseDraft(event)
    );
  if (isHead.value)
    return (
      (event.community_id === auth.dashboard.community_id && event.region_id == null) ||
      isMyHouseDraft(event)
    );
  return false;
}

export async function saveEvent(event, { publish = false, unpublish = false } = {}) {
  const row = {
    name: event.name,
    description: event.description || null,
    registration_link: event.registration_link || null,
    gmail_link: event.gmail_link || null,
    starts_at: event.starts_at || null,
    ends_at: event.ends_at || null,
    community_id: event.community_id || null,
    region_id: event.region_id || null,
    audience_cohorts: event.audience_cohorts ?? [],
    attendance_mode: event.attendance_mode || 'meet',
    certificate_template_url:
      event.entry_mode === 'open' && !event.certificates_released_at
        ? null
        : event.certificate_template_url || null,
    archive: !!event.archive,
    source_key: event.source_key || null,
    display_date: event.display_date || null,
    image_url: event.image_url || null,
    event_type: event.event_type || null,
    wing: event.wing || null,
    location: event.location || null,
    image_width: event.image_width || null,
    image_height: event.image_height || null,
    attendee_count: event.attendee_count ?? null,
    attendee_display: event.attendee_display || null,
    is_public: !!event.is_public,
    panbs: !!event.panbs,
    entry_mode: event.entry_mode === 'open' ? 'open' : 'register',
  };
  if (publish) row.published_at = new Date().toISOString();
  else if (unpublish) row.published_at = null;
  else if (event.published_at) row.published_at = event.published_at;
  const q = event.id
    ? supabase.from('events').update(row).eq('id', event.id).select('id')
    : supabase.from('events').insert(row).select('id');
  const data = unwrap(await q);
  if (!data?.length) throw new Error('This event could not be saved. Reload and try again.');
  return data[0].id;
}

export async function setEventCancelled(id, cancelled) {
  return unwrap(
    await supabase
      .from('events')
      .update({ cancelled_at: cancelled ? new Date().toISOString() : null })
      .eq('id', id)
      .select('id')
  );
}

export async function deleteEvent(id) {
  return unwrap(await supabase.rpc('soft_delete_event', { p_event_id: id, p_deleted: true }));
}

// Other events starting on the same day in India, drafts included, as far as the caller may see them:
// shown before publishing so nobody puts out a second copy of an event.
export async function eventsOnSameDay({ id, starts_at }) {
  const day = new Date(starts_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const from = new Date(`${day}T00:00:00+05:30`);
  const rows = await supabase
    .from('events')
    .select('id, name, starts_at, ends_at, published_at, community_id, region_id, panbs')
    .is('deleted_at', null)
    .is('cancelled_at', null)
    .eq('archive', false)
    .gte('starts_at', from.toISOString())
    .lt('starts_at', new Date(from.getTime() + 864e5).toISOString())
    .order('starts_at')
    .then(unwrap);
  return rows.filter((e) => e.id !== id);
}

// House-wide drafts by RCs, Heads and Web Ops go live only when a Super Admin approves this request.
export const requestEventPublish = (eventId, reason) =>
  supabase
    .rpc('request_event_publish', { p_event_id: eventId, p_reason: reason || null })
    .then(unwrap);

// Event posters: sign-event-image checks the caller may manage the event and signs an upload
// into its own Cloudinary folder; the file then goes straight to Cloudinary. The saved URL uses
// the site's standard delivery transform, so img.card/thumb/full in events.js size it as usual.
export const POSTER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const POSTER_MAX_BYTES = 10 * 1024 * 1024;
const POSTER_DELIVERY = 'f_auto,q_auto:good,w_1000,c_limit';

export async function uploadEventPoster(eventId, file) {
  if (!eventId) throw new Error('Save the event as a draft before adding a poster.');
  if (!POSTER_TYPES.includes(file?.type)) throw new Error('Use a JPG, PNG or WebP image.');
  if (file.size > POSTER_MAX_BYTES) throw new Error('The image is larger than 10 MB.');
  const sig = await invoke('sign-event-image', { event_id: eventId });
  const body = new FormData();
  body.append('file', file);
  for (const k of [
    'api_key',
    'timestamp',
    'signature',
    'folder',
    'allowed_formats',
    'transformation',
  ])
    body.append(k, sig[k]);
  const res = await fetch(sig.upload_url, { method: 'POST', body });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out?.error?.message || 'Cloudinary refused the image.');
  return {
    image_url: `https://res.cloudinary.com/${sig.cloud_name}/image/upload/${POSTER_DELIVERY}/v${out.version}/${out.public_id}.${out.format}`,
    image_width: out.width,
    image_height: out.height,
  };
}

export async function uploadCertificateTemplate(eventId, file) {
  if (!eventId) throw new Error('Save the event before attaching a signed template.');
  return loungeUploadCertificateTemplate(eventId, file);
}

// Cohorts (India calendar; Q20–Q24). RPC is the live source; the local calendar matches the SQL.

function indiaYmd(at = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  })
    .formatToParts(at)
    .reduce((acc, p) => {
      acc[p.type] = p.value;
      return acc;
    }, {});
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

export function currentCohort(at = new Date()) {
  const { year, month } = indiaYmd(at);
  const term = month < 5 ? '1' : month < 9 ? '2' : '3';
  return `${String(year).slice(-2)}F${term}`;
}

export function nextCohort(at = new Date()) {
  const { year, month } = indiaYmd(at);
  const nextYear = month < 9 ? year : year + 1;
  const nextMonth = month < 5 ? 5 : month < 9 ? 9 : 1;
  return currentCohort(new Date(`${nextYear}-${String(nextMonth).padStart(2, '0')}-01T06:00:00Z`));
}

export function cohortCalendar(at = new Date()) {
  const current = currentCohort(at);
  const next = nextCohort(at);
  const options = [];
  for (let year = 2017; year <= 2100; year += 1) {
    for (const term of [1, 2, 3]) {
      const code = `${String(year).slice(-2)}F${term}`;
      options.push(code);
      if (code === next) return { current, next, options };
    }
  }
  return { current, next, options };
}

export async function getAvailableCohorts() {
  try {
    const data = await loungeGetAvailableCohorts();
    if (data?.options?.length) return data;
  } catch {
    /* calendar below matches the SQL rollover */
  }
  return cohortCalendar();
}

export function termsForYear(year, cohorts) {
  const yy = String(year).slice(-2);
  return ['1', '2', '3'].filter((t) => cohorts.options.includes(`${yy}F${t}`)).map((t) => `F${t}`);
}

export function yearFromCohort(code) {
  const yy = Number(String(code).slice(0, 2));
  if (Number.isNaN(yy)) return null;
  return 2000 + yy;
}

// Forms use lounge.js adapters, with list and export results normalized to arrays.

// Web Ops reads every form (lounge_forms read policy), but list_lounge_forms returns only the
// forms they manage. The Web Ops view treats a form as theirs only when it is their own house
// draft or sits on their own draft event: a member who also holds a position keeps those powers
// in the database, but this view does not offer them (Events works the same way).
async function webOpsForms() {
  const [rows, managed] = await Promise.all([
    supabase
      .from('lounge_forms')
      .select('*, event:events(region_id, community_id, published_at, created_by)')
      .order('created_at', { ascending: false })
      .then(unwrap),
    loungeListForms().then(asList),
  ]);
  const byId = new Map(managed.filter((f) => f.can_manage).map((f) => [f.id, f]));
  return rows.map(({ event, ...f }) =>
    byId.has(f.id) && isMyHouseDraft(f.event_id ? event || {} : f)
      ? byId.get(f.id)
      : { ...f, submitted: false, can_manage: false, accepting_responses: false }
  );
}

export async function listForms() {
  const [forms, pending] = await Promise.all([
    isWebOps.value ? webOpsForms() : loungeListForms().then(asList),
    // Forms waiting for a Super Admin (RLS: the requester sees their own; Super Admins and Web Ops all).
    supabase
      .from('approval_requests')
      .select('id, target_form_id, type, requested_by')
      .in('type', ['form_publish', 'form_delete'])
      .eq('status', 'pending')
      .then(unwrap),
  ]);
  const managedIds = forms.filter((f) => f.can_manage !== false).map((f) => f.id);
  const respCounts = await countByKey('form_responses', 'form_id', managedIds);
  const pendingByForm = new Map(pending.map((r) => [r.target_form_id, r]));
  return forms.map((f) => {
    const req = pendingByForm.get(f.id);
    return {
      ...f,
      response_count: respCounts && f.can_manage !== false ? (respCounts.get(f.id) ?? 0) : null,
      pending_request_id: req?.id ?? null,
      pending_request_type: req?.type ?? null,
      pending_request_mine: !!req && req.requested_by === auth.profile?.id,
    };
  });
}

// Web Ops team (spec 009). The WebAdmin adds, any Super Admin ends; the database checks both.
export const listWebOps = () => supabase.rpc('list_web_ops').then(unwrap);
export const addWebOps = (email) => supabase.rpc('add_web_ops', { p_email: email }).then(unwrap);
export const endWebOps = (memberId) =>
  supabase.rpc('end_web_ops', { p_member_id: memberId }).then(unwrap);

// Community certificates. Only a Super Admin gets past the database's checks.
export const listCertificateAwards = () => supabase.rpc('list_certificate_awards').then(unwrap);
/** Checks the list, or with `checkOnly: false` issues it. Answers { email, name, state } per row. */
export const awardCertificates = (batch, rows, { checkOnly }) =>
  supabase
    .rpc('award_certificates', { p_batch: batch, p_rows: rows, p_check_only: checkOnly })
    .then(unwrap);
export const cancelCertificateAward = (id, reason) =>
  supabase.rpc('cancel_certificate_award', { p_id: id, p_reason: reason }).then(unwrap);

export const formFileLink = (id) => `${location.origin}/#/admin/files/${id}`;

export const getFormDriveFolder = (formId) =>
  supabase.rpc('get_form_drive_folder', { p_form_id: formId }).then(unwrap);

export const saveFormBanner = (formId, url, alt = null) =>
  supabase
    .rpc('save_lounge_form_banner', { p_form_id: formId, p_url: url, p_alt: alt })
    .then(unwrap);

export const saveForm = (form) => loungeSaveForm(form);

export const boundFormForEvent = (forms, eventId) =>
  eventId ? (forms.find((f) => f.event_id === eventId) ?? null) : null;

export const formQuestionCount = (form) => (form?.fields || []).length;

export function formNeedsPublishApproval(form, events = []) {
  if (isSuperAdmin.value) return false;
  if (isWebOps.value || form.community_id) return true;
  if (!form.event_id) return false;
  return events.find((event) => event.id === form.event_id)?.community_id != null;
}

export function loungeFormWritePayload(form, overrides = {}) {
  return {
    id: form.id,
    title: form.title,
    description: form.description || null,
    fields: form.fields || [],
    region_id: form.region_id ?? null,
    community_id: form.community_id ?? null,
    event_id: form.event_id ?? null,
    joins_community: !!form.joins_community,
    is_open: form.is_open !== false,
    published_at: form.published_at || null,
    opens_at: form.opens_at ?? null,
    closes_at: form.closes_at ?? null,
    audience_cohorts: form.audience_cohorts ?? [],
    form_kind: form.form_kind || 'general',
    group_label: form.group_label || null,
    group_purpose: form.group_purpose || null,
    archived_at: form.archived_at || null,
    source_url: form.source_url || null,
    ...overrides,
  };
}

export async function syncBoundEventForm(event, { publish = false, unpublish = false } = {}) {
  const bound = boundFormForEvent(await listForms(), event.id);
  if (!bound) return null;
  // A plain save leaves a form that is waiting for a Super Admin alone: it is frozen, and approving
  // the event publishes it. Publishing or unpublishing still tries, so a conflict surfaces.
  if (bound.pending_request_id && !isSuperAdmin.value && !publish && !unpublish) return bound;
  const published_at = publish
    ? new Date().toISOString()
    : unpublish
      ? null
      : bound.published_at || null;
  const payload = loungeFormWritePayload(bound, {
    title: event.name,
    description: event.description || null,
    event_id: event.id,
    region_id: null,
    community_id: null,
    published_at,
  });
  if (publish && formNeedsPublishApproval(bound, [event]) && !bound.published_at) {
    await saveForm({ ...payload, published_at: null });
    await requestFormPublish(bound.id);
    return bound;
  }
  await saveForm(payload);
  return bound;
}

// Head/Co-Head forms go live only when a Super Admin approves this request.
export const requestFormPublish = (formId, reason) =>
  supabase
    .rpc('request_form_publish', { p_form_id: formId, p_reason: reason || null })
    .then(unwrap);

export const requestFormDelete = (formId, reason) =>
  supabase.rpc('request_form_delete', { p_form_id: formId, p_reason: reason || null }).then(unwrap);

export const deleteLoungeForm = (formId) =>
  supabase.rpc('delete_lounge_form', { p_form_id: formId }).then(unwrap);

export async function exportFormResponses(formId) {
  return asList(await loungeExportFormResponses(formId));
}

// PANBS guests on a form (spec 007); empty for house-only forms.
export async function listFormGuests(formId) {
  return asList(await loungeListFormGuests(formId));
}

// Reasons a reviewer can pick when rejecting a response; the text stays editable.
export const REJECT_REASONS = [
  "Name doesn't match your IITM ID — use your full official name",
  'Not a Sundarbans House member',
  'Wrong region for this group',
  'Answers incomplete or incorrect',
];
export const RECRUITMENT_REJECT_REASONS = [
  'Not shortlisted this round',
  'Answers incomplete or unclear',
  'Not a Sundarbans House member',
  'Missing required link or attachment',
];
export const REVIEW_REASON_MAX = 500;
export const REVIEW_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

// "Added to group": forms that hand out a WhatsApp invite track who an admin has added instead of
// reviewing them. One mark per email covers both sign-up routes. A mark is permanent; the admin who
// made it can undo it for a few seconds (the database allows 15, the UI offers 10).
export const ADD_UNDO_MS = 10_000;
export async function listFormAdds(formId) {
  const res = await supabase.rpc('list_form_adds', { p_form_id: formId }).then(unwrap);
  return { tracks: !!res?.tracks, adds: asList(res?.adds) };
}
export const markFormAdded = (formId, email) =>
  supabase.rpc('mark_form_added', { p_form_id: formId, p_email: email }).then(unwrap);
export const undoFormAdded = (formId, email) =>
  supabase.rpc('undo_form_added', { p_form_id: formId, p_email: email }).then(unwrap);

// Approve, reject (reason required) or undo (back to pending) one response. The database checks
// that the caller manages the form. expectedAt is the version the reviewer saw, passed back
// exactly as loaded (resubmitted_at ?? submitted_at); if the member has since resent their
// answers the database refuses with code PT409.
export const reviewFormResponse = (responseId, status, expectedAt, reason = null) =>
  supabase
    .rpc('review_form_response', {
      p_response_id: responseId,
      p_status: status,
      p_expected_at: expectedAt,
      p_reason: reason,
    })
    .then(unwrap);

// A PAN BS form takes registrations two ways: members in the Lounge (reviewable responses) and
// anyone signed out on the public event page (guest form). The admin list shows both as one list.
// Someone on our member list is a member whichever way they came in; a member who used both appears
// once, as the Lounge response, since that row carries the review. `guestForm` marks rows from the
// event page: they have no serial and are never reviewed.
export function mergeRegistrations(responses, guests) {
  const members = asList(responses).map((r) => ({ ...r, kind: 'member', guestForm: false }));
  const memberEmails = new Set(members.map((r) => r.email));
  const extra = asList(guests)
    .filter((g) => !g.in_lounge && !memberEmails.has(g.email))
    .map((g) => ({
      ...g,
      kind: g.is_member ? 'member' : 'guest',
      guestForm: true,
      member_full_name: g.full_name,
    }));
  return [...members, ...extra];
}

// Serial numbers are the arrival order the database assigned; the sort/filter views never renumber.
export function sortResponses(rows, order = 'newest') {
  const dir = order === 'oldest' ? 1 : -1;
  return [...rows].sort(
    (a, b) =>
      dir * (new Date(a.submitted_at) - new Date(b.submitted_at)) ||
      dir * ((a.serial ?? 0) - (b.serial ?? 0))
  );
}

// With `tracksAdds`, each row carries `added` ({ added_at, added_by_name } or null) and the review
// columns give way to the add mark.
export function formResponsesToCsv(payload, { tracksAdds = false } = {}) {
  const rows = asList(payload);
  const fields = [];
  const byIdentity = new Map();
  for (const row of rows) {
    for (const field of row.field_schema || []) {
      if (!field?.key || ['section', 'page_break'].includes(field.type) || isHouseRow(field))
        continue;
      const identity = JSON.stringify([field.key, field.label || field.key, field.type || '']);
      if (byIdentity.has(identity)) continue;
      const column = `answer:${identity}`;
      const entry = {
        key: field.key,
        identity,
        column,
        label: field.label || field.key,
        type: field.type,
      };
      byIdentity.set(identity, entry);
      fields.push(entry);
    }
  }
  // Guest-form columns only appear when the list includes PAN BS event-page registrations.
  const hasGuests = rows.some((row) => row.guestForm);
  const statusKeys = tracksAdds
    ? ['added_to_group', 'added_by', 'added_at']
    : ['review_status', 'review_reason', 'reviewed_by', 'reviewed_at'];
  const usedLabels = new Set([
    'serial',
    'email',
    'full_name',
    'preferred_name',
    'submitted_at',
    ...statusKeys,
    ...(hasGuests ? ['registered_as', 'signed_up_via', 'house', 'phone', 'on_roster'] : []),
  ]);
  const labelCounts = new Map();
  for (const field of fields) {
    const base = String(field.label || field.key);
    labelCounts.set(base, (labelCounts.get(base) ?? 0) + 1);
  }
  for (const field of fields) {
    const base = String(field.label || field.key);
    let label = labelCounts.get(base) > 1 || usedLabels.has(base) ? `${base} [${field.key}]` : base;
    let suffix = 2;
    while (usedLabels.has(label)) label = `${base} [${field.key}-${suffix++}]`;
    field.label = label;
    usedLabels.add(label);
  }
  const columns = [
    { key: 'serial', label: 'serial' },
    ...(hasGuests
      ? [
          { key: 'registered_as', label: 'registered_as' },
          { key: 'signed_up_via', label: 'signed_up_via' },
        ]
      : []),
    { key: 'email', label: 'email' },
    { key: 'full_name', label: 'full_name' },
    { key: 'preferred_name', label: 'preferred_name' },
    ...(hasGuests
      ? [
          { key: 'house', label: 'house' },
          { key: 'phone', label: 'phone' },
          { key: 'on_roster', label: 'on_roster' },
        ]
      : []),
    { key: 'submitted_at', label: 'submitted_at' },
    ...statusKeys.map((key) => ({ key, label: key })),
    ...fields.map((field) => ({ key: field.column, label: field.label })),
  ];
  const csvRows = rows.map((row) => {
    const out = {
      serial: row.serial,
      registered_as: row.kind,
      email: row.email,
      full_name: row.member_full_name,
      preferred_name: row.member_preferred_name,
      signed_up_via: row.guestForm ? 'event page' : 'lounge',
      house: row.guestForm ? row.house : 'Sundarbans',
      phone: row.phone,
      on_roster: row.guestForm ? (row.on_roster ? 'yes' : 'no') : '',
      submitted_at: row.submitted_at,
      ...(tracksAdds
        ? {
            added_to_group: row.added ? 'yes' : 'no',
            added_by: row.added?.added_by_name ?? '',
            added_at: row.added?.added_at ?? '',
          }
        : {
            review_status: row.review_status,
            review_reason: row.review_reason,
            reviewed_by: row.reviewer_name ?? row.reviewer_email,
            reviewed_at: row.reviewed_at,
          }),
    };
    for (const captured of row.field_schema || []) {
      const identity = JSON.stringify([
        captured.key,
        captured.label || captured.key,
        captured.type || '',
      ]);
      const field = byIdentity.get(identity);
      if (!field) continue;
      const value = row.answers?.[captured.key];
      if (field.type === 'file') {
        out[field.column] = decodeFileAnswer(value)
          .map(({ file_id }) => formFileLink(file_id))
          .join(' ');
        continue;
      }
      out[field.column] = Array.isArray(value) ? value.join('; ') : (value ?? '');
    }
    return out;
  });
  return { columns, rows: csvRows, fields };
}

export async function listEventRegistrations(eventId) {
  return unwrap(
    await supabase
      .from('event_registrations')
      .select('event_id, member_id, registered_email, registered_at')
      .eq('event_id', eventId)
  );
}

export async function listAttendance(eventId) {
  return asList(await loungeListAttendance(eventId));
}

export const importAttendance = (
  eventId,
  rows,
  options = { mode: 'merge', sourceId: 'admin-upload' }
) => loungeImportAttendance(eventId, rows, options);

export const releaseCertificates = (eventId) => loungeReleaseCertificates(eventId);

export async function exportEventRecords(eventId) {
  return loungeExportEventRecords(eventId);
}

export function normalizeEmail(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

export function isMaskedEmail(value) {
  const email = normalizeEmail(value);
  return !email || /[*…]/.test(email) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

export function parseDurationSeconds(raw) {
  if (raw == null || raw === '') return null;
  const s = String(raw).trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  const hms = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (hms) {
    const h = Number(hms[1]);
    const m = Number(hms[2]);
    const sec = Number(hms[3] || 0);
    if (hms[3] == null && h <= 24 && m < 60) return h * 3600 + m * 60;
    return h * 3600 + m * 60 + sec;
  }
  let total = 0;
  let matched = false;
  const hour = s.match(/(\d+(?:\.\d+)?)\s*h(?:ours?)?/);
  const min = s.match(/(\d+(?:\.\d+)?)\s*m(?:in(?:utes?)?)?/);
  const sec = s.match(/(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?/);
  if (hour) {
    total += Number(hour[1]) * 3600;
    matched = true;
  }
  if (min) {
    total += Number(min[1]) * 60;
    matched = true;
  }
  if (sec) {
    total += Number(sec[1]);
    matched = true;
  }
  return matched ? Math.round(total) : null;
}

const MEET_HEADERS = {
  email: ['email', 'e-mail', 'email address'],
  duration: ['duration', 'duration of meeting', 'time in call'],
  first: ['first name', 'first'],
  last: ['last name', 'last'],
  joined: ['time joined', 'join time'],
  exited: ['time exited', 'leave time'],
};

export function suggestMeetMapping(headers) {
  return {
    email: headerIndex(headers, MEET_HEADERS.email),
    duration: headerIndex(headers, MEET_HEADERS.duration),
    first: headerIndex(headers, MEET_HEADERS.first),
    last: headerIndex(headers, MEET_HEADERS.last),
    joined: headerIndex(headers, MEET_HEADERS.joined),
    exited: headerIndex(headers, MEET_HEADERS.exited),
  };
}

export function previewAttendance({
  rows,
  mapping,
  registrations = [],
  mode = 'meet',
  eligibleSeconds = MEET_ELIGIBLE_SECONDS,
}) {
  if (!rows.length) {
    return { registered: [], unregistered: [], absent: [], unresolved: [], importRows: [] };
  }
  const [, ...body] = rows;
  const col = (name, line) => {
    const i = mapping[name];
    return i >= 0 ? (line[i] ?? '').trim() : '';
  };
  const registeredEmails = new Set(
    registrations.map((r) => normalizeEmail(r.registered_email || r.email)).filter(Boolean)
  );
  const seenAttend = new Set();
  const registered = [];
  const unregistered = [];
  const unresolved = [];
  const importMap = new Map();
  const unresolvedImportRows = [];

  for (const [index, line] of body.entries()) {
    const email = normalizeEmail(col('email', line));
    const duration_seconds = parseDurationSeconds(col('duration', line));
    const item = {
      email,
      duration_seconds,
      first: col('first', line),
      last: col('last', line),
      joined: col('joined', line),
      exited: col('exited', line),
    };
    if (isMaskedEmail(email)) {
      const itemRow = { ...item, eligible: false, source_row_id: String(index + 1) };
      unresolved.push(item);
      unresolvedImportRows.push(itemRow);
      continue;
    }
    const eligible =
      mode === 'reviewed' ? !!item._eligible : (duration_seconds ?? 0) >= eligibleSeconds;
    const importRow = {
      email,
      duration_seconds: duration_seconds ?? 0,
      eligible: mode === 'reviewed' ? eligible : (duration_seconds ?? 0) >= eligibleSeconds,
    };
    if (importMap.has(email)) {
      const prev = importMap.get(email);
      prev.duration_seconds += importRow.duration_seconds;
      prev.eligible = prev.eligible || importRow.eligible;
    } else importMap.set(email, importRow);
    item.eligible =
      mode === 'reviewed'
        ? eligible
        : (importMap.get(email).duration_seconds ?? 0) >= eligibleSeconds;
    seenAttend.add(email);
    if (registeredEmails.has(email)) registered.push(item);
    else unregistered.push(item);
  }

  const absent = [...registeredEmails]
    .filter((email) => !seenAttend.has(email))
    .map((email) => ({ email, duration_seconds: 0, eligible: false }));

  return {
    registered,
    unregistered,
    absent,
    unresolved,
    importRows: [...importMap.values(), ...unresolvedImportRows],
  };
}

export function applyReviewedEligibility(preview, email, eligible) {
  const row = preview.importRows.find((r) => r.email === email);
  if (row) row.eligible = eligible;
  for (const list of [preview.registered, preview.unregistered]) {
    for (const item of list) if (item.email === email) item.eligible = eligible;
  }
}

// Notices (organizer)

export async function listNoticesAdmin({ page = 0 } = {}) {
  let query = supabase
    .from('announcements')
    .select(
      'id, title, body, link, region_id, community_id, audience_cohorts, starts_at, ends_at, published_at, created_at, created_by'
    );
  if (isRc.value) query = query.eq('region_id', auth.dashboard.region_id).is('community_id', null);
  if (isHead.value)
    query = query.eq('community_id', auth.dashboard.community_id).is('region_id', null);
  return unwrap(
    await query
      .order('starts_at', { ascending: false })
      .order('id')
      .range(page * PAGE, page * PAGE + PAGE - 1)
  );
}

export const saveNotice = (notice) => loungeSaveNotice(notice);
export const deleteNotice = (id) => loungeDeleteNotice(id);
export const setNoticePublished = (id, published) => loungeSetNoticePublished(id, published);

// Student region requests (Q15) and certificate-name requests (SA)

export async function listRegionRequests() {
  return asList(await loungeListRegionRequests());
}

export const reviewRegionRequest = (id, approve, note = '') =>
  loungeReviewRegionRequest(id, approve, note);

export async function listCertificateNameRequests() {
  return asList(await loungeListCertificateNameRequests());
}

export const reviewCertificateNameRequest = (id, approve, note = '') =>
  loungeReviewCertificateNameRequest(id, approve, note);

// Approval requests

const REQUEST_COLS = `id, type, status, reason, requested_change, target_snapshot, review_note, requested_at,
  reviewed_at, requested_by, reviewed_by, target_member_id, target_form_id,
  target:members!approval_requests_target_member_id_fkey(full_name, preferred_name, email, member_code, region_id),
  requester:members!approval_requests_requested_by_fkey(full_name)`;

export async function listRequests({ status = 'pending' } = {}) {
  let q = supabase
    .from('approval_requests')
    .select(REQUEST_COLS)
    .order('requested_at', { ascending: false })
    .limit(100);
  q = status === 'pending' ? q.eq('status', 'pending') : q.neq('status', 'pending');
  return unwrap(await q);
}

export const approveRequest = (id, note) =>
  supabase.rpc('approve_request', { p_request_id: id, p_note: note || null }).then(unwrap);
export const rejectRequest = (id, note) =>
  supabase.rpc('reject_request', { p_request_id: id, p_note: note || null }).then(unwrap);
export const cancelRequest = (id) =>
  supabase.rpc('cancel_request', { p_request_id: id }).then(unwrap);

async function invoke(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error?.name === 'FunctionsFetchError')
    throw new Error('Could not reach the server. Check your connection and try again.');
  if (error) {
    let message = error.message;
    try {
      const body = await error.context?.json();
      message = body?.message ?? body?.error ?? message;
    } catch {
      /* keep the generic message */
    }
    throw new Error(message);
  }
  return data;
}

// Sign-in access follows the member's status (an inactive member is banned in Auth).
export const syncSignInAccess = (memberId) =>
  invoke('apply-account-status', { member_id: memberId });
// A second Super Admin approves a login email change (Auth and members move together).
export const executeContactChange = (requestId, note) =>
  invoke('change-member-contact', { request_id: requestId, note: note || null });
// Permanent erasure is executed by a second Super Admin through its Edge Function.
export const executeHardDelete = (requestId) =>
  invoke('hard-delete-member', { request_id: requestId });

// Positions and audit (Super Admin)

export async function listPositions() {
  return unwrap(
    await supabase
      .from('admin_assignments')
      .select(
        'id, member_id, position, region_id, community_id, started_at, member:members!admin_assignments_member_id_fkey(id, full_name, preferred_name, email, member_code)'
      )
      .is('ended_at', null)
  );
}

// The Overview's "Recent changes" when admin_dashboard_summary is missing (older databases).
async function listRecentAudit() {
  const rows = unwrap(
    await supabase
      .from('audit_log')
      .select('id, created_at, action, target_table, target_id, result, actor_id, request_id')
      .order('created_at', { ascending: false })
      .limit(6)
  );
  const ids = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))];
  const names = ids.length
    ? unwrap(await supabase.from('members').select('id, full_name').in('id', ids))
    : [];
  const byId = new Map(names.map((n) => [n.id, n.full_name]));
  return rows.map((r) => ({ ...r, actor: byId.get(r.actor_id) ?? null }));
}

// Super Admin activity feed, newest first. `args` come from feedArgs() in audit-actions.js;
// `cursor` is the previous page's `next` ({ at, id }) for keyset paging.
export async function listAuditFeed(args, cursor = null) {
  const data = unwrap(
    await supabase.rpc('admin_audit_feed', {
      ...args,
      p_before_at: cursor?.at ?? null,
      p_before_id: cursor?.id ?? null,
      p_limit: PAGE,
    })
  );
  return { rows: asList(data?.rows), next: data?.next ?? null };
}

function missingRpc(error) {
  return error?.code === 'PGRST202' || error?.code === '42883';
}

function decorateRequest(row, category = 'admin') {
  const own = (row.requested_by || row.member_id) === auth.profile?.id;
  const canReview =
    category === 'admin'
      ? isSuperAdmin.value
      : category === 'region'
        ? isSuperAdmin.value || isRc.value
        : isSuperAdmin.value;
  const normalized = { ...row, category, type: category === 'admin' ? row.type : category };
  if (category !== 'admin') {
    normalized.target = row.member;
    normalized.target_member_id = row.member_id;
    normalized.requested_by = row.member_id;
    normalized.requester = row.member;
    normalized.target_snapshot =
      category === 'region'
        ? { region_id: row.from_region_id }
        : { certificate_name: row.old_name };
    normalized.requested_change =
      category === 'region' ? { region_id: row.to_region_id } : { certificate_name: row.new_name };
  }
  return {
    ...normalized,
    can_decide: row.can_decide ?? (row.status === 'pending' && canReview && !own),
    waiting_on:
      row.waiting_on ?? (own && isSuperAdmin.value ? 'Another Super Admin' : 'A Super Admin'),
    age_seconds: row.age_seconds ?? Math.max(0, (Date.now() - new Date(row.requested_at)) / 1000),
  };
}

export async function loadRequestDesk({ status = 'pending', page = 0 } = {}) {
  const result = await supabase.rpc('admin_dashboard_requests', {
    p_status: status,
    p_offset: page * 100,
  });
  if (!result.error)
    return { ...result.data, rows: result.data.rows.map((r) => decorateRequest(r, r.category)) };
  if (!missingRpc(result.error)) throw result.error;
  const [admin, region, certificate] = await Promise.all([
    listRequests({ status }),
    listRegionRequests(),
    isSuperAdmin.value ? listCertificateNameRequests() : [],
  ]);
  const rows = [
    ...admin.map((r) => decorateRequest(r)),
    ...region
      .filter((r) => (status === 'pending' ? r.status === 'pending' : r.status !== 'pending'))
      .map((r) => decorateRequest(r, 'region')),
    ...certificate
      .filter((r) => (status === 'pending' ? r.status === 'pending' : r.status !== 'pending'))
      .map((r) => decorateRequest(r, 'certificate')),
  ].sort((a, b) => new Date(b.requested_at) - new Date(a.requested_at));
  return { rows: page === 0 ? rows : [], total: rows.length, legacy: true };
}

export async function loadAdminOverview() {
  const result = await supabase.rpc('admin_dashboard_summary');
  if (!result.error) return result.data;
  if (!missingRpc(result.error)) throw result.error;
  const membersVisible = isSuperAdmin.value || isRc.value;
  const now = Date.now();
  const [counts, events, forms, notices, requests, audit] = await Promise.all([
    membersVisible ? loadCounts() : null,
    listEvents(),
    listForms(),
    membersVisible ? listNoticesAdmin() : [],
    membersVisible ? loadRequestDesk() : { rows: [] },
    isSuperAdmin.value ? listRecentAudit() : [],
  ]);
  return {
    legacy: true,
    counts,
    queue: {
      for_you: requests.rows.filter((r) => r.can_decide).length,
      waiting: requests.rows.filter((r) => !r.can_decide).length,
    },
    requests: requests.rows,
    events: events
      .filter(
        (event) =>
          canManageEvent(event) &&
          event.published_at &&
          new Date(event.published_at).getTime() <= now &&
          new Date(event.ends_at).getTime() > now &&
          !event.cancelled_at &&
          !event.archive
      )
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
      .slice(0, 5),
    forms: forms
      .filter(
        (f) =>
          f.can_manage &&
          !f.archived_at &&
          f.is_open &&
          f.published_at &&
          new Date(f.published_at).getTime() <= now &&
          (!f.opens_at || new Date(f.opens_at).getTime() <= now) &&
          (!f.closes_at || new Date(f.closes_at).getTime() > now)
      )
      .sort((a, b) => (a.closes_at || '\uffff').localeCompare(b.closes_at || '\uffff'))
      .slice(0, 4),
    notices: notices
      .filter(
        (n) =>
          new Date(n.starts_at) <= new Date() && (!n.ends_at || new Date(n.ends_at) > new Date())
      )
      .slice(0, 4),
    audit: audit.slice(0, 6),
    regions: [],
    joins: [],
  };
}
