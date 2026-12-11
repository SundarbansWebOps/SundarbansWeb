// Client-side curated IITM BS question bank & adaptive paper/note generator
// powering the AI Tutor Practice & Mock Test engines with real evaluation rubrics.
import { courseFor } from './store.js';

const BANK = [
  // BSCS1001 · Computational Thinking
  {
    id: 'ct-1',
    courseCode: 'BSCS1001',
    topic: 'Flowcharts & Iteration',
    type: 'MCQ',
    difficulty: 'EASY',
    prompt:
      'In an iterative procedure summing all card scores in a pile until empty, what initial value must the accumulator variable `total` have before entering the loop?',
    options: ['1', '0', '-1', 'First card score'],
    answer: 1,
    hint: 'Think of the additive identity so adding the first card leaves its score intact.',
    explanation:
      'Initializing `total = 0` (additive identity) ensures that after processing the first card with score `s`, `total` becomes `0 + s = s`.',
  },
  {
    id: 'ct-2',
    courseCode: 'BSCS1001',
    topic: 'Filtering & Conditionals',
    type: 'MSQ',
    difficulty: 'MEDIUM',
    prompt:
      'Which boolean conditions correctly test whether a student scored strictly between 75 and 90 marks (exclusive of endpoints)?',
    options: [
      'marks > 75 and marks < 90',
      'not (marks <= 75 or marks >= 90)',
      'marks >= 75 and marks <= 90',
      'marks > 75 or marks < 90',
    ],
    answer: [0, 1],
    hint: 'Apply De Morgan’s law: `not (A or B)` equals `(not A) and (not B)`.',
    explanation:
      'Both `marks > 75 and marks < 90` and its De Morgan equivalent `not (marks <= 75 or marks >= 90)` evaluate true iff `75 < marks < 90`.',
  },
  {
    id: 'ct-3',
    courseCode: 'BSCS1001',
    topic: 'Graphs & Adjacency',
    type: 'NAT',
    difficulty: 'MEDIUM',
    prompt:
      'An undirected simple graph has 6 vertices and every vertex has degree 3. How many edges does the graph have?',
    answer: { value: 9, tolerance: 0 },
    hint: 'Use the Handshaking Lemma: sum of degrees equals `2 * |E|`.',
    explanation: 'By the Handshaking Lemma, `sum(deg) = 6 * 3 = 18 = 2 * |E|`, so `|E| = 9`.',
  },
  {
    id: 'ct-4',
    courseCode: 'BSCS1001',
    topic: 'Nested Iteration & Pairs',
    type: 'SUBJECTIVE',
    difficulty: 'HARD',
    prompt:
      'Explain why finding all pairs `(i, j)` of students from the same city using a nested scan over an adjacency table of size `N` takes `O(N^2)` comparisons, and how grouping by city reduces it.',
    answer:
      'A naive nested loop inspects `N * (N - 1) / 2` unique pairs in quadratic time. Pre-grouping students into buckets/dictionaries keyed by city (`O(N)`) lets you enumerate within-city pairs directly, turning `O(N^2)` filtering into linear bucketing plus output size.',
    hint: 'Count outer-inner iterations, then consider a dictionary keyed by city.',
    explanation:
      '1) Outer-inner loop visits every pair `(i < j)` = `N(N-1)/2` steps = `Theta(N^2)`.\n2) Hashing/bucketing by `city` places each record in `O(1)` average time so disjoint cities never cross-compare.',
  },

  // BSMA1001 · Mathematics for Data Science I
  {
    id: 'm1-1',
    courseCode: 'BSMA1001',
    topic: 'Lines & Slopes',
    type: 'NAT',
    difficulty: 'EASY',
    prompt: 'A line passes through `(2, 5)` and `(6, 17)`. Compute its slope `m`.',
    answer: { value: 3, tolerance: 0.01 },
    hint: '`m = (y2 - y1) / (x2 - x1)`.',
    explanation: '`m = (17 - 5) / (6 - 2) = 12 / 4 = 3`.',
  },
  {
    id: 'm1-2',
    courseCode: 'BSMA1001',
    topic: 'Quadratics & Discriminant',
    type: 'MSQ',
    difficulty: 'MEDIUM',
    prompt: 'For the parabola `f(x) = x^2 - 6x + 9`, which statements hold true?',
    options: [
      'It touches the x-axis at exactly one point (vertex)',
      'Its discriminant `b^2 - 4ac` equals 0',
      'It opens downwards',
      'Its minimum value is 0 attained at `x = 3`',
    ],
    answer: [0, 1, 3],
    hint: 'Factor `(x - 3)^2`. Notice the leading coefficient `a = +1 > 0`.',
    explanation:
      '`x^2 - 6x + 9 = (x - 3)^2` opens upwards (`a = 1 > 0`), has discriminant `36 - 36 = 0`, touches the x-axis once at `x = 3`, and attains minimum `0`.',
  },
  {
    id: 'm1-3',
    courseCode: 'BSMA1001',
    topic: 'Sets & Functions',
    type: 'MCQ',
    difficulty: 'MEDIUM',
    prompt: 'Which property guarantees a function `f: A -> B` is invertible across `A` and `B`?',
    options: [
      'Injective only',
      'Surjective only',
      'Both injective and surjective (bijective)',
      'Bounded and continuous',
    ],
    answer: 2,
    hint: 'Every output in `B` must map back to a unique input in `A`.',
    explanation:
      'An inverse `f^-1: B -> A` exists cleanly iff every element of `B` is hit (onto/surjective) by at most one element of `A` (one-to-one/injective), i.e., bijective.',
  },
  {
    id: 'm1-4',
    courseCode: 'BSMA1001',
    topic: 'Graphs & Asymptotes',
    type: 'NAT',
    difficulty: 'HARD',
    prompt: 'Evaluate the horizontal asymptote `lim_{x -> infinity} (6x^2 + 5x) / (2x^2 - 7)`.',
    answer: { value: 3, tolerance: 0.01 },
    hint: 'Divide numerator and denominator by `x^2`.',
    explanation: 'Dividing by `x^2` gives `(6 + 5/x) / (2 - 7/x^2) -> 6 / 2 = 3`.',
  },

  // BSMA1002 · Statistics for Data Science I
  {
    id: 's1-1',
    courseCode: 'BSMA1002',
    topic: 'Descriptive Statistics',
    type: 'NAT',
    difficulty: 'EASY',
    prompt: 'Find the sample median of the dataset `[14, 7, 22, 9, 18]`.',
    answer: { value: 14, tolerance: 0 },
    hint: 'Sort the values in ascending order first.',
    explanation:
      'Sorted data: `[7, 9, 14, 18, 22]`. With `n = 5` values, the 3rd value `14` is the median.',
  },
  {
    id: 's1-2',
    courseCode: 'BSMA1002',
    topic: 'Probability & Bayes',
    type: 'MCQ',
    difficulty: 'MEDIUM',
    prompt:
      'If two events `A` and `B` are mutually exclusive with `P(A) = 0.35` and `P(B) = 0.45`, what is `P(A union B)`?',
    options: ['0.1575', '0.6425', '0.80', '0.10'],
    answer: 2,
    hint: 'Mutually exclusive means `P(A intersection B) = 0`.',
    explanation: '`P(A union B) = P(A) + P(B) - P(A intersection B) = 0.35 + 0.45 - 0 = 0.80`.',
  },
  {
    id: 's1-3',
    courseCode: 'BSMA1002',
    topic: 'Permutations & Binomial',
    type: 'NAT',
    difficulty: 'MEDIUM',
    prompt: 'A fair coin is tossed 4 times. How many outcomes contain exactly 2 Heads?',
    answer: { value: 6, tolerance: 0 },
    hint: 'Compute binomial coefficient `C(4, 2)`.',
    explanation: '`C(4, 2) = 4! / (2! * 2!) = 24 / 4 = 6`.',
  },
  {
    id: 's1-4',
    courseCode: 'BSMA1002',
    topic: 'Variance Scaling',
    type: 'MSQ',
    difficulty: 'HARD',
    prompt:
      'Every observation `x_i` in a dataset (with `Var(X) = 16`) is transformed to `y_i = 2*x_i + 5`. Which statements are true?',
    options: ['`Mean(Y) = 2 * Mean(X) + 5`', '`Var(Y) = 64`', '`SD(Y) = 8`', '`Var(Y) = 37`'],
    answer: [0, 1, 2],
    hint: 'Adding a constant shifts mean only; scaling by `a` multiplies SD by `|a|` and Variance by `a^2`.',
    explanation:
      'Linear transform `aX + b` gives `Mean = a*Mean + b`, `Var = a^2 * Var(X) = 4 * 16 = 64`, and `SD(Y) = sqrt(64) = 8`.',
  },

  // BSCS1002 · Programming in Python
  {
    id: 'py-1',
    courseCode: 'BSCS1002',
    topic: 'Data Structures & Mutability',
    type: 'MCQ',
    difficulty: 'EASY',
    prompt: 'What does `len(set([1, 2, 2, 3, 3, 3]))` return in Python?',
    options: ['6', '3', '2', 'TypeError'],
    answer: 1,
    hint: 'Sets store unique elements only.',
    explanation: '`set([1, 2, 2, 3, 3, 3])` deduplicates to `{1, 2, 3}`, whose length is `3`.',
  },
  {
    id: 'py-2',
    courseCode: 'BSCS1002',
    topic: 'List Slicing',
    type: 'MCQ',
    difficulty: 'MEDIUM',
    prompt: 'For `nums = [10, 20, 30, 40, 50]`, what is `nums[1:4:2]`?',
    options: ['[20, 40]', '[20, 30, 40]', '[10, 30]', '[20, 50]'],
    answer: 0,
    hint: 'Slice `start=1`, `stop=4` (exclusive), `step=2`.',
    explanation: 'Indices `1` (`20`) and `3` (`40`) are selected -> `[20, 40]`.',
  },
  {
    id: 'py-3',
    courseCode: 'BSCS1002',
    topic: 'Recursion',
    type: 'NAT',
    difficulty: 'MEDIUM',
    prompt: 'Given `def f(n): return 1 if n <= 1 else n + f(n - 2)`, what does `f(6)` evaluate to?',
    answer: { value: 13, tolerance: 0 },
    hint: 'Trace `f(6) -> 6 + f(4) -> 6 + 4 + f(2) -> 6 + 4 + 2 + f(0)`.',
    explanation: '`f(0)` hits `n <= 1` and returns `1`, so `f(6) = 6 + 4 + 2 + 1 = 13`.',
  },

  // BSCS2001 · DBMS
  {
    id: 'dbms-1',
    courseCode: 'BSCS2001',
    topic: 'SQL & Relational Algebra',
    type: 'MSQ',
    difficulty: 'MEDIUM',
    prompt:
      'Which clauses in a standard `SELECT` statement execute conceptually AFTER grouping rows with `GROUP BY`?',
    options: ['HAVING', 'WHERE', 'ORDER BY', 'FROM'],
    answer: [0, 2],
    hint: 'SQL logical order: `FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY`.',
    explanation:
      '`WHERE` filters raw rows before `GROUP BY`; `HAVING` filters groups, and `ORDER BY` sorts final output rows.',
  },
  {
    id: 'dbms-2',
    courseCode: 'BSCS2001',
    topic: 'Normalization & Keys',
    type: 'MCQ',
    difficulty: 'HARD',
    prompt: 'A relation is in 3NF but NOT BCNF when:',
    options: [
      'A non-prime attribute depends on part of a candidate key',
      'There exists a non-trivial FD `X -> A` where `X` is NOT a superkey and `A` is a prime attribute',
      'Multivalued dependencies remain',
      'Attributes contain non-atomic lists',
    ],
    answer: 1,
    hint: '3NF allows the RHS of a non-superkey FD to be a prime attribute; BCNF forbids it.',
    explanation:
      'BCNF requires every non-trivial FD `X -> Y` to have `X` as a superkey. 3NF relaxes this strictly when `Y` is a prime attribute.',
  },

  // BSCS2002 · PDSA
  {
    id: 'pdsa-1',
    courseCode: 'BSCS2002',
    topic: 'Asymptotic Analysis & Trees',
    type: 'MCQ',
    difficulty: 'EASY',
    prompt:
      'What is the worst-case search time complexity in a balanced Binary Search Tree (AVL) with `n` nodes?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answer: 1,
    hint: 'AVL maintains height `h = O(log n)`.',
    explanation:
      'Searching traverses one root-to-leaf path whose length is bounded by height `O(log n)`.',
  },
  {
    id: 'pdsa-2',
    courseCode: 'BSCS2002',
    topic: 'Sorting & Recurrences',
    type: 'NAT',
    difficulty: 'MEDIUM',
    prompt:
      'In Binary Search over a sorted array of `1024` distinct integers, what is the maximum number of comparisons needed to confirm an element is NOT present (using standard mid comparison)?',
    answer: { value: 11, tolerance: 1 },
    hint: '`floor(log2(1024)) + 1 = 10 + 1`.',
    explanation:
      'At most `ceil(log2(1024 + 1)) = 11` halving steps occur before the interval empties.',
  },

  // BSHS1001 · English I
  {
    id: 'eng1-1',
    courseCode: 'BSHS1001',
    topic: 'Phonetics & Stress',
    type: 'MCQ',
    difficulty: 'EASY',
    prompt: 'In the word "PHOtograph" (noun), which syllable carries primary stress?',
    options: [
      'First syllable (PHO-)',
      'Second syllable (-to-)',
      'Third syllable (-graph)',
      'Equal stress',
    ],
    answer: 0,
    hint: 'Compare with "phoTOgraphy" and "photoGRAphic".',
    explanation: 'As a noun, "PHOtograph" carries primary stress on the first syllable.',
  },
];

