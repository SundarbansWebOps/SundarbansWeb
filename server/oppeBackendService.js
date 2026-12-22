// Modular server-side OPPE Exam Backend Service.
// Handles:
// - Atomic balanced-random permanent student set assignment (concurrency-safe queue lock)
// - Server-enforced 120-minute exam timers (started_at / ends_at persisted on disk)
// - Autosaving drafts & per-question evaluation via isolated Python sandbox
// - Strict hidden test protection (NEVER returns hidden inputs or expected outputs)
// - Official OPPE marking scheme: Section 1 (3x10=30) + Section 2 (2x20=40) + Section 3 (2x15=30) = 100
// - Duplicate final submission & post-deadline protection
// - Admin overview, assignment reset, attempt reset, and submission review
// - Clean leaderboard (/100 marks)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomInt, randomUUID } from 'node:crypto';
import {
  computeQuestionMarks,
  computeSectionBreakdown,
  OPPE_DEFAULT_DURATION_MINUTES,
  OPPE_TOTAL_MARKS,
} from '../src/data/oppeMarking.js';
import {
  getPublicSetDetail,
  getPublicSetSummary,
  OPPE_EXAM_SETS,
  OPPE_SETS_BY_NUMBER,
} from './oppeQuestionBank.js';
import { executePythonTestCases } from './oppeExecutionEngine.js';

const GRACE_WINDOW_MS = 15_000;

function createEmptyState() {
  return {
    version: 1,
    assignments: {}, // userId -> { id, user_id, student_name, student_email, set_number, assigned_at, assignment_method }
    attempts: {}, // userId -> { id, user_id, assignment_id, set_number, status, duration_minutes, started_at, ends_at, submitted_at, current_question_slug, question_states }
    submissions: {}, // `${attemptId}:${slug}` -> submission record
    results: {}, // userId -> final result record
    audit_logs: [],
  };
}

