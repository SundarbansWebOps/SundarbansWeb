// Exam result, leaderboard (/100), and admin management service.
import { getAuthenticatedOppeUser, oppeGet, oppePost } from './oppeApiClient.js';

export async function fetchOppeLeaderboard() {
  const data = await oppeGet('/api/oppe/leaderboard');
  return data.rows || [];
}

export async function fetchAdminExamOverview(userOverride = null) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Admin authentication required.');
  return oppePost('/api/oppe/admin/overview', { user });
}

export async function fetchAdminStudentSubmissions(studentUserId, userOverride = null) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Admin authentication required.');
  return oppePost('/api/oppe/admin/submissions', { user, studentUserId });
}

export async function adminResetAssignment(studentUserId, newSetNumber = null, userOverride = null) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Admin authentication required.');
  return oppePost('/api/oppe/admin/reset-assignment', {
    user,
    studentUserId,
    newSetNumber,
  });
}

export async function adminResetAttempt(studentUserId, userOverride = null) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Admin authentication required.');
  return oppePost('/api/oppe/admin/reset-attempt', { user, studentUserId });
}