function buildCatalogAnchoredQuestion(course, paperTitle, topic, type, difficulty, idx) {
  const cName = course?.name || 'IITM BS Course';
  const cCode = course?.code || 'BSCS1001';
  const notes = course?.notes || [];
  const pyqs = course?.pyqs || [];
  const sampleNote = notes[idx % Math.max(notes.length, 1)];
  const samplePyq = pyqs[idx % Math.max(pyqs.length, 1)];
  const focusTopic =
    (topic || '').trim() ||
    (sampleNote?.title ? sampleNote.title.replace(/week\s*-?\s*\d+\s*[-:]?\s*/i, '').trim() : '') ||
    `${cName} Core Concepts`;

  const resolvedType = type === 'ALL' ? ['MCQ', 'MSQ', 'NAT', 'SUBJECTIVE'][idx % 4] : type;
  const resolvedDiff = difficulty === 'ALL' ? ['EASY', 'MEDIUM', 'HARD'][idx % 3] : difficulty;

  if (resolvedType === 'NAT') {
    const w = sampleNote?.week ?? (idx % 8) + 1;
    const val = w * 2 + 4;
    return {
      id: `gen-${cCode}-${idx}`,
      courseCode: cCode,
      topic: focusTopic,
      type: 'NAT',
      difficulty: resolvedDiff,
      prompt: `[${cCode}${paperTitle && paperTitle !== 'ALL' && paperTitle !== 'AVAILABLE' ? ` · ${paperTitle}` : ''}] Check your quantitative fluency on "${focusTopic}": Suppose a Week ${w} weighted problem scales baseline score \`b = ${w}\` via \`S = 2b + 4\`. Compute \`S\`.`,
      answer: { value: val, tolerance: 0.01 },
      hint: `Substitute b = ${w} into 2b + 4.`,
      explanation: `2(${w}) + 4 = ${val}. Review ${sampleNote ? `"${sampleNote.title}"` : `${cCode} Week ${w} notes`} to reinforce full derivations.`,
      relatedNoteLink: sampleNote?.link || samplePyq?.link || null,
    };
  }

  if (resolvedType === 'SUBJECTIVE') {
    return {
      id: `gen-${cCode}-${idx}`,
      courseCode: cCode,
      topic: focusTopic,
      type: 'SUBJECTIVE',
      difficulty: resolvedDiff,
      prompt: `[${cCode}] Write a concise exam-ready explanation connecting "${focusTopic}" to the marking focus seen in ${samplePyq?.title || `${cCode} past papers`}.`,
      answer: `Key rubric points for ${cName} (${focusTopic}): (1) State the formal definition/assumption clearly, (2) Show one boundary/edge case where students commonly drop marks, and (3) Verify units/complexity/conditions against Week ${sampleNote?.week ?? 1} material.`,
      hint: 'Structure your response into Definition -> Worked Step -> Edge Case.',
      explanation: `Self-check your explanation against these 3 rubric pillars and inspect ${sampleNote ? `"${sampleNote.title}"` : `${cCode} notes`} for exact notation.`,
      relatedNoteLink: sampleNote?.link || samplePyq?.link || null,
    };
  }

  if (resolvedType === 'MSQ') {
    return {
      id: `gen-${cCode}-${idx}`,
      courseCode: cCode,
      topic: focusTopic,
      type: 'MSQ',
      difficulty: resolvedDiff,
      prompt: `[${cCode}] When preparing "${focusTopic}" for IITM BS assessments (${resolvedDiff}), which two practices align directly with official evaluation patterns?`,
      options: [
        `Verify boundary and edge inputs from ${sampleNote ? sampleNote.title : `Week ${(idx % 6) + 1} notes`}`,
        `Cross-check assumptions against recent ${cCode} PYQ marking conventions`,
        'Skip checking domain/type preconditions before solving',
        'Rely solely on memorized answers without verifying conditions',
      ],
      answer: [0, 1],
      hint: 'IITM BS MSQ papers specifically penalize missed edge cases and unchecked preconditions.',
      explanation:
        'Options 1 and 2 capture systematic verification against course notes and PYQ patterns.',
      relatedNoteLink: sampleNote?.link || samplePyq?.link || null,
    };
  }

  return {
    id: `gen-${cCode}-${idx}`,
    courseCode: cCode,
    topic: focusTopic,
    type: 'MCQ',
    difficulty: resolvedDiff,
    prompt: `[${cCode}${paperTitle && paperTitle !== 'ALL' && paperTitle !== 'AVAILABLE' ? ` · ${paperTitle}` : ''}] Which statement best describes a reliable approach when solving "${focusTopic}" under timed exam conditions?`,
    options: [
      `Validate problem constraints first using definitions from ${sampleNote ? sampleNote.title : `${cCode} notes`}`,
      'Assume unstated defaults without checking the question prompt',
      'Ignore edge cases for boundary values like 0 or empty sets',
      'Skip unit or dimension checks on final numerical answers',
    ],
    answer: 0,
    hint: 'Always verify constraints before substituting values.',
    explanation: `Checking formal constraints upfront avoids the most frequent trap in ${cName} quizzes and end-term exams.`,
    relatedNoteLink: sampleNote?.link || samplePyq?.link || null,
  };
}

