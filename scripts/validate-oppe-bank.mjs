// Validates all 5 OPPE exam sets (35 questions, all sample & hidden test cases)
// against their Python reference solutions using the isolated Python sandbox.
// Also verifies the official 30/40/30 = 100 marking scheme and sandbox edge cases.

import assert from 'node:assert/strict';
import { OPPE_EXAM_SETS } from '../server/oppeQuestionBank.js';
import { executePythonTestCases } from '../server/oppeExecutionEngine.js';

process.env.OPPE_SANDBOX_MODE = 'local_python';

async function main() {
  assert.equal(OPPE_EXAM_SETS.length, 5, 'Must have exactly 5 exam sets');

  let totalQuestions = 0;
  let totalCases = 0;

  for (const set of OPPE_EXAM_SETS) {
    assert.equal(set.questions.length, 7, `Set ${set.set_number} must have exactly 7 questions`);
    assert.equal(set.total_marks, 100, `Set ${set.set_number} total_marks must be 100`);

    const s1 = set.questions.filter((q) => q.section === 1);
    const s2 = set.questions.filter((q) => q.section === 2);
    const s3 = set.questions.filter((q) => q.section === 3);
    assert.equal(s1.length, 3, `Set ${set.set_number} Section 1 must have 3 questions`);
    assert.equal(s2.length, 2, `Set ${set.set_number} Section 2 must have 2 questions`);
    assert.equal(s3.length, 2, `Set ${set.set_number} Section 3 must have 2 questions`);

    const m1 = s1.reduce((a, q) => a + q.marks, 0);
    const m2 = s2.reduce((a, q) => a + q.marks, 0);
    const m3 = s3.reduce((a, q) => a + q.marks, 0);
    assert.equal(m1, 30, `Set ${set.set_number} Section 1 must total 30 marks`);
    assert.equal(m2, 40, `Set ${set.set_number} Section 2 must total 40 marks`);
    assert.equal(m3, 30, `Set ${set.set_number} Section 3 must total 30 marks`);
    assert.equal(m1 + m2 + m3, 100, `Set ${set.set_number} must total 100 marks`);

    console.log(`\n=== Validating ${set.title} (30 + 40 + 30 = 100 marks) ===`);
    for (const q of set.questions) {
      totalQuestions++;
      const sampleCount = q.test_cases.filter((tc) => tc.is_sample).length;
      const hiddenCount = q.test_cases.filter((tc) => !tc.is_sample).length;
      assert.ok(sampleCount >= 1, `${q.slug} needs at least 1 sample test case`);
      assert.ok(hiddenCount >= 3, `${q.slug} needs at least 3 hidden test cases`);
      totalCases += q.test_cases.length;

      const res = await executePythonTestCases({
        mode: q.question_type,
        sourceCode: q.reference_solution,
        functionName: q.function_name,
        testCases: q.test_cases,
        fileName: q.file_name,
        timeoutMs: 4000,
      });

      if (res.overallStatus !== 'accepted' || res.cases.some((c) => !c.passed)) {
        console.error(`FAIL ${q.slug}:`, JSON.stringify(res, null, 2));
        process.exit(1);
      }
      console.log(
        `  PASS S${q.section}Q${q.question_number} [${q.question_type}] ${q.slug} (${q.marks}m) — ${res.cases.length}/${q.test_cases.length} tests (${res.runtimeMs}ms)`
      );
    }
  }

  // Sandbox security & error handling checks
  console.log('\n=== Validating sandbox edge cases ===');
  const infRes = await executePythonTestCases({
    mode: 'stdin_stdout',
    sourceCode: 'while True:\n    pass\n',
    testCases: [{ is_sample: true, input_data: '', expected_output: '' }],
    timeoutMs: 1500,
  });
  assert.equal(infRes.overallStatus, 'time_limit_exceeded', 'Infinite loop must time out');
  console.log(`  PASS infinite loop -> ${infRes.overallStatus} (${infRes.runtimeMs}ms)`);

  const synRes = await executePythonTestCases({
    mode: 'function',
    functionName: 'f',
    sourceCode: 'def f(:\n    pass\n',
    testCases: [{ is_sample: true, input_data: { args: [] }, expected_output: 1 }],
    timeoutMs: 2000,
  });
  assert.equal(synRes.overallStatus, 'compilation_error', 'Syntax error must be caught');
  console.log(`  PASS syntax error -> ${synRes.overallStatus}`);

  const rtRes = await executePythonTestCases({
    mode: 'function',
    functionName: 'f',
    sourceCode: 'def f(x):\n    return 1 / 0\n',
    testCases: [{ is_sample: true, input_data: { args: [1] }, expected_output: 1 }],
    timeoutMs: 2000,
  });
  assert.equal(rtRes.overallStatus, 'runtime_error', 'Runtime error must be caught');
  console.log(`  PASS runtime error -> ${rtRes.overallStatus}`);

  console.log(
    `\nALL CHECKS PASSED: 5 sets, ${totalQuestions} questions, ${totalCases} test cases verified!`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
