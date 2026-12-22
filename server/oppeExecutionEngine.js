// Secure modular Python execution engine for Sundarbans OPPE Exam Simulator.
// Supports:
//   1. Judge0 CE (production recommended — cgroup CPU/RAM/network isolation)
//   2. Docker sandbox (OPPE_SANDBOX_MODE=docker — --network=none, --read-only, memory & pid limits)
//   3. Wandbox public sandbox API (fallback when JUDGE0_API_URL is unset)
//   4. Restricted local Python runner (opt-in via OPPE_SANDBOX_MODE=local_python, or auto-fallback
//      for offline local tests/validation only — NEVER executes raw user code inside Node).

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildRemotePythonHarness, OPPE_RESULT_MARKER } from './oppeHarness.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RUNNER_PATH = join(__dirname, 'python_sandbox_runner.py');
const WANDBOX_URL = 'https://wandbox.org/api/compile.json';
const WANDBOX_PYTHON_COMPILER = 'cpython-3.15.2';

function detectPythonBinary() {
  if (process.env.OPPE_PYTHON_BIN) return process.env.OPPE_PYTHON_BIN;
  return process.platform === 'win32' ? 'python' : 'python3';
}

function buildMinimalEnv() {
  const env = {
    PYTHONNOUSERSITE: '1',
    PYTHONDONTWRITEBYTECODE: '1',
    PYTHONIOENCODING: 'utf-8',
  };
  if (process.env.PATH) env.PATH = process.env.PATH;
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  if (process.env.SYSTEMROOT) env.SYSTEMROOT = process.env.SYSTEMROOT;
  return env;
}

function runSubprocess({ command, args, stdinPayload, timeoutMs = 4000 }) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let stdout = '';
    let stderr = '';
    let finished = false;

    const proc = spawn(command, args, {
      env: buildMinimalEnv(),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      try {
        proc.kill('SIGKILL');
      } catch {
        /* ignore */
      }
      resolve({
        timedOut: true,
        exitCode: null,
        stdout,
        stderr: 'Time Limit Exceeded',
        runtimeMs: Date.now() - t0,
      });
    }, timeoutMs);

    proc.stdout.on('data', (chunk) => {
      if (stdout.length < 256_000) stdout += chunk.toString('utf8');
    });
    proc.stderr.on('data', (chunk) => {
      if (stderr.length < 64_000) stderr += chunk.toString('utf8');
    });
    proc.on('error', (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({
        timedOut: false,
        exitCode: -1,
        stdout: '',
        stderr: err.message || 'Failed to spawn sandbox',
        runtimeMs: Date.now() - t0,
      });
    });
    proc.on('close', (code) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({
        timedOut: false,
        exitCode: code,
        stdout,
        stderr,
        runtimeMs: Math.max(1, Date.now() - t0),
      });
    });

    try {
      proc.stdin.write(stdinPayload);
      proc.stdin.end();
    } catch {
      /* process may have exited */
    }
  });
}

