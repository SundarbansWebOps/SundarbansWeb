import { admin, HttpError, readJson, requireActiveMember, serveArena } from '../_shared/arena.ts';
import { buildOppePythonHarness, computeQuestionMarks, OPPE_RESULT_MARKER } from '../_shared/oppeHarness.ts';

const WANDBOX_URL = 'https://wandbox.org/api/compile.json';
const GRACE_MS = 15_000;

function toBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string | null | undefined): string {
  if (!b64) return '';
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return b64;
  }
}

async function runHarness(harness: string, timeLimitSec = 4, memoryLimitKb = 262_144) {
  const apiUrl = (Deno.env.get('JUDGE0_API_URL') ?? '').replace(/\/$/, '');
  if (!apiUrl) {
    const t0 = Date.now();
    const res = await fetch(WANDBOX_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'SundarbansOPPE/1.0' },
      body: JSON.stringify({ compiler: 'cpython-3.15.2', code: harness, stdin: '' }),
    });
    if (!res.ok) throw new HttpError(502, 'sandbox_error', `Sandbox HTTP ${res.status}`);
    const data = await res.json();
    const signal = String(data?.signal ?? '');
    return {
      timedOut: signal === 'SIGKILL' || signal === 'SIGXCPU',
      stdout: String(data?.program_output ?? ''),
      stderr: String(data?.program_error ?? data?.compiler_error ?? ''),
      runtimeMs: Math.max(1, Date.now() - t0),
      memoryKb: null as number | null,
    };
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const rapidKey = Deno.env.get('JUDGE0_RAPIDAPI_KEY');
  const rapidHost = Deno.env.get('JUDGE0_RAPIDAPI_HOST');
  const authToken = Deno.env.get('JUDGE0_AUTH_TOKEN');
  if (rapidKey) headers['x-rapidapi-key'] = rapidKey;
  if (rapidHost) headers['x-rapidapi-host'] = rapidHost;
  if (authToken) headers['X-Auth-Token'] = authToken;

  const res = await fetch(`${apiUrl}/submissions?base64_encoded=true&wait=true`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      language_id: 71,
      source_code: toBase64(harness),
      stdin: '',
      cpu_time_limit: Math.min(10, Math.max(1, timeLimitSec)),
      wall_time_limit: Math.min(15, Math.max(2, timeLimitSec * 2)),
      memory_limit: Math.min(512_000, Math.max(64_000, memoryLimitKb)),
    }),
  });
  if (!res.ok) throw new HttpError(502, 'judge0_error', `Judge0 HTTP ${res.status}`);
  const data = await res.json();
  return {
    timedOut: Number(data?.status?.id ?? 0) === 5,
    stdout: fromBase64(data?.stdout),
    stderr: fromBase64(data?.stderr) || fromBase64(data?.compile_output),
    runtimeMs: data?.time ? Math.round(Number(data.time) * 1000) : 0,
    memoryKb: data?.memory ? Number(data.memory) : null,
  };
}

function parseVerdict(stdout: string, stderr: string, timedOut: boolean, isSample: boolean) {
  if (timedOut) {
    return {
      passed: false,
      status: 'time_limit_exceeded',
      stdout: null,
      expected: null,
      stderr: isSample ? 'Time Limit Exceeded' : '',
    };
  }
  const idx = stdout.lastIndexOf(OPPE_RESULT_MARKER);
  if (idx === -1) {
    return {
      passed: false,
      status: 'runtime_error',
      stdout: isSample ? stdout.slice(0, 1000) : null,
      expected: null,
      stderr: isSample ? stderr.slice(0, 1000) : '',
    };
  }
  try {
    const parsed = JSON.parse(stdout.slice(idx + OPPE_RESULT_MARKER.length).trim().split('\n')[0]);
    return {
      passed: Boolean(parsed.passed),
      status: String(parsed.status || (parsed.passed ? 'accepted' : 'wrong_answer')),
      stdout: isSample ? parsed.stdout : null,
      expected: isSample ? parsed.expected : null,
      stderr: isSample ? String(parsed.stderr || '') : '',
    };
  } catch {
    return {
      passed: false,
      status: 'runtime_error',
      stdout: null,
      expected: null,
      stderr: isSample ? 'Malformed sandbox output' : '',
    };
  }
}

