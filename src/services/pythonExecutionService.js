// Isolated Python execution client service (calls backend sandbox endpoints).
import { getAuthenticatedOppeUser, oppePost } from './oppeApiClient.js';

export async function runSampleTests({ questionSlug, sourceCode, userOverride = null }) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Authentication required to execute code.');
  return oppePost('/api/oppe/run', { user, questionSlug, sourceCode });
}