async function runViaLocalPython({
  mode,
  sourceCode,
  functionName,
  testCases,
  fileName,
  timeoutMs,
  memoryLimitMb,
}) {
  if (!existsSync(RUNNER_PATH)) {
    throw new Error('python_sandbox_runner.py is missing');
  }
  const pyBin = detectPythonBinary();
  const payload = JSON.stringify({
    mode,
    source_code: sourceCode,
    function_name: functionName,
    test_cases: testCases,
    file_name: fileName || 'input.txt',
    memory_limit_mb: memoryLimitMb || 256,
    cpu_limit_sec: Math.max(1, Math.ceil(timeoutMs / 1000)),
  });

  // -I: isolated mode (no user site, no env vars, no script dir in sys.path)
  // -S: don't import site
  const procRes = await runSubprocess({
    command: pyBin,
    args: ['-I', '-S', RUNNER_PATH],
    stdinPayload: payload,
    timeoutMs: Math.min(10_000, Math.max(1500, timeoutMs)),
  });

  if (procRes.timedOut) {
    return {
      engine: 'Isolated Python Sandbox',
      overallStatus: 'time_limit_exceeded',
      runtimeMs: procRes.runtimeMs,
      memoryKb: null,
      stderr: 'Execution timed out (possible infinite loop).',
      cases: testCases.map((tc, i) => ({
        index: i + 1,
        is_sample: Boolean(tc.is_sample),
        passed: false,
        status: 'time_limit_exceeded',
        stderr: tc.is_sample ? 'Time Limit Exceeded' : '',
      })),
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(procRes.stdout.trim());
  } catch {
    return {
      engine: 'Isolated Python Sandbox',
      overallStatus: 'runtime_error',
      runtimeMs: procRes.runtimeMs,
      memoryKb: null,
      stderr: procRes.stderr.trim() || 'Execution failed without valid output.',
      cases: testCases.map((tc, i) => ({
        index: i + 1,
        is_sample: Boolean(tc.is_sample),
        passed: false,
        status: 'runtime_error',
        stderr: tc.is_sample ? procRes.stderr.trim().slice(0, 500) : '',
      })),
    };
  }

  const cases = Array.isArray(parsed.cases) ? parsed.cases : [];
  let overallStatus = 'accepted';
  let firstErr = parsed.stderr || '';
  if (parsed.status === 'compilation_error') {
    overallStatus = 'compilation_error';
  } else {
    const failed = cases.find((c) => !c.passed);
    if (failed) {
      overallStatus = failed.status || 'wrong_answer';
      firstErr = failed.stderr || firstErr;
    }
  }

  return {
    engine: 'Isolated Python Sandbox',
    overallStatus,
    runtimeMs: procRes.runtimeMs,
    memoryKb: null,
    stderr: firstErr,
    cases,
  };
}

async function runViaDocker({
  mode,
  sourceCode,
  functionName,
  testCases,
  fileName,
  timeoutMs,
  memoryLimitMb,
}) {
  const image = process.env.OPPE_DOCKER_IMAGE || 'python:3.11-alpine';
  const payload = JSON.stringify({
    mode,
    source_code: sourceCode,
    function_name: functionName,
    test_cases: testCases,
    file_name: fileName || 'input.txt',
    memory_limit_mb: memoryLimitMb || 256,
    cpu_limit_sec: Math.max(1, Math.ceil(timeoutMs / 1000)),
  });
  const memMb = Math.max(64, Math.min(512, memoryLimitMb || 256));
  const args = [
    'run',
    '--rm',
    '-i',
    '--network=none',
    `--memory=${memMb}m`,
    '--cpus=0.5',
    '--pids-limit=32',
    '--read-only',
    '--tmpfs',
    '/tmp:rw,noexec,nosuid,size=32m',
    '-v',
    `${RUNNER_PATH}:/runner.py:ro`,
    image,
    'python3',
    '-I',
    '-S',
    '/runner.py',
  ];

  const procRes = await runSubprocess({
    command: 'docker',
    args,
    stdinPayload: payload,
    timeoutMs: Math.min(15_000, Math.max(2500, timeoutMs + 2000)),
  });

  if (procRes.timedOut) {
    return {
      engine: 'Docker Python Sandbox',
      overallStatus: 'time_limit_exceeded',
      runtimeMs: procRes.runtimeMs,
      memoryKb: null,
      stderr: 'Execution timed out inside Docker sandbox.',
      cases: testCases.map((tc, i) => ({
        index: i + 1,
        is_sample: Boolean(tc.is_sample),
        passed: false,
        status: 'time_limit_exceeded',
      })),
    };
  }

  const parsed = JSON.parse(procRes.stdout.trim());
  const cases = Array.isArray(parsed.cases) ? parsed.cases : [];
  const failed = cases.find((c) => !c.passed);
  return {
    engine: 'Docker Python Sandbox',
    overallStatus:
      parsed.status === 'compilation_error'
        ? 'compilation_error'
        : failed
          ? failed.status
          : 'accepted',
    runtimeMs: procRes.runtimeMs,
    memoryKb: null,
    stderr: parsed.stderr || failed?.stderr || '',
    cases,
  };
}

function parseHarnessOutput(stdout, stderr, isSample) {
  const idx = String(stdout || '').lastIndexOf(OPPE_RESULT_MARKER);
  if (idx === -1) {
    return {
      passed: false,
      status: 'runtime_error',
      stdout: isSample ? String(stdout || '').slice(0, 1000) : null,
      expected: null,
      stderr: isSample ? String(stderr || 'Sandbox did not return a verdict.').slice(0, 1000) : '',
    };
  }
  const rawJson = String(stdout).slice(idx + OPPE_RESULT_MARKER.length).trim().split('\n')[0];
  try {
    const parsed = JSON.parse(rawJson);
    return {
      passed: Boolean(parsed.passed),
      status: parsed.status || (parsed.passed ? 'accepted' : 'wrong_answer'),
      stdout: isSample ? parsed.stdout : null,
      expected: isSample ? parsed.expected : null,
      stderr: isSample ? parsed.stderr || '' : '',
    };
  } catch {
    return {
      passed: false,
      status: 'runtime_error',
      stdout: null,
      expected: null,
      stderr: isSample ? 'Invalid verdict payload from sandbox.' : '',
    };
  }
}

async function runViaJudge0({
  mode,
  sourceCode,
  functionName,
  testCases,
  fileName,
  timeoutMs,
  memoryLimitMb,
}) {
  const apiUrl = process.env.JUDGE0_API_URL.replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.JUDGE0_RAPIDAPI_KEY) headers['x-rapidapi-key'] = process.env.JUDGE0_RAPIDAPI_KEY;
  if (process.env.JUDGE0_RAPIDAPI_HOST)
    headers['x-rapidapi-host'] = process.env.JUDGE0_RAPIDAPI_HOST;
  if (process.env.JUDGE0_AUTH_TOKEN) headers['X-Auth-Token'] = process.env.JUDGE0_AUTH_TOKEN;

  const cases = [];
  let maxRuntimeMs = 0;
  let maxMemoryKb = 0;
  let overallStatus = 'accepted';
  let firstErr = '';

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const harness = buildRemotePythonHarness({
      mode,
      sourceCode,
      functionName,
      testCase: tc,
      fileName,
    });
    const res = await fetch(`${apiUrl}/submissions?base64_encoded=true&wait=true`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        language_id: 71,
        source_code: Buffer.from(harness, 'utf8').toString('base64'),
        stdin: '',
        cpu_time_limit: Math.min(10, Math.max(1, Math.ceil(timeoutMs / 1000))),
        wall_time_limit: Math.min(15, Math.max(2, Math.ceil(timeoutMs / 1000) * 2)),
        memory_limit: Math.min(512_000, Math.max(64_000, (memoryLimitMb || 256) * 1024)),
      }),
    });
    if (!res.ok) throw new Error(`Judge0 returned HTTP ${res.status}`);
    const data = await res.json();
    const statusId = Number(data?.status?.id ?? 0);
    const decode = (b) => (b ? Buffer.from(b, 'base64').toString('utf8') : '');
    const stdout = decode(data?.stdout);
    const stderr = decode(data?.stderr) || decode(data?.compile_output);
    const rt = data?.time ? Math.round(Number(data.time) * 1000) : 0;
    const mem = data?.memory ? Number(data.memory) : 0;
    maxRuntimeMs = Math.max(maxRuntimeMs, rt);
    maxMemoryKb = Math.max(maxMemoryKb, mem);

    let verdict;
    if (statusId === 5) {
      verdict = {
        passed: false,
        status: 'time_limit_exceeded',
        stdout: null,
        expected: null,
        stderr: tc.is_sample ? 'Time Limit Exceeded' : '',
      };
    } else if (statusId === 6) {
      verdict = {
        passed: false,
        status: 'compilation_error',
        stdout: null,
        expected: null,
        stderr: tc.is_sample ? stderr : '',
      };
    } else {
      verdict = parseHarnessOutput(stdout, stderr, Boolean(tc.is_sample));
    }

    if (!verdict.passed && overallStatus === 'accepted') {
      overallStatus = verdict.status;
      firstErr = verdict.stderr || '';
    }
    cases.push({ index: i + 1, is_sample: Boolean(tc.is_sample), ...verdict });
  }

  return {
    engine: 'Judge0 CE',
    overallStatus,
    runtimeMs: maxRuntimeMs,
    memoryKb: maxMemoryKb || null,
    stderr: firstErr,
    cases,
  };
}