serveArena('oppe-execute', async (req) => {
  const user = await requireActiveMember(req);
  const body = await readJson(req, 150_000);
  const action = typeof body.action === 'string' ? body.action : '';

  if (action === 'run_sample' || action === 'submit_question') {
    const questionId = typeof body.question_id === 'string' ? body.question_id : '';
    const sourceCode = typeof body.source_code === 'string' ? body.source_code : '';
    if (!questionId) throw new HttpError(400, 'invalid_input', 'question_id is required');
    if (sourceCode.length > 65_536) throw new HttpError(400, 'code_too_large', 'Max code size is 64 KB');

    const { data: assign } = await admin
      .from('student_exam_assignments')
      .select('id, set_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (!assign) throw new HttpError(403, 'not_assigned', 'No exam set assigned to this student.');

    const { data: attempt } = await admin
      .from('exam_attempts')
      .select('*')
      .eq('assignment_id', assign.id)
      .maybeSingle();
    if (!attempt || attempt.status !== 'in_progress') {
      throw new HttpError(409, 'attempt_closed', 'Examination attempt is not active.');
    }
    if (Date.now() > new Date(attempt.ends_at).getTime() + GRACE_MS) {
      throw new HttpError(409, 'exam_expired', 'Examination deadline has passed.');
    }

    const { data: question } = await admin
      .from('exam_questions')
      .select('*')
      .eq('id', questionId)
      .eq('set_id', assign.set_id)
      .maybeSingle();
    if (!question) throw new HttpError(404, 'question_not_found', 'Question not in assigned exam set.');

    const { data: testCases } = await admin
      .from('exam_test_cases')
      .select('*')
      .eq('question_id', question.id)
      .order('is_sample', { ascending: false })
      .order('order_index', { ascending: true });

    const allCases = testCases ?? [];
    const casesToRun = action === 'run_sample' ? allCases.filter((tc) => tc.is_sample) : allCases;
    const caseResults: Array<Record<string, unknown>> = [];
    let passedSample = 0;
    let totalSample = 0;
    let passedHidden = 0;
    let totalHidden = 0;
    let maxRuntimeMs = 0;
    let maxMemoryKb = 0;
    let firstErr = '';
    let overallStatus = 'passed';

    for (let i = 0; i < casesToRun.length; i++) {
      const tc = casesToRun[i];
      if (tc.is_sample) totalSample++;
      else totalHidden++;
      const harness = buildOppePythonHarness({
        mode: question.question_type,
        sourceCode,
        functionName: question.function_name,
        testCase: { input_data: tc.input_data, expected_output: tc.expected_output },
        fileName: question.file_name,
      });
      const exec = await runHarness(
        harness,
        Math.ceil((question.time_limit_ms ?? 4000) / 1000),
        (question.memory_limit_mb ?? 256) * 1024
      );
      maxRuntimeMs = Math.max(maxRuntimeMs, exec.runtimeMs);
      maxMemoryKb = Math.max(maxMemoryKb, exec.memoryKb ?? 0);
      const verdict = parseVerdict(exec.stdout, exec.stderr, exec.timedOut, Boolean(tc.is_sample));
      if (verdict.passed) {
        if (tc.is_sample) passedSample++;
        else passedHidden++;
      } else if (overallStatus === 'passed') {
        overallStatus = verdict.status;
        firstErr = verdict.stderr;
      }
      caseResults.push({
        index: i + 1,
        is_sample: Boolean(tc.is_sample),
        passed: verdict.passed,
        status: verdict.status,
        stdout: verdict.stdout,
        expected: verdict.expected,
        stderr: verdict.stderr,
      });
    }

    if (action === 'run_sample') {
      return {
        mode: 'run_sample',
        status: passedSample === totalSample ? 'passed' : overallStatus,
        passed_sample_count: passedSample,
        total_sample_count: totalSample,
        runtime_ms: maxRuntimeMs,
        memory_kb: maxMemoryKb || null,
        stderr: firstErr,
        cases: caseResults,
      };
    }

    const marksAwarded = computeQuestionMarks({
      maxMarks: question.marks,
      passedSample,
      totalSample,
      passedHidden,
      totalHidden,
    });
    const finalStatus =
      marksAwarded === question.marks
        ? 'passed'
        : marksAwarded > 0
          ? 'partial'
          : overallStatus === 'passed'
            ? 'wrong_answer'
            : overallStatus;

    await admin.from('exam_submissions').upsert(
      {
        attempt_id: attempt.id,
        user_id: user.id,
        question_id: question.id,
        section: question.section,
        source_code: sourceCode,
        status: finalStatus,
        passed_sample_count: passedSample,
        total_sample_count: totalSample,
        passed_hidden_count: passedHidden,
        total_hidden_count: totalHidden,
        marks_awarded: marksAwarded,
        max_marks: question.marks,
        stderr: firstErr.slice(0, 4000),
        runtime_ms: maxRuntimeMs,
        memory_kb: maxMemoryKb || null,
        is_final: true,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: 'attempt_id,question_id' }
    );

    return {
      mode: 'submit_question',
      status: finalStatus,
      passed_sample_count: passedSample,
      total_sample_count: totalSample,
      passed_hidden_count: passedHidden,
      total_hidden_count: totalHidden,
      marks_awarded: marksAwarded,
      max_marks: question.marks,
      runtime_ms: maxRuntimeMs,
      memory_kb: maxMemoryKb || null,
      stderr: firstErr,
      sample_cases: caseResults.filter((c) => c.is_sample),
    };
  }

  if (action === 'submit_exam') {
    const autoSubmitted = Boolean(body.auto_submitted);
    const { data: assign } = await admin
      .from('student_exam_assignments')
      .select('id, set_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (!assign) throw new HttpError(403, 'not_assigned', 'No exam set assigned.');

    const { data: attempt } = await admin
      .from('exam_attempts')
      .select('*')
      .eq('assignment_id', assign.id)
      .maybeSingle();
    if (!attempt) throw new HttpError(404, 'no_attempt', 'No exam attempt found.');
    if (attempt.status !== 'in_progress') {
      const { data: existingResult } = await admin
        .from('exam_results')
        .select('*')
        .eq('attempt_id', attempt.id)
        .maybeSingle();
      return { already_submitted: true, result: existingResult };
    }

    const { data: member } = await admin
      .from('members')
      .select('preferred_name, full_name, email')
      .eq('id', user.id)
      .maybeSingle();
    const studentName =
      member?.preferred_name?.trim() || member?.full_name?.trim() || member?.email || 'Student';

    const { data: questions } = await admin
      .from('exam_questions')
      .select('*')
      .eq('set_id', assign.set_id)
      .order('order_index', { ascending: true });
    const { data: subs } = await admin
      .from('exam_submissions')
      .select('*')
      .eq('attempt_id', attempt.id);
    const subMap = new Map((subs ?? []).map((s) => [s.question_id, s]));

    const breakdown = (questions ?? []).map((q) => {
      const s = subMap.get(q.id);
      return {
        question_id: q.id,
        slug: q.slug,
        title: q.title,
        section: q.section,
        question_number: q.question_number,
        question_type: q.question_type,
        max_marks: q.marks,
        marks_awarded: Number(s?.marks_awarded ?? 0),
        passed_sample_count: s?.passed_sample_count ?? 0,
        total_sample_count: s?.total_sample_count ?? 0,
        passed_hidden_count: s?.passed_hidden_count ?? 0,
        total_hidden_count: s?.total_hidden_count ?? 0,
        attempted: Boolean(s?.source_code?.trim()),
        status: s?.status ?? 'not_attempted',
      };
    });

    const sectionBreakdown = [1, 2, 3].map((sec) => {
      const items = breakdown.filter((b) => b.section === sec);
      return {
        section: sec,
        score: Number(items.reduce((sum, b) => sum + b.marks_awarded, 0).toFixed(2)),
        max_score: sec === 1 ? 30 : sec === 2 ? 40 : 30,
        attempted: items.filter((b) => b.attempted).length,
        passed: items.filter((b) => b.status === 'passed').length,
      };
    });

    const totalScore = Number(breakdown.reduce((sum, b) => sum + b.marks_awarded, 0).toFixed(2));
    const submittedAt = new Date().toISOString();

    await admin
      .from('exam_attempts')
      .update({ status: autoSubmitted ? 'auto_submitted' : 'submitted', submitted_at: submittedAt })
      .eq('id', attempt.id);

    const { data: resultRow } = await admin
      .from('exam_results')
      .insert({
        attempt_id: attempt.id,
        user_id: user.id,
        set_id: assign.set_id,
        student_name: studentName,
        total_score: totalScore,
        max_score: 100,
        section_breakdown: sectionBreakdown,
        question_breakdown: breakdown,
        questions_attempted: breakdown.filter((b) => b.attempted).length,
        questions_passed: breakdown.filter((b) => b.status === 'passed').length,
        questions_failed: breakdown.filter((b) => b.attempted && b.status !== 'passed').length,
        auto_submitted: autoSubmitted,
        submitted_at: submittedAt,
      })
      .select('*')
      .single();

    return { ok: true, result: resultRow };
  }

  throw new HttpError(400, 'unknown_action', `Unsupported action: ${action}`);
});
