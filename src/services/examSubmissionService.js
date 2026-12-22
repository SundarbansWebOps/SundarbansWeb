// Exam draft autosave & final exam submission service.
import { getAuthenticatedOppeUser, oppePost } from './oppeApiClient.js';

export async function saveQuestionDraft({
  questionSlug,
  sourceCode,
  questionStates,
  currentQuestionSlug,
  userOverride = null,
}) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) return null;
  return oppePost('/api/oppe/save-draft', {
    user,
    questionSlug,
    sourceCode,
    questionStates,
    currentQuestionSlug,
  });
}

export async function submitFinalExam({ autoSubmitted = false, userOverride = null } = {}) {
  const user = userOverride || (await getAuthenticatedOppeUser());
  if (!user) throw new Error('Authentication required to submit examination.');
  return oppePost('/api/oppe/submit-exam', { user, autoSubmitted });
}
