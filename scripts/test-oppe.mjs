// Comprehensive integration test suite for Sundarbans Python OPPE Examination Simulator.
// Exercises assignment permanence, concurrency locking, server timers, hidden test protection,
// isolated Python sandbox execution, official 30/40/30 = 100 marking, admin authorization,
// duplicate submission prevention, and leaderboard ranking.

import assert from 'node:assert/strict';
import { createOppeBackendService, OppeHttpError } from '../server/oppeBackendService.js';
import { OPPE_EXAM_SETS, OPPE_SETS_BY_NUMBER } from '../server/oppeQuestionBank.js';
import { computeQuestionMarks, OPPE_SECTION_CONFIG, OPPE_TOTAL_MARKS } from '../src/data/oppeMarking.js';

process.env.OPPE_SANDBOX_MODE = 'local_python';

async function main() {
  // 1. Official Marking Scheme checks
  assert.equal(OPPE_TOTAL_MARKS, 100);
  assert.deepEqual(
    OPPE_SECTION_CONFIG.map((s) => s.totalMarks),
    [30, 40, 30]
  );
  assert.equal(
    computeQuestionMarks({
      section: 2,
      maxMarks: 20,
      passedSample: 2,
      totalSample: 2,
      passedHidden: 4,
      totalHidden: 4,
    }),
    20
  );
  assert.equal(
    computeQuestionMarks({
      section: 3,
      maxMarks: 15,
      passedSample: 1,
      totalSample: 2,
      passedHidden: 0,
      totalHidden: 4,
    }),
    1.5
  );
  assert.equal(OPPE_EXAM_SETS.length, 5);

  const svc = createOppeBackendService({ persistPath: null });

  const studentA = { id: 'student-a-uuid', name: 'Aarav', house: 'Sundarbans', role: 'student' };
  const studentB = { id: 'student-b-uuid', name: 'Diya', house: 'Nilgiri', role: 'student' };
  const admin = { id: 'admin-uuid', name: 'WebAdmin', house: 'Sundarbans', role: 'admin' };

  // 2. Concurrent assignment requests for same student must yield identical permanent assignment
  const concurrent = await Promise.all([
    svc.ensureAssignment(studentA),
    svc.ensureAssignment(studentA),
    svc.ensureAssignment(studentA),
    svc.ensureAssignment(studentA),
  ]);
  const setA = concurrent[0].set_number;
  assert.ok(concurrent.every((a) => a.set_number === setA), 'Concurrent assignments must agree');

  // 3. Second student gets independent balanced assignment (never same count skew)
  const assignB = await svc.ensureAssignment(studentB);
  assert.notEqual(assignB.set_number, setA, 'Balanced assignment must spread first two students');

  // 4. Refresh / repeated state check preserves assignment
  const stateA1 = await svc.getStudentState(studentA);
  assert.equal(stateA1.assignment.set_number, setA);
  assert.equal(stateA1.set.total_marks, 100);
  assert.equal(stateA1.set.questions.length, 7);

  // 5. Hidden test cases MUST NOT leak in student-facing question payloads
  for (const q of stateA1.set.questions) {
    assert.equal('reference_solution' in q, false, 'Reference solution must never leak');
    assert.equal('test_cases' in q, false, 'Raw test_cases must never leak');
    assert.ok(q.hidden_test_count > 0, 'Hidden tests must exist server-side');
    assert.ok(q.sample_tests.length >= 1, 'Sample tests must exist');
  }

  // 6. Start exam & verify server-side timer persistence
  const startRes1 = await svc.startAttempt(studentA);
  const startRes2 = await svc.startAttempt(studentA);
  assert.equal(startRes1.attempt.id, startRes2.attempt.id, 'Re-start must return same attempt');
  assert.equal(startRes1.attempt.ends_at, startRes2.attempt.ends_at, 'Refresh must not reset timer');

  // 7. Draft autosave & restoration
  const rawSetA = OPPE_SETS_BY_NUMBER.get(setA);
  const q1 = rawSetA.questions[0]; // Section 1 (10m, function)
  const q4 = rawSetA.questions[3]; // Section 2 (20m, function)
  const q7 = rawSetA.questions[6]; // Section 3 (15m, file_in_stdout)

  await svc.saveDraft(studentA, {
    questionSlug: q1.slug,
    sourceCode: q1.reference_solution,
    questionStates: { [q1.slug]: 'answered' },
    currentQuestionSlug: q4.slug,
  });
  const afterRefresh = await svc.getStudentState(studentA);
  assert.equal(afterRefresh.submissions[q1.slug].source_code, q1.reference_solution);
  assert.equal(afterRefresh.attempt.current_question_slug, q4.slug);

  // 8. Run sample tests (function)
  const sampleRun = await svc.evaluateQuestion(studentA, {
    questionSlug: q1.slug,
    sourceCode: q1.reference_solution,
    mode: 'run_sample',
  });
  assert.equal(sampleRun.status, 'passed');
  assert.equal(sampleRun.passed_sample_count, sampleRun.total_sample_count);

  // 9. Submit full evaluation for Section 1 Q1 (10m), Section 2 Q1 (20m), Section 3 Q2 (15m)
  const sub1 = await svc.evaluateQuestion(studentA, {
    questionSlug: q1.slug,
    sourceCode: q1.reference_solution,
    mode: 'submit_question',
  });
  assert.equal(sub1.marks_awarded, 10);

  const sub4 = await svc.evaluateQuestion(studentA, {
    questionSlug: q4.slug,
    sourceCode: q4.reference_solution,
    mode: 'submit_question',
  });
  assert.equal(sub4.marks_awarded, 20);

  const sub7 = await svc.evaluateQuestion(studentA, {
    questionSlug: q7.slug,
    sourceCode: q7.reference_solution,
    mode: 'submit_question',
  });
  assert.equal(sub7.marks_awarded, 15);

  // 10. Empty submission earns 0 marks; invalid code caught cleanly
  const emptyRes = await svc.evaluateQuestion(studentA, {
    questionSlug: rawSetA.questions[1].slug,
    sourceCode: '   ',
    mode: 'submit_question',
  });
  assert.equal(emptyRes.marks_awarded, 0);

  const badRes = await svc.evaluateQuestion(studentA, {
    questionSlug: rawSetA.questions[2].slug,
    sourceCode: 'def broken(:\n  pass\n',
    mode: 'submit_question',
  });
  assert.equal(badRes.status, 'compilation_error');
  assert.equal(badRes.marks_awarded, 0);

  // 11. Final exam submission calculates exact 10 + 20 + 15 = 45 / 100
  const fin = await svc.finalizeExam(studentA, { autoSubmitted: false });
  assert.equal(fin.result.total_score, 45);
  assert.equal(fin.result.max_score, 100);
  assert.deepEqual(
    fin.result.section_breakdown.map((b) => [b.score, b.max_score]),
    [
      [10, 30],
      [20, 40],
      [15, 30],
    ]
  );

  // 12. Duplicate final submission prevented
  const finDup = await svc.finalizeExam(studentA, { autoSubmitted: false });
  assert.equal(finDup.already_submitted, true);
  assert.equal(finDup.result.total_score, 45);

  // 13. Post-submission question evaluation rejected
  await assert.rejects(
    () =>
      svc.evaluateQuestion(studentA, {
        questionSlug: q1.slug,
        sourceCode: q1.reference_solution,
        mode: 'submit_question',
      }),
    (err) => err instanceof OppeHttpError && err.code === 'attempt_closed'
  );

  // 14. Leaderboard reflects /100 scoring
  const lb = svc.getLeaderboard();
  assert.equal(lb.length, 1);
  assert.equal(lb[0].total_score, 45);
  assert.equal(lb[0].max_score, 100);
  assert.equal(lb[0].house_name, 'Sundarbans');

  // 15. Unauthorized student cannot access admin endpoints
  assert.throws(
    () => svc.getAdminOverview(studentA),
    (err) => err instanceof OppeHttpError && err.code === 'forbidden'
  );
  assert.throws(
    () => svc.resetStudentAssignment(studentA, studentB.id),
    (err) => err instanceof OppeHttpError && err.code === 'forbidden'
  );

  // 16. Admin can inspect overview, review code, and reset attempt/assignment
  const ov = svc.getAdminOverview(admin);
  assert.equal(ov.metrics.assigned_students, 2);
  assert.equal(ov.metrics.submitted_count, 1);
  assert.equal(ov.metrics.average_score, 45);

  const review = svc.getAdminStudentSubmissions(admin, studentA.id);
  assert.equal(review.submissions.length, 7);

  await svc.resetStudentAttempt(admin, studentA.id);
  const afterReset = await svc.getStudentState(studentA);
  assert.equal(afterReset.attempt, null);
  assert.equal(afterReset.result, null);
  assert.equal(afterReset.assignment.set_number, setA, 'Attempt reset keeps same assigned set');

  await svc.resetStudentAssignment(admin, studentA.id, 3);
  const afterReassign = await svc.getStudentState(studentA);
  assert.equal(afterReassign.assignment.set_number, 3);

  console.log('ALL OPPE BACKEND & SECURITY INTEGRATION TESTS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
