// Synthetic loopback fixtures for local end-to-end exploration. Never sends a database request.
// Unsupported operations fail visibly rather than pretending that the real backend passed.
const params = new URLSearchParams(location.search);
const guest = params.get('local-guest') === '1'; // start signed out, as a public visitor
const localRole = params.get('local-role') || 'normal';
const KEY = `sundarbans-local-lounge:v4:${params.get('local-region') || '1'}:${params.get('local-tour') || '0'}:${guest ? 'guest' : localRole}:${params.get('local-gift') || ''}`;
const regions = [
  { id: 1, code: 'region_01', name: 'Patna' },
  { id: 2, code: 'region_02', name: 'Delhi NCR' },
  { id: 21, code: 'international', name: 'International' },
];
const communities = [
  { id: 1, code: 'esports', name: 'E-Sports', members_only: false },
  { id: 2, code: 'technical', name: 'Technical', members_only: false },
  { id: 3, code: 'cultural', name: 'Cultural', members_only: false },
];
const regionId = Number(params.get('local-region') || 1);
const now = Date.now();
// ?local-gift=member or co-head: a sealed welcome letter is waiting.
const localGift = params.get('local-gift');
const iso = (offset) => new Date(now + offset * 3600000).toISOString();
const fields = [
  { key: 'name', label: 'Name', type: 'text', required: true, prefill: 'name' },
  { key: 'phone', label: 'Phone', type: 'phone', required: false, prefill: 'phone' },
];
const groupIds = [
  '2fe75761-88af-5422-a3c7-d8e86830d3e2',
  '5a905465-ec6c-50f2-9503-40cc2e97d00d',
  '4f142402-d390-512b-89e3-8193705b809e',
  'ef6e5e79-5ea5-56dc-b81e-b5c75373694c',
];
// PAN BS events: open to all IITM BS, public registration through a form. One form carries a
// WhatsApp invite, the other does not, so both endings of the guest flow can be tried.
const panbsFields = [
  {
    key: 'level',
    label: 'Your level',
    type: 'select',
    required: true,
    options: ['Foundation', 'Diploma', 'Degree'],
    allow_other: true,
  },
  { key: 'ask', label: 'One question for the speaker', type: 'text', required: false },
];
const panbs = [
  {
    id: '55555555-5555-4555-8555-555555555555',
    form_id: '66666666-6666-4666-8666-666666666666',
    name: 'Mock PAN BS: Resume clinic (has WhatsApp group)',
    description:
      'Local test fixture. Register as a guest; the last step shows the WhatsApp invite.',
    starts_at: iso(30),
    ends_at: iso(32),
    invite_url: 'https://chat.whatsapp.com/LocalMockInvite123',
  },
  {
    id: '77777777-7777-4777-8777-777777777777',
    form_id: '88888888-8888-4888-8888-888888888888',
    name: 'Mock PAN BS: Python Q&A (no WhatsApp group)',
    description: 'Local test fixture. No invite on this form, so registration ends without one.',
    starts_at: iso(54),
    ends_at: iso(56),
    invite_url: null,
  },
];
const houses = [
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
const defaults = {
  signedIn: !guest,
  guests: [],
  profile: {
    id: 'a9000000-0000-4000-8000-000000000004',
    member_code: '99f9000004',
    email: 'local-student@example.invalid',
    full_name: 'Local Test Student',
    preferred_name: 'Local Test Student',
    phone: null,
    cohort: '26F1',
    region_id: regionId || null,
    region: regions.find((r) => r.id === regionId) || null,
    tour_seen_at: params.get('local-tour') === '1' ? null : iso(-24),
    certificate_name: null,
    certificate_name_confirmed_at: null,
    group_forms_hidden: false,
    joined_groups_shown: false,
  },
  forms: [
    ...['Technical', 'Cultural', 'Esports', 'Patna regional'].map((title, i) => ({
      id: groupIds[i],
      title: `${title} community application`,
      description: 'Local test fixture: apply, then request admission in WhatsApp.',
      form_kind: 'group',
      group_label: i === 3 ? 'Patna' : title,
      group_purpose: i === 3 ? 'Updates for your region.' : 'Explore this community.',
      archived_at: null,
      fields,
      region_id: i === 3 ? 1 : null,
      community_id: [2, 3, 1, null][i],
      event_id: null,
      published_at: iso(-48),
      is_open: true,
      accepting_responses: true,
      submitted: false,
    })),
    {
      id: 'b4f071c2-3155-404a-9ac2-a5293e97537c',
      title: '🎮Sundarbans E-Sports Community | Core Fun Team Recruitment Form 2026-27',
      group_label: 'E-Sports Core Fun Team 2026-27',
      group_purpose:
        'Apply to join the E-Sports Core Fun Team — tournament ops, scrims, and community nights.',
      description: 'Apply to join the E-Sports Core Fun Team.',
      form_kind: 'recruitment',
      community_id: 1,
      community_code: 'esports',
      community_name: 'E-Sports',
      region_id: null,
      event_id: null,
      archived_at: null,
      published_at: iso(-72),
      opens_at: iso(-1),
      closes_at: iso(20),
      is_open: true,
      accepting_responses: true,
      submitted: false,
      invite_url: null,
      fields: [
        ...fields,
        {
          key: 'role_pref',
          label: 'Preferred team track',
          type: 'select',
          required: true,
          options: ['Tournament Ops', 'Broadcast & Casting', 'Community Nights'],
        },
        { key: 'why_join', label: 'Why would you like to join?', type: 'textarea', required: true },
      ],
    },
    {
      id: 'fcfd8fb1-fbdb-54e8-9ef6-d46f67615153',
      title: 'Sundarbans House Cultural Core Team Recruitement Form',
      group_label: 'Cultural Core Team',
      group_purpose: 'Lead cultural showcases, open mics, and inter-house fests.',
      form_kind: 'recruitment',
      community_id: 3,
      community_code: 'cultural',
      community_name: 'Cultural',
      region_id: null,
      event_id: null,
      archived_at: null,
      published_at: iso(-48),
      opens_at: iso(-24),
      closes_at: iso(24 * 8),
      is_open: true,
      accepting_responses: true,
      submitted: true,
      review_status: 'pending',
      invite_url: null,
      fields,
    },
    {
      id: '91000000-0000-4000-8000-000000000003',
      title: 'Technical Core Team Recruitment',
      description: 'Web, tooling, and automation volunteers for the house.',
      form_kind: 'recruitment',
      community_id: 2,
      community_code: 'technical',
      community_name: 'Technical',
      region_id: null,
      event_id: null,
      archived_at: null,
      published_at: iso(-48),
      opens_at: null,
      closes_at: iso(24 * 5),
      is_open: true,
      accepting_responses: true,
      submitted: true,
      review_status: 'rejected',
      review_reason: 'Add your GitHub link and send again.',
      invite_url: null,
      fields: [
        ...fields,
        { key: 'github', label: 'GitHub profile URL', type: 'text', required: true },
      ],
    },
    {
      id: '91000000-0000-4000-8000-000000000004',
      title: 'Sports Core Team Recruitment',
      description: 'House-wide sports coordinators and match organizers.',
      form_kind: 'recruitment',
      community_id: null,
      region_id: null,
      event_id: null,
      archived_at: null,
      published_at: iso(-120),
      opens_at: null,
      closes_at: iso(-12),
      is_open: false,
      accepting_responses: false,
      submitted: true,
      review_status: 'approved',
      invite_url: null,
      fields,
    },
    {
      id: '91000000-0000-4000-8000-000000000005',
      title: 'House Editorial & Design Recruitment',
      description: 'Opens next week for illustrators, writers, and newsletter editors.',
      form_kind: 'recruitment',
      community_id: null,
      region_id: null,
      event_id: null,
      archived_at: null,
      published_at: iso(-12),
      opens_at: iso(24 * 4),
      closes_at: iso(24 * 14),
      is_open: true,
      accepting_responses: false,
      submitted: false,
      invite_url: null,
      fields,
    },
    {
      id: '91000000-0000-4000-8000-000000000006',
      title: 'Regional Coordinator Recruitment (Closed)',
      description: 'Closed house-wide form, visible as a preview to Super Admins.',
      form_kind: 'recruitment',
      community_id: null,
      region_id: null,
      event_id: null,
      archived_at: null,
      published_at: iso(-240),
      opens_at: null,
      closes_at: iso(-24),
      is_open: false,
      accepting_responses: false,
      submitted: false,
      invite_url: null,
      fields,
    },
    {
      id: '91000000-0000-4000-8000-000000000007',
      title: 'Quiz Club Core Team (Draft)',
      description: 'Unpublished draft visible only to Super Admins.',
      form_kind: 'recruitment',
      community_id: null,
      region_id: null,
      event_id: null,
      archived_at: null,
      published_at: null,
      opens_at: null,
      closes_at: null,
      is_open: true,
      accepting_responses: false,
      submitted: false,
      invite_url: null,
      fields,
    },
    {
      id: '44444444-4444-4444-8444-444444444444',
      title: 'Local build night registration',
      form_kind: 'general',
      archived_at: null,
      fields,
      event_id: '33333333-3333-4333-8333-333333333333',
      region_id: null,
      published_at: iso(-48),
      is_open: true,
      accepting_responses: true,
      submitted: false,
    },
    ...panbs.map((e) => ({
      id: e.form_id,
      title: `${e.name} registration`,
      form_kind: 'general',
      archived_at: null,
      fields: panbsFields,
      event_id: e.id,
      region_id: null,
      published_at: iso(-48),
      is_open: true,
      accepting_responses: true,
      submitted: false,
      invite_url: e.invite_url,
    })),
  ],
  events: [
    {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Local build night',
      starts_at: iso(24),
      ends_at: iso(26),
      stage: 'upcoming',
      community_id: 2,
      region_id: null,
      audience_cohorts: [],
      entry_mode: 'register',
      registration: null,
    },
    {
      id: 'local-open-session',
      name: 'Local open session',
      starts_at: iso(48),
      ends_at: iso(50),
      stage: 'upcoming',
      community_id: 3,
      region_id: null,
      audience_cohorts: [],
      entry_mode: 'open',
      gmail_link: 'https://example.invalid/open-meet',
      registration: null,
    },
    {
      id: 'local-live',
      name: 'Local live gathering',
      starts_at: iso(-1),
      ends_at: iso(1),
      stage: 'live',
      region_id: 1,
      entry_mode: 'open',
      meet_link: 'https://example.invalid/local-meet',
    },
    {
      id: 'local-early',
      name: 'Local join-early session',
      starts_at: iso(0.2),
      ends_at: iso(1.2),
      stage: 'upcoming',
      community_id: 2,
      region_id: null,
      audience_cohorts: [],
      meet_link: 'https://example.invalid/local-early-meet',
      registration: null,
    },
    ...[1, 2].map((id) => ({
      id: `local-past-${id}`,
      name: `${regions.find((r) => r.id === id).name} archive fixture`,
      starts_at: iso(-72),
      ends_at: iso(-70),
      region_id: id,
      archive: true,
      attendees: null,
    })),
    {
      id: 'local-undated',
      name: 'Undated archive fixture',
      starts_at: null,
      ends_at: null,
      archive: true,
      display_date: 'September 2024',
    },
    {
      id: 'local-attendance-boundary',
      name: 'Local attendance boundary: 19m30s',
      starts_at: iso(-48),
      ends_at: iso(-46),
      attendance_mode: 'meet',
      registration: { event_id: 'local-attendance-boundary' },
      attendance: { duration_seconds: 1170, reviewed_eligible: false },
      archive: true,
    },
  ],
  notices: [
    {
      id: 'local-notice',
      title: 'Local fixture mode',
      body: 'Synthetic student and data. Changes stay in this browser; reload retains them.',
      link: 'https://example.invalid/local-notice',
      starts_at: iso(-1),
      show_banner: true,
    },
  ],
  regionRequests: [],
  gifts: localGift
    ? [
        {
          id: '92000000-0000-4000-8000-000000000001',
          name: params.get('local-name') || 'Riya Sen',
          team: 'Public Relations Team',
          role: localGift === 'co-head' ? 'Co-head' : 'Member',
          letter:
            localGift === 'co-head'
              ? 'Thanks for stopping by to read this. Being promoted to Co-head puts a lot in your hands, and I appreciate the time you give to Sundarbans House. If you ever need anything on the website side, just ask.'
              : 'Good to see you here in the Lounge. A house only feels like one when students show up for it, and I appreciate you giving your time to Sundarbans House. Reach out whenever you need help with the site or just want to talk.',
          signed_name: 'Anuraj Jit Saikia',
          signed_role: 'Web Admin, Sundarbans House',
          opened_at: null,
        },
      ]
    : [],
};
let state = defaults;
try {
  // ?local-tour=1 is always a first visit: a reload starts the tour again.
  if (params.get('local-tour') !== '1') state = JSON.parse(sessionStorage.getItem(KEY)) || defaults;
} catch {
  // Storage can be blocked; the fixture still works for this page load.
}
state.awards ??= [];

/* Community certificates, as the database answers them. The signed-in fixture is the only member;
   any other IITM email counts as being on the roster, except one starting with "unknown". */
const myAwards = () =>
  state.awards.filter((a) => a.email === state.profile.email && !a.cancelled_at);
const awardState = (a) =>
  a.cancelled_at
    ? 'cancelled'
    : a.code
      ? 'issued'
      : a.email === state.profile.email
        ? 'needs_name'
        : 'waiting_login';
function issueWaiting() {
  if (!state.profile.certificate_name) return;
  for (const a of myAwards().filter((x) => !x.code))
    Object.assign(a, {
      code: `SH26-${String(state.awards.indexOf(a) + 1).padStart(6, '0')}`,
      issued_at: new Date().toISOString(),
      name: state.profile.certificate_name,
    });
}
function giveAwards({ p_batch: batch, p_rows: rows, p_check_only: checkOnly }) {
  return rows.map((row) => {
    const mine = row.email === state.profile.email;
    const name = mine ? state.profile.full_name : null;
    const answer = (result) => ({ email: row.email, name, state: result });
    if (row.email.startsWith('unknown')) return answer('not_on_list');
    const same = (a) =>
      !a.cancelled_at &&
      a.email === row.email &&
      a.event_name === batch.event_name &&
      (a.placement ?? '') === (row.placement ?? '');
    if (state.awards.some(same)) return answer('duplicate');
    if (!checkOnly) {
      const id = crypto.randomUUID();
      state.awards.push({ ...batch, ...row, id, name, awarded_at: new Date().toISOString() });
      issueWaiting();
    }
    if (!mine) return answer('waiting_login');
    return answer(state.profile.certificate_name ? 'issued' : 'needs_name');
  });
}
function verifyAward(code) {
  // The Verify page opens in its own tab, which does not share this tab's session.
  const awards = JSON.parse(localStorage.getItem(`${KEY}:awards`)) ?? state.awards;
  const award = awards.find((a) => a.code && a.code === code.trim().toUpperCase());
  return award ? { ...award, status: award.cancelled_at ? 'cancelled' : 'valid' } : null;
}
// The real signatures when this machine has them (scratch/ is not in Git), else a plain stroke.
async function localSigners() {
  const sign = async (file) => {
    const res = await fetch(`/scratch/certificate-signatures/${file}.svg`).catch(() => null);
    const text = res?.ok ? await res.text() : '';
    const at = text.indexOf('<svg');
    return at >= 0 && !text.includes('<html')
      ? text.slice(at)
      : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 40"><path d="M5 30C40 0 60 45 145 12" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  };
  return [
    {
      name: 'Divya Prakash',
      role: 'Secretary, Sundarbans House',
      signature: await sign('secretary'),
    },
    {
      name: 'Ansh Kumar',
      role: 'Deputy Secretary, Sundarbans House',
      signature: await sign('deputy-secretary'),
    },
  ];
}
const persist = () => {
  try {
    localStorage.setItem(`${KEY}:awards`, JSON.stringify(state.awards));
  } catch {
    // Without it, only the Verify page in a new tab misses them.
  }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // No persistence when browser storage is unavailable.
  }
};
const ok = (data) => ({ data: structuredClone(data), error: null });
const fail = (message) => ({ data: null, error: { message: `Local fixture: ${message}` } });
const eligible = (row) => row.region_id == null || row.region_id === state.profile.region_id;
const isWindowOpen = (f, t = Date.now()) => {
  if (!f || f.archived_at || f.is_open === false) return false;
  const pub = f.published_at ? Date.parse(f.published_at) : NaN;
  if (!Number.isFinite(pub) || pub > t) return false;
  const opens = f.opens_at ? Date.parse(f.opens_at) : NaN;
  if (Number.isFinite(opens) && opens > t) return false;
  const closes = f.closes_at ? Date.parse(f.closes_at) : NaN;
  return !Number.isFinite(closes) || closes > t;
};
const session = () =>
  state.signedIn ? { user: { id: state.profile.id, email: state.profile.email } } : null;

export const localSupabase = {
  auth: {
    getSession: async () => ok({ session: session() }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => {
      state.signedIn = false;
      persist();
      return ok(null);
    },
    signInWithOAuth: async () => {
      state.signedIn = true;
      persist();
      location.hash = '/lounge';
      location.reload();
      return ok(null);
    },
  },
  from(table) {
    const sampleResponses = state.forms.flatMap((f, idx) =>
      Array.from({ length: (idx * 7 + 3) % 19 }, () => ({ form_id: f.id }))
    );
    const sampleRegs = state.events.flatMap((e, idx) =>
      e.entry_mode === 'open'
        ? []
        : Array.from({ length: (idx * 11 + 5) % 42 }, () => ({ event_id: e.id }))
    );
    let rows =
      table === 'members'
        ? [state.profile]
        : table === 'regions'
          ? regions
          : table === 'communities'
            ? communities
            : table === 'events'
              ? state.events.map((e) => ({
                  ...e,
                  deleted_at: null,
                  archive: !!e.archive,
                  published_at: e.published_at ?? iso(-24),
                  entry_mode: e.entry_mode ?? 'register',
                  cancelled_at: e.cancelled_at ?? null,
                  panbs: !!e.panbs,
                  is_public: !!e.is_public,
                  created_by: e.created_by ?? state.profile.id,
                }))
              : table === 'approval_requests'
                ? []
                : table === 'form_responses'
                  ? sampleResponses
                  : table === 'event_registrations'
                    ? sampleRegs
                    : table === 'member_region_requests'
                      ? state.regionRequests
                      : null;
    const result = () => (rows ? ok(rows) : fail(`unsupported table ${table}`));
    const query = {
      select: () => query,
      order: () => query,
      eq: (key, value) => {
        rows = rows?.filter((row) => row[key] === value);
        return query;
      },
      in: (key, values) => {
        rows = rows?.filter((row) => values.includes(row[key]));
        return query;
      },
      is: (key, value) => {
        rows = rows?.filter((row) => (value === null ? row[key] == null : row[key] === value));
        return query;
      },
      not: (key, op, value) => {
        if (op === 'is' && value === null) rows = rows?.filter((row) => row[key] != null);
        return query;
      },
      gte: (key, value) => {
        rows = rows?.filter((row) => row[key] != null && String(row[key]) >= String(value));
        return query;
      },
      range: (from, to) => {
        rows = rows?.slice(from, to + 1);
        return query;
      },
      single: async () => (rows?.[0] ? ok(rows[0]) : fail(`missing row in ${table}`)),
      maybeSingle: async () => (rows ? ok(rows[0] || null) : result()),
      then: (resolve, reject) => Promise.resolve(result()).then(resolve, reject),
    };
    return query;
  },
  async rpc(name, args = {}) {
    if (name === 'list_public_past_events') return ok(state.events.filter((e) => e.archive));
    // Public PAN BS calls work signed out, as on the real site.
    if (name === 'list_public_events')
      return ok([
        ...panbs.map((e) => ({
          id: e.id,
          name: e.name,
          description: e.description,
          starts_at: e.starts_at,
          ends_at: e.ends_at,
          event_type: 'Session',
          location: 'Online',
          panbs: true,
          registers: true,
          stage: 'upcoming',
        })),
        ...state.events.filter((e) => e.archive),
      ]);
    if (name === 'get_panbs_join_link') return ok(null);
    if (name === 'get_panbs_form') {
      const e = panbs.find((x) => x.id === args.p_event_id);
      return ok(
        e && {
          id: e.form_id,
          title: e.name,
          description: e.description,
          fields: panbsFields,
          closes_at: null,
          houses,
          banner_url: null,
          banner_alt: null,
        }
      );
    }
    if (name === 'submit_panbs_registration') {
      const e = panbs.find((x) => x.form_id === args.p_form_id);
      const email = String(args.p_email || '')
        .trim()
        .toLowerCase();
      if (!e) return fail('form unavailable');
      if (!/@([a-z0-9-]+\.)*study\.iitm\.ac\.in$/.test(email))
        return {
          data: null,
          error: {
            code: '22023',
            message: 'Use your IITM student email (ending in study.iitm.ac.in)',
          },
        };
      const key = `${e.form_id}:${email}`;
      if (state.guests.includes(key))
        return {
          data: null,
          error: { code: 'PT409', message: 'This email is already registered for this event' },
        };
      state.guests.push(key);
      persist();
      return ok({ registered: true, invite_url: e.invite_url });
    }
    if (name === 'verify_certificate') return ok(verifyAward(args.p_code));
    if (!state.signedIn) return fail('sign in first');
    let value;
    switch (name) {
      case 'admin_dashboard_summary':
        return ok({
          counts: null,
          pending_requests: 0,
          upcoming: [],
          open_forms: [],
          recent_audit: [],
        });
      case 'get_my_dashboard':
        if (localRole === 'super_admin')
          return ok({ role: 'super_admin', position: null, region_id: null, community_id: null });
        if (localRole === 'web_ops')
          return ok({ role: 'web_ops', position: null, region_id: null, community_id: null });
        if (localRole === 'rc')
          return ok({
            role: 'admin',
            position: 'rc',
            region_id: state.profile.region_id,
            community_id: null,
          });
        if (localRole === 'head' || localRole === 'co_head')
          return ok({ role: 'admin', position: localRole, region_id: null, community_id: 1 });
        return ok({ role: 'normal', position: null, region_id: state.profile.region_id });
      case 'list_lounge_events':
        return ok(state.events.filter((e) => e.archive || eligible(e)));
      case 'list_lounge_forms': {
        const cur = Date.now();
        return ok(
          state.forms
            .filter((f) => {
              const manages =
                localRole === 'super_admin' ||
                ((localRole === 'head' || localRole === 'co_head') &&
                  f.community_id === 1 &&
                  !f.event_id) ||
                (localRole === 'rc' && f.region_id === state.profile.region_id && !f.event_id);
              if (manages) return true;
              const pub = f.published_at ? Date.parse(f.published_at) : NaN;
              return eligible(f) && (f.submitted || (Number.isFinite(pub) && pub <= cur));
            })
            .map((f) => ({
              ...f,
              accepting_responses: eligible(f) && isWindowOpen(f, cur),
              can_manage:
                localRole === 'super_admin' ||
                ((localRole === 'head' || localRole === 'co_head') &&
                  f.community_id === 1 &&
                  !f.event_id) ||
                (localRole === 'rc' && f.region_id === state.profile.region_id && !f.event_id),
            }))
        );
      }
      case 'list_my_notices':
        return ok(state.notices);
      case 'list_my_certificates':
        return ok([]);
      case 'list_my_welcome_gifts':
        return ok(state.gifts);
      case 'open_my_welcome_gift': {
        const gift = state.gifts.find((g) => g.id === args.p_id);
        if (!gift) return fail('not your letter');
        value = gift.opened_at ??= new Date().toISOString();
        break;
      }
      case 'get_available_cohorts':
        return ok({ current: '26F3', next: '27F1', options: ['25F3', '26F1', '26F2', '26F3'] });
      case 'update_my_profile':
        Object.assign(state.profile, {
          preferred_name: args.p_preferred_name,
          phone: args.p_phone,
        });
        value = state.profile;
        break;
      case 'set_joined_groups_shown':
        state.profile.joined_groups_shown = !!args.p_shown;
        value = state.profile.joined_groups_shown;
        break;
      case 'set_group_forms_hidden':
        state.profile.group_forms_hidden = !!args.p_hidden;
        value = state.profile.group_forms_hidden;
        break;
      case 'set_my_tour_seen':
        state.profile.tour_seen_at = args.p_seen ? new Date().toISOString() : null;
        value = state.profile.tour_seen_at;
        break;
      case 'select_my_initial_region': {
        if (state.profile.region_id != null) return fail('region already selected');
        const region = regions.find((r) => r.id === args.p_region_id);
        if (!region) return fail('unknown region');
        state.profile.region_id = region.id;
        state.profile.region = region;
        value = state.profile;
        break;
      }
      case 'request_my_region_change': {
        const region = regions.find((r) => r.id === args.p_region_id);
        if (!region || region.id === state.profile.region_id) return fail('choose another region');
        if (state.regionRequests.some((r) => r.status === 'pending'))
          return fail('request pending');
        const id = crypto.randomUUID();
        state.regionRequests.push({
          id,
          member_id: state.profile.id,
          requested_region_id: region.id,
          status: 'pending',
          reason: args.p_reason,
        });
        value = id;
        break;
      }
      case 'submit_lounge_form': {
        const form = state.forms.find((f) => f.id === args.p_form_id && eligible(f));
        if (!form || !isWindowOpen(form) || (form.submitted && form.review_status !== 'rejected'))
          return fail('form unavailable or already submitted');
        form.submitted = true;
        if (form.form_kind === 'recruitment' || form.form_kind === 'group') {
          form.review_status = 'pending';
          form.review_reason = null;
        }
        if (args.p_save_phone) state.profile.phone = args.p_answers.phone || null;
        const event = state.events.find((e) => e.id === form.event_id);
        if (event) event.registration = { event_id: event.id };
        value = {
          response_id: `local-${form.id}`,
          registered: !!event,
          invite_url:
            form.invite_url !== undefined
              ? form.invite_url
              : event || form.form_kind === 'recruitment'
                ? null
                : 'https://example.invalid/local-whatsapp',
        };
        break;
      }
      case 'get_lounge_form_invite': {
        const form = state.forms.find((f) => f.id === args.p_form_id && eligible(f) && f.submitted);
        if (!form || form.review_status === 'rejected') return ok(null);
        if (form.invite_url !== undefined) return ok(form.invite_url);
        return ok(
          !form.event_id && form.form_kind !== 'recruitment'
            ? 'https://example.invalid/local-whatsapp'
            : null
        );
      }
      case 'set_my_notice_state': {
        const notice = state.notices.find((n) => n.id === args.p_announcement_id);
        if (!notice) return fail('notice unavailable');
        if (args.p_read) notice.read_at = new Date().toISOString();
        if (args.p_dismiss)
          Object.assign(notice, { dismissed_at: new Date().toISOString(), show_banner: false });
        value = null;
        break;
      }
      case 'confirm_my_certificate_name':
        if (state.profile.certificate_name_confirmed_at) return fail('certificate name locked');
        state.profile.certificate_name = args.p_name;
        state.profile.certificate_name_confirmed_at = new Date().toISOString();
        issueWaiting();
        value = args.p_name;
        break;
      case 'list_my_awards':
        return ok(myAwards().map((a) => ({ ...a, cancelled_at: undefined })));
      case 'get_certificate': {
        const award = state.awards.find((a) => a.code === args.p_code && !a.cancelled_at);
        const allowed = award && (localRole === 'super_admin' || myAwards().includes(award));
        return ok(
          allowed ? { ...award, signers: award.placement ? await localSigners() : [] } : null
        );
      }
      case 'list_certificate_awards':
        if (localRole !== 'super_admin') return fail('Super Admins only');
        return ok({
          signers: await localSigners(),
          rows: state.awards.map((a) => ({ ...a, state: awardState(a) })),
        });
      case 'award_certificates':
        if (localRole !== 'super_admin') return fail('Super Admins only');
        value = giveAwards(args);
        break;
      case 'cancel_certificate_award':
        Object.assign(
          state.awards.find((a) => a.id === args.p_id),
          { cancelled_at: new Date().toISOString(), cancel_reason: args.p_reason }
        );
        value = args.p_id;
        break;
      default:
        return fail(`unsupported RPC ${name}`);
    }
    persist();
    return ok(value);
  },
};
