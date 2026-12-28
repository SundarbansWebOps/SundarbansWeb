// The Home page's "next event", shared by the slim card under the motto (NextEventNotice, phones
// and tablets) and the little scroll on the rod (EventScroll, desktop), so both show the same event,
// words and action.
import { computed, ref } from 'vue';
import { PANBS_JOIN_LEAD, fullDate, img, live, panbsRegistered, upcoming } from './events.js';

// The event list is fetched once, so an open page needs its own clock to offer Join on time.
const now = ref(Date.now());
setInterval(() => (now.value = Date.now()), 15_000);

// A PAN BS session can be joined from shortly before its start until its end.
const joinable = (e) =>
  !!(e?.panbs && e.at && e.end) && now.value >= e.at - PANBS_JOIN_LEAD && now.value < e.end;

const istDay = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// One event: anything on air or open to join first, then the soonest public event of either kind, as in the Lounge.
// When several start on that same IST day, a PAN BS session taking registrations leads. A PAN BS
// session this browser already registered for is skipped unless it can be joined, since then the notice is
// the way in to join. House events have no per-browser record (they register in the Lounge or on an
// outside form), so theirs stays until the event starts.
export const next = computed(() => {
  const open = [...live, ...upcoming].filter(
    (e) => e.stage === 'live' || joinable(e) || !(e.panbs && panbsRegistered.includes(e.dbId))
  );
  const first = open[0]; // live, then upcoming soonest first
  if (!first || first.stage === 'live') return first ?? null;
  const joining = open.find(joinable);
  if (joining) return joining;
  const sameDay = (e) => e.at && first.at && istDay(e.at) === istDay(first.at);
  return open.find((e) => e.panbs && e.registers && sameDay(e)) ?? first;
});

export const isLive = computed(() => {
  const e = next.value;
  return e?.stage === 'live' || (joinable(e) && now.value >= e.at);
});

// PAN BS: an open form takes registrations; without one the session is only announced.
// House events: a sign-up link means Register, otherwise the sheet has the details.
export const kicker = computed(() => {
  const e = next.value;
  if (isLive.value) return 'Live now';
  if (!e?.panbs) return 'House event';
  if (joinable(e)) return 'Starting soon';
  return e.registers ? 'Registrations open' : 'Upcoming session';
});

export const cta = computed(() => {
  const e = next.value;
  if (isLive.value || joinable(e)) return 'Join now';
  if (e?.panbs ? e.registers : e?.link) return 'Register';
  return 'See details';
});

export const when = computed(() => {
  const e = next.value;
  if (!e?.at) return '';
  return [fullDate(e), e.time].filter(Boolean).join(' · ');
});

// Date pieces in IST, e.g. { day: '23', month: 'Nov', weekday: 'Mon' }.
export const dateParts = computed(() => {
  const at = next.value?.at;
  if (!at) return null;
  const f = (o) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o }).format(at);
  return {
    day: f({ day: 'numeric' }),
    month: f({ month: 'short' }),
    weekday: f({ weekday: 'short' }),
  };
});

// Whole IST days until the start: 0 today, 1 tomorrow.
const daysLeft = computed(() => {
  const at = next.value?.at;
  if (!at || isLive.value) return null;
  const n = Math.round((new Date(istDay(at)) - new Date(istDay(new Date()))) / 864e5);
  return n >= 0 ? n : null;
});

export const countdown = computed(() => {
  const n = daysLeft.value;
  if (isLive.value) return 'On air now';
  if (n == null) return '';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return `In ${n} days`;
});

// "<series> presents <headline> with <guest>" splits so the headline leads.
export const parts = computed(() => {
  const t = next.value?.title ?? '';
  const m = t.match(/^(.*?)\s+presents\s+(.*)$/i);
  const rest = m ? m[2] : t;
  const g = rest.match(/^(.*?)\s+with\s+(.*)$/i);
  return { series: m ? m[1] : '', headline: g ? g[1] : rest, guest: g ? g[2] : '' };
});

export const poster = computed(() => img.card(next.value?.image) ?? null);

export const label = computed(() =>
  [`${kicker.value}: ${next.value?.title}`, when.value, cta.value].filter(Boolean).join(', ')
);
