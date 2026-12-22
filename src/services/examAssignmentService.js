// Permanent per-student exam set allocation service.
import { getAuthenticatedOppeUser, oppePost } from './oppeApiClient.js';

export async function ensureExamAssignment(userOverride = null) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Please sign in with your IITM student account to continue.');
  const data = await oppePost('/api/oppe/assign', { user });
  return data.assignment;
}

export async function fetchExamState(userOverride = null, { autoAssign = true } = {}) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) return null;
  return oppePost('/api/oppe/state', { user, autoAssign });
}