export class OppeHttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function createOppeBackendService({
  persistPath = null,
  executor = executePythonTestCases,
} = {}) {
  let state = createEmptyState();
  let lockChain = Promise.resolve();

  function load() {
    if (!persistPath || !existsSync(persistPath)) return;
    try {
      const parsed = JSON.parse(readFileSync(persistPath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        state = { ...createEmptyState(), ...parsed };
      }
    } catch {
      /* ignore corrupt dev file and start fresh */
    }
  }

  function save() {
    if (!persistPath) return;
    try {
      mkdirSync(dirname(persistPath), { recursive: true });
      writeFileSync(persistPath, JSON.stringify(state, null, 2), 'utf8');
    } catch {
      /* ignore sandbox read-only fs errors in dev */
    }
  }

  function withLock(fn) {
    const run = lockChain.then(fn, fn);
    lockChain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  function logAudit(actor, action, details = {}) {
    state.audit_logs.unshift({
      id: randomUUID(),
      at: new Date().toISOString(),
      actor: String(actor || 'system'),
      action,
      details,
    });
    if (state.audit_logs.length > 200) state.audit_logs.length = 200;
  }

  load();

  function assertUser(user) {
    if (!user || !user.id || typeof user.id !== 'string') {
      throw new OppeHttpError(401, 'unauthenticated', 'Authenticated student identity required.');
    }
    return {
      id: user.id.trim(),
      name: String(user.name || user.display_name || user.email || 'Student').trim().slice(0, 80),
      house: String(user.house || user.house_name || '').trim().slice(0, 60),
      email: String(user.email || '').trim(),
      role: user.role === 'admin' ? 'admin' : 'student',
    };
  }

  function assertAdmin(actor) {
    const u = assertUser(actor);
    if (u.role !== 'admin') {
      throw new OppeHttpError(403, 'forbidden', 'Administrator access required.');
    }
    return u;
  }

  function pickBalancedSetNumber() {
    const counts = new Map();
    for (const set of OPPE_EXAM_SETS) counts.set(set.set_number, 0);
    for (const a of Object.values(state.assignments)) {
      if (counts.has(a.set_number)) {
        counts.set(a.set_number, counts.get(a.set_number) + 1);
      }
    }
    const minCount = Math.min(...counts.values());
    const candidates = [...counts.entries()]
      .filter(([, c]) => c === minCount)
      .map(([num]) => num);
    return candidates[randomInt(0, candidates.length)];
  }

  function getAttemptSubmissionsMap(attemptId) {
    const map = {};
    const prefix = `${attemptId}:`;
    for (const [key, val] of Object.entries(state.submissions)) {
      if (key.startsWith(prefix)) {
        map[val.question_slug] = val;
      }
    }
    return map;
  }

  function buildResultObject({ userId, studentName, houseName, setNumber, attempt, autoSubmitted }) {
    const set = OPPE_SETS_BY_NUMBER.get(setNumber);
    const subMap = getAttemptSubmissionsMap(attempt.id);
    const questionBreakdown = set.questions.map((q) => {
      const sub = subMap[q.slug];
      const sampleCount = q.test_cases.filter((tc) => tc.is_sample).length;
      const hiddenCount = q.test_cases.filter((tc) => !tc.is_sample).length;
      const attempted = Boolean(sub?.source_code && sub.source_code.trim() && sub.source_code.trim() !== q.starter_code.trim());
      return {
        slug: q.slug,
        title: q.title,
        section: q.section,
        question_number: q.question_number,
        question_type: q.question_type,
        difficulty: q.difficulty,
        max_marks: q.marks,
        marks_awarded: Number(sub?.marks_awarded ?? 0),
        passed_sample_count: Number(sub?.passed_sample_count ?? 0),
        total_sample_count: sampleCount,
        passed_hidden_count: Number(sub?.passed_hidden_count ?? 0),
        total_hidden_count: hiddenCount,
        attempted,
        status: sub?.status || 'not_attempted',
        runtime_ms: sub?.runtime_ms ?? null,
        submitted_at: sub?.submitted_at ?? null,
      };
    });

    const sectionBreakdown = computeSectionBreakdown(questionBreakdown);
    const totalScore = Number(
      questionBreakdown.reduce((sum, q) => sum + Number(q.marks_awarded || 0), 0).toFixed(2)
    );
    const questionsAttempted = questionBreakdown.filter((q) => q.attempted).length;
    const questionsPassed = questionBreakdown.filter((q) => q.status === 'passed').length;
    const questionsFailed = questionBreakdown.filter(
      (q) => q.attempted && q.status !== 'passed'
    ).length;

    return {
      id: randomUUID(),
      attempt_id: attempt.id,
      user_id: userId,
      student_name: studentName,
      house_name: houseName || '',
      set_number: set.set_number,
      set_title: set.title,
      total_score: totalScore,
      max_score: OPPE_TOTAL_MARKS,
      percentage: Number(((totalScore / OPPE_TOTAL_MARKS) * 100).toFixed(2)),
      section_breakdown: sectionBreakdown,
      question_breakdown: questionBreakdown,
      questions_attempted: questionsAttempted,
      questions_passed: questionsPassed,
      questions_failed: questionsFailed,
      auto_submitted: Boolean(autoSubmitted),
      submitted_at: attempt.submitted_at,
      evaluated_at: new Date().toISOString(),
    };
  }

  async function ensureAssignment(rawUser) {
    const user = assertUser(rawUser);
    return withLock(() => {
      if (state.assignments[user.id]) {
        // Keep display name & house fresh without ever changing assigned set.
        let changed = false;
        if (user.name && state.assignments[user.id].student_name !== user.name) {
          state.assignments[user.id].student_name = user.name;
          changed = true;
        }
        if (user.house && state.assignments[user.id].house_name !== user.house) {
          state.assignments[user.id].house_name = user.house;
          changed = true;
        }
        if (changed) save();
        return state.assignments[user.id];
      }
      const setNumber = pickBalancedSetNumber();
      const assignment = {
        id: randomUUID(),
        user_id: user.id,
        student_name: user.name,
        house_name: user.house || '',
        student_email: user.email,
        set_number: setNumber,
        assignment_method: 'balanced_random',
        assigned_at: new Date().toISOString(),
      };
      state.assignments[user.id] = assignment;
      save();
      return assignment;
    });
  }

  async function getStudentState(rawUser, { autoAssign = true } = {}) {
    const user = assertUser(rawUser);
    let assignment = state.assignments[user.id] || null;
    if (!assignment && autoAssign) {
      assignment = await ensureAssignment(user);
    }
    if (!assignment) {
      return {
        assignment: null,
        set: null,
        attempt: null,
        submissions: {},
        result: null,
        server_time: new Date().toISOString(),
      };
    }

    let attempt = state.attempts[user.id] || null;
    let result = state.results[user.id] || null;

    // Auto-finalize if server-side deadline has expired while in_progress.
    if (attempt && attempt.status === 'in_progress') {
      if (Date.now() > new Date(attempt.ends_at).getTime()) {
        await finalizeExam(user, { autoSubmitted: true, bypassGrace: true });
        attempt = state.attempts[user.id];
        result = state.results[user.id];
      }
    }

    const setDetail = getPublicSetDetail(assignment.set_number);
    const submissions = attempt ? getAttemptSubmissionsMap(attempt.id) : {};

    return {
      assignment,
      set: setDetail,
      attempt,
      submissions,
      result,
      server_time: new Date().toISOString(),
    };
  }

  async function startAttempt(rawUser) {
    const user = assertUser(rawUser);
    const assignment = await ensureAssignment(user);
    return withLock(() => {
      const existing = state.attempts[user.id];
      if (existing) {
        return {
          attempt: existing,
          set: getPublicSetDetail(assignment.set_number),
          submissions: getAttemptSubmissionsMap(existing.id),
          result: state.results[user.id] || null,
          server_time: new Date().toISOString(),
        };
      }
      const set = OPPE_SETS_BY_NUMBER.get(assignment.set_number);
      const durationMinutes = set.duration_minutes || OPPE_DEFAULT_DURATION_MINUTES;
      const startedMs = Date.now();
      const endsMs = startedMs + durationMinutes * 60_000;
      const attempt = {
        id: randomUUID(),
        user_id: user.id,
        assignment_id: assignment.id,
        set_number: assignment.set_number,
        status: 'in_progress',
        duration_minutes: durationMinutes,
        started_at: new Date(startedMs).toISOString(),
        ends_at: new Date(endsMs).toISOString(),
        submitted_at: null,
        current_question_slug: set.questions[0].slug,
        question_states: { [set.questions[0].slug]: 'visited' },
      };
      state.attempts[user.id] = attempt;
      save();
      return {
        attempt,
        set: getPublicSetDetail(assignment.set_number),
        submissions: {},
        result: null,
        server_time: new Date().toISOString(),
      };
    });
  }

  async function saveDraft(rawUser, { questionSlug, sourceCode, questionStates, currentQuestionSlug }) {
    const user = assertUser(rawUser);
    return withLock(() => {
      const attempt = state.attempts[user.id];
      if (!attempt) throw new OppeHttpError(404, 'no_attempt', 'Exam attempt has not started.');
      if (attempt.status !== 'in_progress') {
        throw new OppeHttpError(409, 'attempt_closed', 'Examination has already been submitted.');
      }
      if (Date.now() > new Date(attempt.ends_at).getTime() + GRACE_WINDOW_MS) {
        throw new OppeHttpError(409, 'exam_expired', 'Examination deadline has passed.');
      }
      const set = OPPE_SETS_BY_NUMBER.get(attempt.set_number);
      const q = set.questions.find((item) => item.slug === questionSlug);
      if (!q) throw new OppeHttpError(404, 'question_not_found', 'Question not in assigned set.');
      const code = String(sourceCode ?? '');
      if (code.length > 65_536) throw new OppeHttpError(400, 'code_too_large', 'Max code size is 64 KB.');

      const key = `${attempt.id}:${q.slug}`;
      const existing = state.submissions[key];
      state.submissions[key] = {
        attempt_id: attempt.id,
        user_id: user.id,
        question_slug: q.slug,
        section: q.section,
        source_code: code,
        status: existing?.is_final ? existing.status : code.trim() ? 'draft' : 'not_attempted',
        passed_sample_count: existing?.passed_sample_count ?? 0,
        total_sample_count: q.test_cases.filter((tc) => tc.is_sample).length,
        passed_hidden_count: existing?.passed_hidden_count ?? 0,
        total_hidden_count: q.test_cases.filter((tc) => !tc.is_sample).length,
        marks_awarded: existing?.marks_awarded ?? 0,
        max_marks: q.marks,
        runtime_ms: existing?.runtime_ms ?? null,
        memory_kb: existing?.memory_kb ?? null,
        stderr: existing?.stderr ?? '',
        is_final: Boolean(existing?.is_final),
        submitted_at: existing?.submitted_at ?? null,
        updated_at: new Date().toISOString(),
      };
      if (questionStates && typeof questionStates === 'object') {
        attempt.question_states = { ...attempt.question_states, ...questionStates };
      }
      if (currentQuestionSlug) attempt.current_question_slug = currentQuestionSlug;
      save();
      return { ok: true, saved_at: state.submissions[key].updated_at };
    });
  }

  async function evaluateQuestion(rawUser, { questionSlug, sourceCode, mode = 'run_sample', bypassDeadline = false }) {
    const user = assertUser(rawUser);
    const attempt = state.attempts[user.id];
    if (!attempt) throw new OppeHttpError(404, 'no_attempt', 'Exam attempt has not started.');
    if (!bypassDeadline && attempt.status !== 'in_progress') {
      throw new OppeHttpError(409, 'attempt_closed', 'Examination has already been submitted.');
    }
    if (!bypassDeadline && Date.now() > new Date(attempt.ends_at).getTime() + GRACE_WINDOW_MS) {
      throw new OppeHttpError(409, 'exam_expired', 'Examination deadline has passed.');
    }

    const set = OPPE_SETS_BY_NUMBER.get(attempt.set_number);
    const q = set.questions.find((item) => item.slug === questionSlug);
    if (!q) throw new OppeHttpError(404, 'question_not_found', 'Question not in assigned set.');

    const code = String(sourceCode ?? '');
    if (code.length > 65_536) throw new OppeHttpError(400, 'code_too_large', 'Max code size is 64 KB.');

    const sampleCases = q.test_cases.filter((tc) => tc.is_sample);
    const hiddenCases = q.test_cases.filter((tc) => !tc.is_sample);

    if (!code.trim()) {
      return {
        mode,
        status: 'wrong_answer',
        passed_sample_count: 0,
        total_sample_count: sampleCases.length,
        passed_hidden_count: 0,
        total_hidden_count: hiddenCases.length,
        marks_awarded: 0,
        max_marks: q.marks,
        runtime_ms: 0,
        stderr: 'No Python code provided.',
        cases: [],
      };
    }

    const isRunOnly = mode === 'run_sample';
    const casesToRun = isRunOnly ? sampleCases : q.test_cases;
    const execRes = await executor({
      mode: q.question_type,
      sourceCode: code,
      functionName: q.function_name,
      testCases: casesToRun,
      fileName: q.file_name,
      timeoutMs: 4000,
      memoryLimitMb: 256,
    });

    const cases = execRes.cases || [];
    const passedSample = cases.filter((c) => c.is_sample && c.passed).length;
    const passedHidden = cases.filter((c) => !c.is_sample && c.passed).length;

    // Never expose hidden test inputs or expected outputs.
    const safeSampleCases = cases
      .filter((c) => c.is_sample)
      .map((c, idx) => ({
        index: idx + 1,
        is_sample: true,
        passed: Boolean(c.passed),
        status: c.status,
        input: sampleCases[idx]?.input_data ?? null,
        stdout: c.stdout ?? '',
        expected: c.expected ?? '',
        stderr: c.stderr ?? '',
      }));

    if (isRunOnly) {
      return {
        mode: 'run_sample',
        engine: execRes.engine,
        status: passedSample === sampleCases.length ? 'passed' : execRes.overallStatus,
        passed_sample_count: passedSample,
        total_sample_count: sampleCases.length,
        runtime_ms: execRes.runtimeMs,
        memory_kb: execRes.memoryKb,
        stderr: execRes.stderr,
        cases: safeSampleCases,
      };
    }

    const marksAwarded = computeQuestionMarks({
      section: q.section,
      maxMarks: q.marks,
      passedSample,
      totalSample: sampleCases.length,
      passedHidden,
      totalHidden: hiddenCases.length,
    });
    const finalStatus =
      marksAwarded === q.marks
        ? 'passed'
        : marksAwarded > 0
          ? 'partial'
          : execRes.overallStatus === 'accepted'
            ? 'wrong_answer'
            : execRes.overallStatus;

    return withLock(() => {
      const key = `${attempt.id}:${q.slug}`;
      state.submissions[key] = {
        attempt_id: attempt.id,
        user_id: user.id,
        question_slug: q.slug,
        section: q.section,
        source_code: code,
        status: finalStatus,
        passed_sample_count: passedSample,
        total_sample_count: sampleCases.length,
        passed_hidden_count: passedHidden,
        total_hidden_count: hiddenCases.length,
        marks_awarded: marksAwarded,
        max_marks: q.marks,
        runtime_ms: execRes.runtimeMs,
        memory_kb: execRes.memoryKb,
        stderr: String(execRes.stderr || '').slice(0, 4000),
        is_final: true,
        submitted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      save();
      return {
        mode: 'submit_question',
        engine: execRes.engine,
        status: finalStatus,
        passed_sample_count: passedSample,
        total_sample_count: sampleCases.length,
        passed_hidden_count: passedHidden,
        total_hidden_count: hiddenCases.length,
        marks_awarded: marksAwarded,
        max_marks: q.marks,
        runtime_ms: execRes.runtimeMs,
        memory_kb: execRes.memoryKb,
        stderr: execRes.stderr,
        sample_cases: safeSampleCases,
      };
    });
  }

  async function finalizeExam(rawUser, { autoSubmitted = false, bypassGrace = false } = {}) {
    const user = assertUser(rawUser);
    const attempt = state.attempts[user.id];
    if (!attempt) throw new OppeHttpError(404, 'no_attempt', 'No exam attempt found.');
    if (attempt.status !== 'in_progress') {
      return { already_submitted: true, result: state.results[user.id] || null };
    }

    // Evaluate any question that has saved code not yet evaluated (or changed since last eval).
    const set = OPPE_SETS_BY_NUMBER.get(attempt.set_number);
    for (const q of set.questions) {
      const sub = state.submissions[`${attempt.id}:${q.slug}`];
      if (sub && sub.source_code && sub.source_code.trim() && !sub.is_final) {
        await evaluateQuestion(user, {
          questionSlug: q.slug,
          sourceCode: sub.source_code,
          mode: 'submit_question',
          bypassDeadline: true,
        });
      }
    }

    return withLock(() => {
      const current = state.attempts[user.id];
      if (!current || current.status !== 'in_progress') {
        return { already_submitted: true, result: state.results[user.id] || null };
      }
      const isLate = Date.now() > new Date(current.ends_at).getTime() + GRACE_WINDOW_MS;
      current.status = autoSubmitted || (isLate && !bypassGrace) ? 'auto_submitted' : 'submitted';
      current.submitted_at = new Date().toISOString();

      const assignment = state.assignments[user.id];
      const result = buildResultObject({
        userId: user.id,
        studentName: assignment?.student_name || user.name,
        houseName: assignment?.house_name || user.house || '',
        setNumber: current.set_number,
        attempt: current,
        autoSubmitted: current.status === 'auto_submitted',
      });
      state.results[user.id] = result;
      save();
      return { ok: true, already_submitted: false, result };
    });
  }

  function getLeaderboard() {
    return Object.values(state.results)
      .sort(
        (a, b) =>
          b.total_score - a.total_score ||
          new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime()
      )
      .map((r, i) => ({
        rank: i + 1,
        user_id: r.user_id,
        student_name: r.student_name,
        house_name: r.house_name || state.assignments[r.user_id]?.house_name || '',
        set_number: r.set_number,
        total_score: r.total_score,
        max_score: OPPE_TOTAL_MARKS,
        questions_passed: r.questions_passed,
        submitted_at: r.submitted_at,
      }));
  }

  function getAdminOverview(actor) {
    assertAdmin(actor);
    const setCounts = {};
    for (const s of OPPE_EXAM_SETS) setCounts[s.set_number] = 0;
    for (const a of Object.values(state.assignments)) {
      setCounts[a.set_number] = (setCounts[a.set_number] || 0) + 1;
    }

    const students = Object.values(state.assignments).map((a) => {
      const attempt = state.attempts[a.user_id] || null;
      const result = state.results[a.user_id] || null;
      return {
        user_id: a.user_id,
        student_name: a.student_name,
        house_name: a.house_name || '',
        student_email: a.student_email,
        set_number: a.set_number,
        assigned_at: a.assigned_at,
        attempt_id: attempt?.id || null,
        attempt_status: attempt?.status || 'not_started',
        started_at: attempt?.started_at || null,
        ends_at: attempt?.ends_at || null,
        submitted_at: attempt?.submitted_at || null,
        total_score: result?.total_score ?? null,
        max_score: OPPE_TOTAL_MARKS,
        questions_passed: result?.questions_passed ?? null,
        section_breakdown: result?.section_breakdown ?? null,
      };
    });

    const results = Object.values(state.results);
    const avgScore = results.length
      ? Number((results.reduce((s, r) => s + r.total_score, 0) / results.length).toFixed(2))
      : 0;

    return {
      total_marks: OPPE_TOTAL_MARKS,
      sets: OPPE_EXAM_SETS.map((s) => ({
        ...getPublicSetSummary(s),
        assigned_count: setCounts[s.set_number] || 0,
        questions: s.questions.map((q) => ({
          slug: q.slug,
          section: q.section,
          question_number: q.question_number,
          title: q.title,
          question_type: q.question_type,
          difficulty: q.difficulty,
          marks: q.marks,
          sample_count: q.test_cases.filter((tc) => tc.is_sample).length,
          hidden_count: q.test_cases.filter((tc) => !tc.is_sample).length,
        })),
      })),
      metrics: {
        assigned_students: students.length,
        active_attempts: students.filter((s) => s.attempt_status === 'in_progress').length,
        submitted_count: results.length,
        average_score: avgScore,
        max_score: OPPE_TOTAL_MARKS,
      },
      students,
      audit_logs: state.audit_logs.slice(0, 30),
    };
  }

  function getAdminStudentSubmissions(actor, studentUserId) {
    assertAdmin(actor);
    const assignment = state.assignments[studentUserId];
    const attempt = state.attempts[studentUserId];
    if (!assignment || !attempt) return { submissions: [] };
    const set = OPPE_SETS_BY_NUMBER.get(assignment.set_number);
    const subMap = getAttemptSubmissionsMap(attempt.id);
    return {
      student_name: assignment.student_name,
      house_name: assignment.house_name || '',
      set_number: assignment.set_number,
      attempt_status: attempt.status,
      submissions: set.questions.map((q) => {
        const sub = subMap[q.slug];
        return {
          slug: q.slug,
          title: q.title,
          section: q.section,
          question_number: q.question_number,
          question_type: q.question_type,
          max_marks: q.marks,
          marks_awarded: Number(sub?.marks_awarded ?? 0),
          status: sub?.status || 'not_attempted',
          passed_sample_count: sub?.passed_sample_count ?? 0,
          total_sample_count: q.test_cases.filter((tc) => tc.is_sample).length,
          passed_hidden_count: sub?.passed_hidden_count ?? 0,
          total_hidden_count: q.test_cases.filter((tc) => !tc.is_sample).length,
          source_code: sub?.source_code || '',
          stderr: sub?.stderr || '',
          submitted_at: sub?.submitted_at || null,
        };
      }),
    };
  }

  function resetStudentAssignment(actor, studentUserId, newSetNumber = null) {
    const admin = assertAdmin(actor);
    return withLock(() => {
      delete state.results[studentUserId];
      const oldAttempt = state.attempts[studentUserId];
      if (oldAttempt) {
        const prefix = `${oldAttempt.id}:`;
        for (const key of Object.keys(state.submissions)) {
          if (key.startsWith(prefix)) delete state.submissions[key];
        }
        delete state.attempts[studentUserId];
      }
      const prev = state.assignments[studentUserId];
      if (newSetNumber && OPPE_SETS_BY_NUMBER.has(Number(newSetNumber))) {
        state.assignments[studentUserId] = {
          id: randomUUID(),
          user_id: studentUserId,
          student_name: prev?.student_name || 'Student',
          house_name: prev?.house_name || '',
          student_email: prev?.student_email || '',
          set_number: Number(newSetNumber),
          assignment_method: 'admin_assigned',
          assigned_at: new Date().toISOString(),
        };
        logAudit(admin.name, 'reassign_student_set', {
          student_id: studentUserId,
          set_number: Number(newSetNumber),
        });
      } else {
        delete state.assignments[studentUserId];
        logAudit(admin.name, 'reset_student_assignment', { student_id: studentUserId });
      }
      save();
      return { ok: true };
    });
  }

  function resetStudentAttempt(actor, studentUserId) {
    const admin = assertAdmin(actor);
    return withLock(() => {
      delete state.results[studentUserId];
      const oldAttempt = state.attempts[studentUserId];
      if (oldAttempt) {
        const prefix = `${oldAttempt.id}:`;
        for (const key of Object.keys(state.submissions)) {
          if (key.startsWith(prefix)) delete state.submissions[key];
        }
        delete state.attempts[studentUserId];
      }
      logAudit(admin.name, 'reset_student_attempt', { student_id: studentUserId });
      save();
      return { ok: true };
    });
  }

  return {
    ensureAssignment,
    getStudentState,
    startAttempt,
    saveDraft,
    evaluateQuestion,
    finalizeExam,
    getLeaderboard,
    getAdminOverview,
    getAdminStudentSubmissions,
    resetStudentAssignment,
    resetStudentAttempt,
    getPublicSetsSummary: () => OPPE_EXAM_SETS.map(getPublicSetSummary),
  };
}
