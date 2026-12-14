import { q } from '../db.js';

export function requestError(status, message) {
  return Object.assign(new Error(message), { status, expose: true });
}

export function positiveId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw requestError(400, 'Invalid ID');
  return id;
}

/** Checking the stored state alone is insufficient: earlier phases must be passed. */
export async function phaseAccess(userId, phase, query = q, lock = false) {
  const enrollment = await query(
    `SELECT id FROM enrollments WHERE user_id = ? AND track_id = ?${lock ? ' FOR UPDATE' : ''}`,
    [userId, phase.track_id]
  );
  if (!enrollment.length) return { allowed: false, reason: 'not_enrolled', message: 'Enroll in this track first.' };
  const [progress] = await query('SELECT * FROM phase_progress WHERE user_id = ? AND phase_id = ?', [userId, phase.id]);
  const earlier = await query(
    `SELECT p.id, pp.status FROM phases p
     LEFT JOIN phase_progress pp ON pp.phase_id = p.id AND pp.user_id = ?
     WHERE p.track_id = ? AND p.phase_order < ?`,
    [userId, phase.track_id, phase.phase_order]
  );
  if (!progress || progress.status === 'locked' || earlier.some(row => row.status !== 'passed')) {
    return { allowed: false, reason: 'locked', message: 'Pass the previous phase quiz to unlock this phase.' };
  }
  return { allowed: true, status: progress.status, progress };
}

export async function gateStatus(userId, phase, query = q, lock = false) {
  const access = await phaseAccess(userId, phase, query, lock);
  if (!access.allowed) return access;
  const [{ total, done }] = await query(
    `SELECT COUNT(*) AS total, COUNT(cp.id) AS done FROM content c
     LEFT JOIN content_progress cp ON cp.content_id = c.id AND cp.user_id = ?
     WHERE c.phase_id = ? AND c.active = 1`,
    [userId, phase.id]
  );
  if (!total) return { allowed: false, reason: 'content_unavailable', message: 'There is no active learning material in this phase yet.' };
  // Passed phases remain available for review/retakes if material changes later.
  if (access.status === 'passed') return { allowed: true, reason: 'already_passed' };
  if (done < total) {
    return { allowed: false, reason: 'content_incomplete', message: `Complete all phase material first — ${done} of ${total} done.`, done, total };
  }
  return { allowed: true, reason: 'ready' };
}
