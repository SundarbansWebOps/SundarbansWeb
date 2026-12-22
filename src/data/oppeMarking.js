// Shared official IITM BS Python OPPE marking scheme constants.
// Section 1: 3 × 10 = 30 marks
// Section 2: 2 × 20 = 40 marks
// Section 3: 2 × 15 = 30 marks
// Total: 100 marks

export const OPPE_SECTION_CONFIG = Object.freeze([
  Object.freeze({
    section: 1,
    title: 'Section 1',
    label: 'Basic Python Functions',
    questionCount: 3,
    marksPerQuestion: 10,
    totalMarks: 30,
  }),
  Object.freeze({
    section: 2,
    title: 'Section 2',
    label: 'Intermediate Logic & Standard I/O',
    questionCount: 2,
    marksPerQuestion: 20,
    totalMarks: 40,
  }),
  Object.freeze({
    section: 3,
    title: 'Section 3',
    label: 'Advanced Dictionaries & File Handling',
    questionCount: 2,
    marksPerQuestion: 15,
    totalMarks: 30,
  }),
]);

export const OPPE_TOTAL_MARKS = 100;
export const OPPE_DEFAULT_DURATION_MINUTES = 120;

export function marksForSection(section) {
  const entry = OPPE_SECTION_CONFIG.find((s) => s.section === Number(section));
  if (!entry) throw new Error(`Invalid OPPE section: ${section}`);
  return entry.marksPerQuestion;
}

export function sectionTotalMarks(section) {
  const entry = OPPE_SECTION_CONFIG.find((s) => s.section === Number(section));
  if (!entry) throw new Error(`Invalid OPPE section: ${section}`);
  return entry.totalMarks;
}

export function computeQuestionMarks({
  section,
  maxMarks,
  passedSample = 0,
  totalSample = 0,
  passedHidden = 0,
  totalHidden = 0,
  sampleWeight = 0.2,
  hiddenWeight = 0.8,
}) {
  const cap = Number(maxMarks ?? marksForSection(section));
  if (cap <= 0) return 0;
  const totalCases = totalSample + totalHidden;
  if (totalCases <= 0) return 0;
  // All tests passed -> exact full marks.
  if (passedSample === totalSample && passedHidden === totalHidden) return cap;
  // When both sample and hidden exist, apply configured weighting (default 20% sample, 80% hidden).
  let ratio = 0;
  if (totalSample > 0 && totalHidden > 0) {
    ratio = sampleWeight * (passedSample / totalSample) + hiddenWeight * (passedHidden / totalHidden);
  } else {
    ratio = (passedSample + passedHidden) / totalCases;
  }
  return Number((Math.round(cap * ratio * 100) / 100).toFixed(2));
}

export function computeSectionBreakdown(questions = []) {
  return OPPE_SECTION_CONFIG.map((cfg) => {
    const items = questions.filter((q) => Number(q.section) === cfg.section);
    const maxScore = items.reduce((sum, q) => sum + Number(q.max_marks ?? cfg.marksPerQuestion), 0);
    const score = Number(
      items.reduce((sum, q) => sum + Number(q.marks_awarded ?? 0), 0).toFixed(2)
    );
    const attempted = items.filter((q) => q.attempted).length;
    const passed = items.filter((q) => q.status === 'passed').length;
    return {
      section: cfg.section,
      title: cfg.title,
      label: cfg.label,
      question_count: cfg.questionCount,
      marks_per_question: cfg.marksPerQuestion,
      score,
      max_score: maxScore || cfg.totalMarks,
      attempted,
      passed,
    };
  });
}
