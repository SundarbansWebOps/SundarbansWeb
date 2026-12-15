// Central HTTP API client for IITM AI Tutor backend gateway.
// Reads NEXT_PUBLIC_API_BASE_URL (or VITE_API_BASE_URL), uses relative paths per PDF spec,
// routes cross-origin browser requests through the same-origin /api/v1 gateway proxy (resolving
// ACAO=null CORS and maintaining CSP connect-src 'self'), and keeps admin calls on /api/admin BFF.

const DEFAULT_API_BASE = 'https://load-balancer-demo-five.vercel.app/api/v1';

export const CONFIGURED_API_BASE_URL = String(
  import.meta.env.NEXT_PUBLIC_API_BASE_URL || import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE
)
  .trim()
  .replace(/\/+$/, '');

export function resolveApiBase() {
  if (typeof window !== 'undefined' && /^https?:\/\//i.test(CONFIGURED_API_BASE_URL)) {
    try {
      const targetOrigin = new URL(CONFIGURED_API_BASE_URL).origin;
      if (targetOrigin !== window.location.origin) {
        return '/api/v1';
      }
    } catch {
      return '/api/v1';
    }
  }
  return CONFIGURED_API_BASE_URL || '/api/v1';
}

export function resolveVisualUrl(visual) {
  if (!visual) return '';
  if (visual.filename) {
    const cleanName = String(visual.filename).replace(/^\/+/, '');
    return `/api/visuals/${encodeURIComponent(cleanName)}`;
  }
  const raw = String(visual.url || '').trim();
  if (!raw) return '';
  const m = raw.match(/\/visuals\/([^/?#]+)/i);
  if (m) return `/api/visuals/${encodeURIComponent(m[1])}`;
  return raw;
}

export class TutorApiError extends Error {
  constructor(message, { code = 'API_ERROR', status = 500, details = null } = {}) {
    super(message);
    this.name = 'TutorApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

async function requestJson(
  base,
  relativePath,
  { method = 'GET', body, headers = {}, signal } = {}
) {
  const path = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  const reqHeaders = {
    Accept: 'application/json',
    ...headers,
  };
  if (body !== undefined && !(body instanceof FormData) && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const maxAttempts = method.toUpperCase() === 'GET' ? 3 : 1;
  let response;
  let text = '';
  let envelope = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers: reqHeaders,
        body:
          body === undefined
            ? undefined
            : body instanceof FormData || typeof body === 'string'
              ? body
              : JSON.stringify(body),
        signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      throw new TutorApiError('Unable to reach IITM AI Tutor gateway. Check network and retry.', {
        code: 'NETWORK_ERROR',
        status: 0,
      });
    }

    text = await response.text().catch(() => '');
    envelope = null;
    if (text) {
      try {
        envelope = JSON.parse(text);
      } catch {
        envelope = null;
      }
    }

    if (
      (response.status === 502 || response.status === 503 || response.status === 504) &&
      attempt < maxAttempts
    ) {
      await new Promise((r) => setTimeout(r, 450 * attempt));
      continue;
    }
    break;
  }

  if (!response.ok || envelope?.success === false) {
    const errObj = envelope?.error || {};
    throw new TutorApiError(
      errObj.message || envelope?.message || `Request failed with HTTP ${response.status}`,
      {
        code: errObj.code || `HTTP_${response.status}`,
        status: response.status,
        details: errObj.details ?? null,
      }
    );
  }

  if (envelope && typeof envelope === 'object' && 'data' in envelope) {
    return envelope.data;
  }
  return envelope;
}

function apiFetch(relativePath, options) {
  return requestJson(resolveApiBase(), relativePath, options);
}

function toQuery(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

// ── Knowledge & Courses ───────────────────────────────────────────────────
export function fetchKnowledgeCourses(signal) {
  return apiFetch('/knowledge/courses', { signal });
}

export function fetchCourseWeeks(courseCode, signal) {
  return apiFetch(`/knowledge/courses/${encodeURIComponent(courseCode)}/weeks`, { signal });
}

// ── AI Tutor Chat & Session History ───────────────────────────────────────
export function postTutorChat(
  { sessionId, message, mode = 'LEARN', courseCode, weekNumber },
  signal
) {
  const payload = {
    sessionId,
    message,
    mode,
    ...(courseCode ? { courseCode } : {}),
    ...(weekNumber != null && weekNumber !== '' ? { weekNumber: Number(weekNumber) } : {}),
  };
  return apiFetch('/tutor/chat', { method: 'POST', body: payload, signal });
}

export async function fetchTutorSessionHistory(sessionId, signal) {
  if (!sessionId) return null;
  try {
    return await apiFetch(`/tutor/sessions/${encodeURIComponent(sessionId)}`, { signal });
  } catch (err) {
    if (err instanceof TutorApiError && (err.status === 404 || err.code === 'SESSION_NOT_FOUND')) {
      return null;
    }
    throw err;
  }
}

// ── Study Documents ───────────────────────────────────────────────────────
export function fetchDocuments(params = {}, signal) {
  return apiFetch(`/documents${toQuery(params)}`, { signal });
}

export function fetchDocumentDetail(id, signal) {
  return apiFetch(`/documents/${encodeURIComponent(id)}`, { signal });
}

export function fetchDocumentContent(id, signal) {
  return apiFetch(`/documents/${encodeURIComponent(id)}/content`, { signal });
}

// ── PYQ Papers, Questions, Topics & Preparation ───────────────────────────
export function fetchPyqDocuments(params = {}, signal) {
  return apiFetch(`/pyq/documents${toQuery(params)}`, { signal });
}

export function fetchPyqQuestions(params = {}, signal) {
  return apiFetch(`/pyq/questions${toQuery(params)}`, { signal });
}

export function fetchPyqQuestionDetail(id, signal) {
  return apiFetch(`/pyq/questions/${encodeURIComponent(id)}`, { signal });
}

export function fetchPyqTopics(params = {}, signal) {
  return apiFetch(`/pyq/topics${toQuery(params)}`, { signal });
}

export function generatePyqPrepare({ courseCode, sessionId }, signal) {
  return apiFetch('/pyq/prepare', {
    method: 'POST',
    body: { courseCode, sessionId },
    signal,
  });
}

// ── Practice Selection & Submission ─────────────────────────────────────────
export function selectPracticeSet(
  { sessionId, courseCode, documentId, topic, difficulty, questionType, limit = 5 },
  signal
) {
  const body = {
    sessionId,
    courseCode,
    limit: Number(limit) || 5,
    ...(documentId && documentId !== 'ALL' ? { documentId } : {}),
    ...(topic ? { topic } : {}),
    ...(difficulty && difficulty !== 'ALL' ? { difficulty } : {}),
    ...(questionType && questionType !== 'ALL' ? { questionType } : {}),
  };
  return apiFetch('/pyq/practice', { method: 'POST', body, signal });
}

export function submitPracticeAnswer({ sessionId, questionId, answer }, signal) {
  return apiFetch('/pyq/practice', {
    method: 'POST',
    body: { sessionId, questionId, answer },
    signal,
  });
}

// ── Mock Tests ────────────────────────────────────────────────────────────
export function startMockTest(
  { sessionId, courseCode, documentId, title, durationMinutes = 30, questionCount = 10 },
  signal
) {
  const body = {
    sessionId,
    courseCode,
    durationMinutes: Number(durationMinutes) || 30,
    questionCount: Number(questionCount) || 10,
    ...(title ? { title } : {}),
    ...(documentId && documentId !== 'AVAILABLE' ? { documentId } : {}),
  };
  return apiFetch('/pyq/mock/start', { method: 'POST', body, signal });
}

export function fetchMockTestDetail({ id, sessionId }, signal) {
  return apiFetch(`/pyq/mock/${encodeURIComponent(id)}${toQuery({ sessionId })}`, { signal });
}

export function submitMockTest({ mockTestId, sessionId, answers }, signal) {
  return apiFetch('/pyq/mock/submit', {
    method: 'POST',
    body: { mockTestId, sessionId, answers },
    signal,
  });
}

// ── Student Analytics ─────────────────────────────────────────────────────
export function fetchPyqAnalytics(sessionId, signal) {
  return apiFetch(`/pyq/analytics/${encodeURIComponent(sessionId)}`, { signal });
}
