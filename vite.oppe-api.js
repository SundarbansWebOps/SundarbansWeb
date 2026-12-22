// Vite dev/preview middleware for Sundarbans Python OPPE Examination Simulator.
// Persists exam assignments, server-side timers, submissions, and /100 results locally
// in `.oppe-dev-store.json` (gitignored/dev-only) and executes student Python code inside
// the isolated Python sandbox engine — NEVER inside the Node server process.

import { join } from 'node:path';
import { createOppeBackendService, OppeHttpError } from './server/oppeBackendService.js';

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 200_000) reject(new OppeHttpError(413, 'too_large', 'Request body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new OppeHttpError(400, 'invalid_json', 'Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

function handleError(res, err) {
  if (err instanceof OppeHttpError) {
    return sendJson(res, err.status, { error: err.code, message: err.message });
  }
  return sendJson(res, 500, {
    error: 'oppe_server_error',
    message: err?.message || 'Unexpected OPPE server error',
  });
}

const sharedOppe = createOppeBackendService({
  persistPath: join(process.cwd(), 'node_modules', '.cache', 'sundarbans-oppe-store.json'),
});

function attachOppeMiddlewares(server) {
  server.middlewares.use('/api/oppe/sets', (req, res) => {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'method_not_allowed' });
    return sendJson(res, 200, { sets: sharedOppe.getPublicSetsSummary() });
  });

  server.middlewares.use('/api/oppe/leaderboard', (req, res) => {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'method_not_allowed' });
    return sendJson(res, 200, { rows: sharedOppe.getLeaderboard() });
  });

  server.middlewares.use('/api/oppe/state', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const data = await sharedOppe.getStudentState(body.user, {
        autoAssign: body.autoAssign !== false,
      });
      return sendJson(res, 200, data);
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/assign', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const assignment = await sharedOppe.ensureAssignment(body.user);
      return sendJson(res, 200, { assignment });
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/start', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const data = await sharedOppe.startAttempt(body.user);
      return sendJson(res, 200, data);
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/save-draft', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const data = await sharedOppe.saveDraft(body.user, {
        questionSlug: body.questionSlug,
        sourceCode: body.sourceCode,
        questionStates: body.questionStates,
        currentQuestionSlug: body.currentQuestionSlug,
      });
      return sendJson(res, 200, data);
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/run', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const data = await sharedOppe.evaluateQuestion(body.user, {
        questionSlug: body.questionSlug,
        sourceCode: body.sourceCode,
        mode: 'run_sample',
      });
      return sendJson(res, 200, data);
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/submit-question', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const data = await sharedOppe.evaluateQuestion(body.user, {
        questionSlug: body.questionSlug,
        sourceCode: body.sourceCode,
        mode: 'submit_question',
      });
      return sendJson(res, 200, data);
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/submit-exam', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const data = await sharedOppe.finalizeExam(body.user, {
        autoSubmitted: Boolean(body.autoSubmitted),
      });
      return sendJson(res, 200, data);
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/admin/overview', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      return sendJson(res, 200, sharedOppe.getAdminOverview(body.user));
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/admin/submissions', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      return sendJson(
        res,
        200,
        sharedOppe.getAdminStudentSubmissions(body.user, body.studentUserId)
      );
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/admin/reset-assignment', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const out = await sharedOppe.resetStudentAssignment(
        body.user,
        body.studentUserId,
        body.newSetNumber ?? null
      );
      return sendJson(res, 200, out);
    } catch (err) {
      return handleError(res, err);
    }
  });

  server.middlewares.use('/api/oppe/admin/reset-attempt', async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const body = await readBody(req);
      const out = await sharedOppe.resetStudentAttempt(body.user, body.studentUserId);
      return sendJson(res, 200, out);
    } catch (err) {
      return handleError(res, err);
    }
  });
}

export function oppeDevApiPlugin() {
  return {
    name: 'sundarbans-oppe-dev-api',
    configureServer: attachOppeMiddlewares,
    configurePreviewServer: attachOppeMiddlewares,
  };
}
