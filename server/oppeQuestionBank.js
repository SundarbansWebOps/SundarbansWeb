// Combined server-side authoritative OPPE question bank (5 sets × 7 questions = 35 questions).
// NEVER import this module from frontend src/ code.

import { marksForSection, OPPE_TOTAL_MARKS } from '../src/data/oppeMarking.js';
import { SET_1_JAN_2025, SET_2_MAY_2025 } from './oppeSets1And2.js';
import {
  SET_3_DATA_DICTS,
  SET_4_FILE_ALGO,
  SET_5_MIXED_CHALLENGE,
} from './oppeSets3To5.js';

export const OPPE_EXAM_SETS = [
  SET_1_JAN_2025,
  SET_2_MAY_2025,
  SET_3_DATA_DICTS,
  SET_4_FILE_ALGO,
  SET_5_MIXED_CHALLENGE,
].map((set) => ({
  ...set,
  total_marks: OPPE_TOTAL_MARKS,
  questions: set.questions.map((q) => ({
    ...q,
    marks: marksForSection(q.section),
  })),
}));

export const OPPE_QUESTIONS_BY_SLUG = new Map();
export const OPPE_SETS_BY_NUMBER = new Map();

for (const set of OPPE_EXAM_SETS) {
  OPPE_SETS_BY_NUMBER.set(set.set_number, set);
  for (const q of set.questions) {
    OPPE_QUESTIONS_BY_SLUG.set(q.slug, {
      ...q,
      set_number: set.set_number,
      set_slug: set.slug,
      set_title: set.title,
    });
  }
}

export function getPublicSetSummary(set) {
  return {
    set_number: set.set_number,
    slug: set.slug,
    title: set.title,
    subtitle: set.subtitle,
    source_label: set.source_label,
    description: set.description,
    duration_minutes: set.duration_minutes,
    total_marks: set.total_marks,
    question_count: set.questions.length,
    sections: [1, 2, 3].map((sec) => ({
      section: sec,
      count: set.questions.filter((q) => q.section === sec).length,
      marks: set.questions.filter((q) => q.section === sec).reduce((a, q) => a + q.marks, 0),
    })),
  };
}

export function getPublicQuestion(q, setNumber) {
  return {
    set_number: setNumber,
    section: q.section,
    question_number: q.question_number,
    order_index: q.order_index,
    slug: q.slug,
    title: q.title,
    question_type: q.question_type,
    difficulty: q.difficulty,
    marks: q.marks,
    function_name: q.function_name,
    file_name: q.file_name || null,
    description: q.description,
    input_format: q.input_format,
    output_format: q.output_format,
    constraints: q.constraints,
    starter_code: q.starter_code,
    examples: q.examples,
    sample_tests: q.test_cases
      .filter((tc) => tc.is_sample)
      .map((tc, i) => ({
        index: i + 1,
        input_data: tc.input_data,
        expected_output: tc.expected_output,
        explanation: tc.explanation || null,
      })),
    total_test_count: q.test_cases.length,
    hidden_test_count: q.test_cases.filter((tc) => !tc.is_sample).length,
  };
}

export function getPublicSetDetail(setNumber) {
  const set = OPPE_SETS_BY_NUMBER.get(Number(setNumber));
  if (!set) return null;
  return {
    ...getPublicSetSummary(set),
    questions: set.questions.map((q) => getPublicQuestion(q, set.set_number)),
  };
}