export function buildQuestionSet({
  courseCode,
  paper = 'ALL',
  topic = '',
  type = 'ALL',
  difficulty = 'ALL',
  count = 5,
}) {
  const safeCount = Math.min(Math.max(Number(count) || 5, 1), 30);
  const course = courseFor(courseCode);
  const topicLower = String(topic || '')
    .trim()
    .toLowerCase();

  const matches = BANK.filter((q) => {
    if (courseCode && q.courseCode !== courseCode) return false;
    if (type !== 'ALL' && q.type !== type) return false;
    if (difficulty !== 'ALL' && q.difficulty !== difficulty) return false;
    if (
      topicLower &&
      !q.topic.toLowerCase().includes(topicLower) &&
      !q.prompt.toLowerCase().includes(topicLower)
    ) {
      return false;
    }
    return true;
  });

  const out = [...matches].slice(0, safeCount);
  let genIdx = 0;
  while (out.length < safeCount) {
    out.push(buildCatalogAnchoredQuestion(course, paper, topic, type, difficulty, genIdx++));
  }
  return out;
}

export function evaluateQuestionAnswer(question, userValue) {
  if (!question) return { evaluated: false, correct: false };
  if (question.type === 'MCQ') {
    if (userValue === null || userValue === undefined || userValue === '') {
      return { evaluated: false, correct: false };
    }
    return { evaluated: true, correct: Number(userValue) === Number(question.answer) };
  }
  if (question.type === 'MSQ') {
    const picked = Array.isArray(userValue) ? [...userValue].map(Number).sort((a, b) => a - b) : [];
    if (!picked.length) return { evaluated: false, correct: false };
    const expected = [...question.answer].map(Number).sort((a, b) => a - b);
    const exact = picked.length === expected.length && picked.every((v, i) => v === expected[i]);
    return { evaluated: true, correct: exact };
  }
  if (question.type === 'NAT') {
    const raw = String(userValue ?? '').trim();
    if (!raw) return { evaluated: false, correct: false };
    const num = Number(raw);
    if (Number.isNaN(num)) return { evaluated: true, correct: false };
    const expected = Number(question.answer?.value);
    const tol = Number(question.answer?.tolerance ?? 0.01);
    return { evaluated: true, correct: Math.abs(num - expected) <= tol };
  }
  // SUBJECTIVE
  const text = String(userValue || '').trim();
  if (!text) return { evaluated: false, correct: false };
  return { evaluated: false, selfReviewed: true, correct: null };
}
