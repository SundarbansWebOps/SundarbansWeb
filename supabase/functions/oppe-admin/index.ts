import { admin, HttpError, readJson, requireArenaAdmin, serveArena } from '../_shared/arena.ts';

serveArena('oppe-admin', async (req) => {
  await requireArenaAdmin(req);
  const body = await readJson(req);
  const action = typeof body.action === 'string' ? body.action : '';

  if (action === 'overview') {
    const [{ data: sets }, { data: assignments }, { data: attempts }, { data: results }] =
      await Promise.all([
        admin.from('exam_sets').select('*').order('set_number', { ascending: true }),
        admin
          .from('student_exam_assignments')
          .select('id, user_id, set_id, assignment_method, assigned_at'),
        admin.from('exam_attempts').select('id, user_id, set_id, status, started_at, ends_at, submitted_at'),
        admin.from('exam_results').select('*').order('total_score', { ascending: false }),
      ]);
    return { sets: sets ?? [], assignments: assignments ?? [], attempts: attempts ?? [], results: results ?? [] };
  }

  if (action === 'reset_assignment') {
    const studentId = typeof body.student_id === 'string' ? body.student_id : '';
    const newSetId = typeof body.new_set_id === 'string' ? body.new_set_id : null;
    if (!studentId) throw new HttpError(400, 'invalid_input', 'student_id is required');
    const { data, error } = await admin.rpc('admin_reset_student_assignment', {
      p_student_id: studentId,
      p_new_set_id: newSetId,
    });
    if (error) throw new HttpError(500, 'reset_failed', error.message);
    return data;
  }

  if (action === 'reset_attempt') {
    const attemptId = typeof body.attempt_id === 'string' ? body.attempt_id : '';
    if (!attemptId) throw new HttpError(400, 'invalid_input', 'attempt_id is required');
    const { data, error } = await admin.rpc('admin_reset_student_attempt', {
      p_attempt_id: attemptId,
    });
    if (error) throw new HttpError(500, 'reset_failed', error.message);
    return data;
  }

  if (action === 'student_submissions') {
    const attemptId = typeof body.attempt_id === 'string' ? body.attempt_id : '';
    if (!attemptId) throw new HttpError(400, 'invalid_input', 'attempt_id is required');
    const { data, error } = await admin
      .from('exam_submissions')
      .select('*, exam_questions(title, section, question_number, question_type, slug)')
      .eq('attempt_id', attemptId)
      .order('section', { ascending: true });
    if (error) throw new HttpError(500, 'fetch_failed', error.message);
    return { submissions: data ?? [] };
  }

  throw new HttpError(400, 'unknown_action', `Unsupported admin action: ${action}`);
});
