// IST (Asia/Kolkata) date & time utilities used consistently across Daily Challenges,
// Streaks, Leaderboards, and Today's Coding Activity.

export const IST_TZ = 'Asia/Kolkata';

export function istDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function addDaysToDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function istDayBounds(dateKey) {
  return {
    startIso: `${dateKey}T00:00:00+05:30`,
    endIso: `${dateKey}T23:59:59+05:30`,
  };
}

export function istWeekStartKey(dateKey = istDateKey()) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return dt.toISOString().slice(0, 10);
}

export function istMonthPrefix(dateKey = istDateKey()) {
  return dateKey.slice(0, 7);
}

export function formatIstDate(dateOrKey) {
  const d =
    typeof dateOrKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOrKey)
      ? new Date(`${dateOrKey}T12:00:00+05:30`)
      : new Date(dateOrKey);
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatIstDateTime(isoOrMs) {
  if (!isoOrMs) return '—';
  const d = new Date(isoOrMs);
  return d.toLocaleString('en-IN', {
    timeZone: IST_TZ,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function msUntilIstMidnight(now = new Date()) {
  const today = istDateKey(now);
  const tomorrow = addDaysToDateKey(today, 1);
  const nextMidnight = new Date(`${tomorrow}T00:00:00+05:30`).getTime();
  return Math.max(0, nextMidnight - now.getTime());
}

export function formatCountdown(ms) {
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(hrs)}h ${pad(mins)}m ${pad(secs)}s`;
}
