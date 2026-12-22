// Exam session lifecycle service: server-side start/end timer & draft persistence.
import { getAuthenticatedOppeUser, oppePost } from './oppeApiClient.js';

export async function startExamSession(userOverride = null) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Please sign in to start the examination.');
  return oppePost('/api/oppe/start', { user });
}

export function computeRemainingMs(endsAtIso, serverTimeOffsetMs = 0) {
  if (!endsAtIso) return 0;
  const endMs = new Date(endsAtIso).getTime();
  const nowAdjusted = Date.now() + serverTimeOffsetMs;
  return Math.max(0, endMs - nowAdjusted);
}

export function formatExamTimer(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}
