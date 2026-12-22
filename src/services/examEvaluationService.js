// Automatic question evaluation service (runs public + hidden tests server-side).
import { getAuthenticatedOppeUser, oppePost } from './oppeApiClient.js';

export async function evaluateAndSubmitQuestion({ questionSlug, sourceCode, userOverride = null }) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Authentication required to submit code.');
  return oppePost('/api/oppe/submit-question', { user, questionSlug, sourceCode });
}
