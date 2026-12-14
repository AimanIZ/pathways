import { Router } from 'express';
import { q, transaction } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import { logActivity } from '../services/streak.js';
import { phaseAccess, positiveId, requestError } from '../services/progression.js';

const router = Router();

export async function ensurePhaseProgress(userId, track, query = q) {
  const phases = await query('SELECT * FROM phases WHERE track_id = ? ORDER BY phase_order', [track.id]);
  for (let i = 0; i < phases.length; i++) {
    await query(
      `INSERT IGNORE INTO phase_progress (user_id, track_id, phase_id, status) VALUES (?, ?, ?, ?)`,
      [userId, track.id, phases[i].id, i === 0 ? 'unlocked' : 'locked']
    );
  }
}

router.get('/', asyncHandler(async (req, res) => {
  const tracks = await q('SELECT * FROM tracks ORDER BY sort_order');
  const phases = await q('SELECT * FROM phases ORDER BY track_id, phase_order');
  res.json({ tracks: tracks.map(track => ({ ...track, phases: phases.filter(phase => phase.track_id === track.id) })) });
}));

router.post('/:id/enroll', requireAuth, asyncHandler(async (req, res) => {
  const trackId = positiveId(req.params.id);
  const [track] = await q('SELECT * FROM tracks WHERE id = ?', [trackId]);
  if (!track) throw requestError(404, 'Track not found');
  await transaction(async query => {
    const enrollment = await query('INSERT IGNORE INTO enrollments (user_id, track_id) VALUES (?, ?)', [req.user.id, trackId]);
    await ensurePhaseProgress(req.user.id, track, query);
    if (enrollment.affectedRows) await logActivity(req.user.id, 'enroll', query);
  });
  res.json({ message: `Enrolled in ${track.name}` });
}));

router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const trackId = positiveId(req.params.id);
  const [track] = await q('SELECT * FROM tracks WHERE id = ?', [trackId]);
  if (!track) throw requestError(404, 'Track not found');
  const phases = await q('SELECT * FROM phases WHERE track_id = ? ORDER BY phase_order', [trackId]);
  const progress = await q('SELECT * FROM phase_progress WHERE user_id = ? AND track_id = ?', [req.user.id, trackId]);
  const contentRows = await q(
    `SELECT c.phase_id, COUNT(*) AS total, COUNT(cp.id) AS done FROM content c
     JOIN phases p ON p.id = c.phase_id
     LEFT JOIN content_progress cp ON cp.content_id = c.id AND cp.user_id = ?
     WHERE p.track_id = ? AND c.active = 1 GROUP BY c.phase_id`, [req.user.id, trackId]
  );
  const quizRows = await q(
    `SELECT qa.phase_id, MAX(qa.percentage) AS best, COUNT(*) AS attempts FROM quiz_attempts qa
     JOIN phases p ON p.id = qa.phase_id WHERE qa.user_id = ? AND p.track_id = ? GROUP BY qa.phase_id`,
    [req.user.id, trackId]
  );
  res.json({ track, phases: phases.map(phase => {
    const row = progress.find(item => item.phase_id === phase.id);
    const content = contentRows.find(item => item.phase_id === phase.id);
    const quiz = quizRows.find(item => item.phase_id === phase.id);
    return { ...phase, status: row?.status || 'locked', timeSpentSeconds: row?.time_spent_seconds || 0,
      passed_at: row?.passed_at, contentProgress: { done: content?.done || 0, total: content?.total || 0 },
      quiz: quiz ? { best: quiz.best, attempts: quiz.attempts } : { best: null, attempts: 0 } };
  }) });
}));

router.get('/:trackId/phases/:phaseId/content', requireAuth, asyncHandler(async (req, res) => {
  const [phase] = await q(
    'SELECT p.*, t.name AS track_name FROM phases p JOIN tracks t ON t.id = p.track_id WHERE p.id = ? AND p.track_id = ?',
    [positiveId(req.params.phaseId), positiveId(req.params.trackId)]
  );
  if (!phase) throw requestError(404, 'Phase not found in this track');
  const access = await phaseAccess(req.user.id, phase);
  if (!access.allowed) return res.status(403).json({ error: access.message });
  const items = await q(
    `SELECT c.*, cp.id IS NOT NULL AS completed FROM content c
     LEFT JOIN content_progress cp ON cp.content_id = c.id AND cp.user_id = ?
     WHERE c.phase_id = ? AND c.active = 1 ORDER BY c.sort_order`, [req.user.id, phase.id]
  );
  res.json({ phase: { ...phase, status: access.status }, timeSpentSeconds: access.progress.time_spent_seconds,
    items: items.map(item => ({ ...item, completed: Boolean(item.completed) })) });
}));

router.post('/content/:id/complete', requireAuth, asyncHandler(async (req, res) => {
  const contentId = positiveId(req.params.id);
  if (req.body?.completed !== undefined && typeof req.body.completed !== 'boolean') throw requestError(400, 'completed must be true or false');
  const response = await transaction(async query => {
    const [item] = await query('SELECT * FROM content WHERE id = ? AND active = 1', [contentId]);
    if (!item) throw requestError(404, 'Active content item not found');
    const [phase] = await query('SELECT * FROM phases WHERE id = ?', [item.phase_id]);
    const access = await phaseAccess(req.user.id, phase, query, true);
    if (!access.allowed) throw requestError(403, access.message);
    const existing = await query('SELECT id FROM content_progress WHERE user_id = ? AND content_id = ?', [req.user.id, contentId]);
    const completed = req.body?.completed ?? !existing.length;
    if (completed) {
      await query('INSERT IGNORE INTO content_progress (user_id, content_id) VALUES (?, ?)', [req.user.id, contentId]);
      await logActivity(req.user.id, 'content_complete', query);
    } else {
      await query('DELETE FROM content_progress WHERE user_id = ? AND content_id = ?', [req.user.id, contentId]);
    }
    await query(
      `UPDATE phase_progress SET status = IF(status = 'unlocked', 'in_progress', status), last_active_at = NOW()
       WHERE user_id = ? AND phase_id = ?`, [req.user.id, phase.id]
    );
    return { completed };
  });
  res.json(response);
}));

router.post('/progress/heartbeat', requireAuth, asyncHandler(async (req, res) => {
  const phaseId = positiveId(req.body?.phaseId);
  const seconds = req.body?.seconds;
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0 || seconds > 3600) {
    throw requestError(400, 'seconds must be a number between 0 and 3600');
  }
  await transaction(async query => {
    const [phase] = await query('SELECT * FROM phases WHERE id = ?', [phaseId]);
    if (!phase) throw requestError(404, 'Phase not found');
    const access = await phaseAccess(req.user.id, phase, query, true);
    if (!access.allowed) throw requestError(403, access.message);
    if (seconds > 0) {
      await query(
        `UPDATE phase_progress SET time_spent_seconds = time_spent_seconds + ?,
         status = IF(status = 'unlocked', 'in_progress', status), last_active_at = NOW()
         WHERE user_id = ? AND phase_id = ?`, [Math.round(seconds), req.user.id, phaseId]
      );
      await logActivity(req.user.id, 'study', query);
    }
  });
  res.json({ ok: true });
}));

export default router;
