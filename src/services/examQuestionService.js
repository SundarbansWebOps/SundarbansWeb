// Exam set metadata & question helper service (public non-secret data only).
import { oppeGet } from './oppeApiClient.js';
import { OPPE_SECTION_CONFIG, OPPE_TOTAL_MARKS } from '../data/oppeMarking.js';

export async function fetchExamSetsSummary() {
  const data = await oppeGet('/api/oppe/sets');
  return data.sets || [];
}

export function groupQuestionsBySection(questions = []) {
  return OPPE_SECTION_CONFIG.map((cfg) => ({
    ...cfg,
    questions: questions
      .filter((q) => Number(q.section) === cfg.section)
      .sort((a, b) => a.question_number - b.question_number),
  }));
}

export function formatQuestionTypeLabel(qType) {
  if (qType === 'function') return 'Function';
  if (qType === 'stdin_stdout') return 'Stdin / Stdout';
  if (qType === 'file_in_stdout') return 'File → Stdout';
  return qType || 'Python 3';
}

export { OPPE_SECTION_CONFIG, OPPE_TOTAL_MARKS };