async function runViaWandbox({ mode, sourceCode, functionName, testCases, fileName }) {
  const cases = [];
  let maxRuntimeMs = 0;
  let overallStatus = 'accepted';
  let firstErr = '';

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const harness = buildRemotePythonHarness({
      mode,
      sourceCode,
      functionName,
      testCase: tc,
      fileName,
    });
    const t0 = Date.now();
    const res = await fetch(WANDBOX_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'SundarbansOPPE/1.0' },
      body: JSON.stringify({
        compiler: WANDBOX_PYTHON_COMPILER,
        code: harness,
        stdin: '',
      }),
    });
    if (!res.ok) throw new Error(`Wandbox returned HTTP ${res.status}`);
    const data = await res.json();
    const rt = Math.max(1, Date.now() - t0);
    maxRuntimeMs = Math.max(maxRuntimeMs, rt);
    const signal = String(data?.signal || '');
    const verdict =
      signal === 'SIGKILL' || signal === 'SIGXCPU'
        ? {
            passed: false,
            status: 'time_limit_exceeded',
            stdout: null,
            expected: null,
            stderr: tc.is_sample ? 'Time Limit Exceeded' : '',
          }
        : parseHarnessOutput(
            data?.program_output,
            data?.program_error || data?.compiler_error,
            Boolean(tc.is_sample)
          );
    if (!verdict.passed && overallStatus === 'accepted') {
      overallStatus = verdict.status;
      firstErr = verdict.stderr || '';
    }
    cases.push({ index: i + 1, is_sample: Boolean(tc.is_sample), ...verdict });
  }

  return {
    engine: 'Wandbox Sandbox',
    overallStatus,
    runtimeMs: maxRuntimeMs,
    memoryKb: null,
    stderr: firstErr,
    cases,
  };
}

export async function executePythonTestCases(params) {
  const normalized = {
    mode: params.mode,
    sourceCode: String(params.sourceCode ?? ''),
    functionName: params.functionName || null,
    testCases: Array.isArray(params.testCases) ? params.testCases : [],
    fileName: params.fileName || 'input.txt',
    timeoutMs: Number(params.timeoutMs || 4000),
    memoryLimitMb: Number(params.memoryLimitMb || 256),
  };

  if (normalized.sourceCode.length > 65_536) {
    return {
      engine: 'Validator',
      overallStatus: 'compilation_error',
      runtimeMs: 0,
      memoryKb: null,
      stderr: 'Source code exceeds maximum size limit (64 KB).',
      cases: [],
    };
  }

  const sandboxMode = (process.env.OPPE_SANDBOX_MODE || '').toLowerCase().trim();

  if (process.env.JUDGE0_API_URL) {
    return runViaJudge0(normalized);
  }
  if (sandboxMode === 'docker') {
    return runViaDocker(normalized);
  }
  if (sandboxMode === 'local_python') {
    return runViaLocalPython(normalized);
  }
  if (sandboxMode === 'wandbox') {
    return runViaWandbox(normalized);
  }

  // Default: prefer isolated local Python runner in local dev/offline mode;
  // fall back to Wandbox if Python binary is unavailable.
  const localRes = await runViaLocalPython(normalized);
  if (localRes.overallStatus === 'runtime_error' && /ENOENT|spawn/.test(localRes.stderr)) {
    return runViaWandbox(normalized);
  }
  return localRes;
}
