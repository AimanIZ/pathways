import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { q, transaction } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, shuffle } from '../utils/helpers.js';
import { logActivity } from '../services/streak.js';
import { recommend } from '../services/wdm.js';
import { sendMilestone } from '../services/email.js';
import { gateStatus, positiveId, requestError } from '../services/progression.js';

const router = Router();
router.use(requireAuth);
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

async function getPhase(id, query = q) {
  const [phase] = await query('SELECT * FROM phases WHERE id = ?', [positiveId(id)]);
  if (!phase) throw requestError(404, 'Phase not found');
  return phase;
}

// Gate checks must not create unused quiz sessions.
router.get('/:id/gate', asyncHandler(async (req, res) => {
  const phase = await getPhase(req.params.id);
  const gate = await gateStatus(req.user.id, phase);
  res.json({ gate });
}));

router.get('/:id/quiz', asyncHandler(async (req, res) => {
  const result = await transaction(async query => {
    const phase = await getPhase(req.params.id, query);
    const gate = await gateStatus(req.user.id, phase, query, true);
    if (!gate.allowed) return { denied: true, gate };
    const bank = await query('SELECT * FROM quiz_questions WHERE phase_id = ? AND active = 1', [phase.id]);
    if (phase.quiz_size < 1 || bank.length < phase.quiz_size) {
      throw requestError(409, 'Question bank for this phase is incomplete. Please try again after it is updated.');
    }
    const picked = shuffle(bank).slice(0, phase.quiz_size);
    const snapshot = picked.map(row => {
      const options = [row.option_a, row.option_b, row.option_c, row.option_d];
      if (!Number.isInteger(row.correct_index) || row.correct_index < 0 || row.correct_index > 3) {
        throw requestError(409, 'The question bank contains an invalid answer. Please contact the administrator.');
      }
      return { id: row.id, question: row.question_text, options: shuffle(options), correct: options[row.correct_index], topic: row.topic };
    });
    const sessionId = randomUUID();
    await query(
      `INSERT INTO quiz_sessions (id, user_id, phase_id, questions_snapshot, pass_score, expires_at)
       VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 1 DAY))`,
      [sessionId, req.user.id, phase.id, JSON.stringify(snapshot), phase.pass_score]
    );
    return {
      session_id: sessionId,
      gate,
      phase: { id: phase.id, name: phase.name, pass_score: phase.pass_score, quiz_size: snapshot.length },
      questions: snapshot.map(({ id, question, options }) => ({ id, question, options }))
    };
  });
  if (result.denied) return res.status(403).json({ gate: result.gate });
  res.json(result);
}));

router.post('/:id/quiz/demo-answers', asyncHandler(async (req, res) => {
  if (req.user.id !== config.demoLearnerId) throw requestError(404, 'Not found');
  const { session_id: sessionId, correctCount } = req.body || {};
  if (typeof sessionId !== 'string' || ![4, 6, 7, 10].includes(correctCount)) {
    throw requestError(400, 'Choose a demonstration score for an active quiz.');
  }
  const phase = await getPhase(req.params.id);
  if (!(await gateStatus(req.user.id, phase)).allowed) throw requestError(403, 'Quiz locked.');
  const [session] = await q(
    `SELECT questions_snapshot FROM quiz_sessions
     WHERE id=? AND user_id=? AND phase_id=? AND submitted_at IS NULL AND expires_at > NOW()`,
    [sessionId, req.user.id, phase.id]);
  if (!session) throw requestError(404, 'Active quiz session not found.');
  const questions = JSON.parse(session.questions_snapshot);
  if (questions.length !== 10) throw requestError(409, 'Start a new ten-question quiz.');
  const answers = Object.fromEntries(questions.map((question, index) => [
    question.id, index < correctCount ? question.correct : question.options.find(option => option !== question.correct)
  ]));
  res.json({ answers });
}));

router.post('/:id/quiz/submit', asyncHandler(async (req, res) => {
  const { session_id: sessionId, answers } = req.body || {};
  if (typeof sessionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(sessionId)) {
    throw requestError(400, 'Start a new quiz before submitting answers.');
  }
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    throw requestError(400, 'Answers must contain every assigned question.');
  }
  const result = await transaction(async query => {
    const phase = await getPhase(req.params.id, query);
    const gate = await gateStatus(req.user.id, phase, query, true);
    if (!gate.allowed) return { denied: true, gate };
    const [session] = await query(
      `SELECT *, expires_at <= NOW() AS expired,
              LEAST(86400, GREATEST(0, TIMESTAMPDIFF(SECOND, created_at, NOW()))) AS elapsed_seconds
       FROM quiz_sessions WHERE id = ? AND user_id = ? AND phase_id = ? FOR UPDATE`,
      [sessionId, req.user.id, phase.id]
    );
    if (!session) throw requestError(404, 'Quiz session not found. Start a new quiz.');
    if (session.submitted_at) throw requestError(409, 'This quiz has already been submitted.');
    if (session.expired) throw requestError(409, 'This quiz session has expired. Start a new quiz.');
    const questions = JSON.parse(session.questions_snapshot);
    const ids = Object.keys(answers);
    if (!questions.length || ids.length !== questions.length || questions.some(question =>
      !Object.hasOwn(answers, String(question.id)) || typeof answers[question.id] !== 'string' ||
      !question.options.includes(answers[question.id])
    )) {
      throw requestError(400, 'Answer every assigned question using its displayed options.');
    }
    let score = 0;
    const misses = new Map();
    for (const question of questions) {
      if (answers[question.id] === question.correct) score++;
      else misses.set(question.topic, (misses.get(question.topic) || 0) + 1);
    }
    const total = questions.length;
    const percentage = Math.round(score * 100 / total);
    const passed = percentage >= session.pass_score;
    const failedTopics = [...misses].map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count);
    const [{ n: previousFailures }] = await query(
      'SELECT COUNT(*) AS n FROM quiz_attempts WHERE user_id = ? AND phase_id = ? AND passed = 0',
      [req.user.id, phase.id]
    );
    const attempt = await query(
      `INSERT INTO quiz_attempts (user_id, phase_id, score, total, percentage, passed, time_taken_seconds, wrong_topics)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, phase.id, score, total, percentage, passed ? 1 : 0, session.elapsed_seconds, JSON.stringify(failedTopics)]
    );
    await query('UPDATE quiz_sessions SET submitted_at = NOW(), result_id = ? WHERE id = ?', [attempt.insertId, sessionId]);
    await logActivity(req.user.id, 'quiz', query);
    let wdm = null;
    let nextPhase = null;
    let trackComplete = false;
    let milestone = null;
    if (passed) {
      const [progress] = await query('SELECT * FROM phase_progress WHERE user_id = ? AND phase_id = ?', [req.user.id, phase.id]);
      const firstPass = progress.status !== 'passed';
      // Retakes improve quiz history without changing the original completion date.
      await query(
        `UPDATE phase_progress SET status = 'passed', passed_at = COALESCE(passed_at, NOW()), last_active_at = NOW()
         WHERE user_id = ? AND phase_id = ?`, [req.user.id, phase.id]
      );
      const [next] = await query(
        'SELECT * FROM phases WHERE track_id = ? AND phase_order > ? ORDER BY phase_order LIMIT 1',
        [phase.track_id, phase.phase_order]
      );
      if (next) {
        nextPhase = { id: next.id, name: next.name };
        await query(
          `INSERT INTO phase_progress (user_id, track_id, phase_id, status) VALUES (?, ?, ?, 'unlocked')
           ON DUPLICATE KEY UPDATE status = IF(status = 'locked', 'unlocked', status)`,
          [req.user.id, phase.track_id, next.id]
        );
      }
      const [{ remaining }] = await query(
        `SELECT COUNT(*) AS remaining FROM phases p
         LEFT JOIN phase_progress pp ON pp.phase_id = p.id AND pp.user_id = ?
         WHERE p.track_id = ? AND (pp.status IS NULL OR pp.status <> 'passed')`,
        [req.user.id, phase.track_id]
      );
      trackComplete = remaining === 0;
      const [user] = await query('SELECT notify_milestones FROM users WHERE id = ?', [req.user.id]);
      if (firstPass && user.notify_milestones) {
        const [track] = await query('SELECT name FROM tracks WHERE id = ?', [phase.track_id]);
        milestone = { trackName: track.name, phaseName: phase.name, isTrackComplete: trackComplete };
      }
    } else {
      const [progress] = await query('SELECT time_spent_seconds FROM phase_progress WHERE user_id = ? AND phase_id = ?', [req.user.id, phase.id]);
      const items = await query('SELECT * FROM content WHERE phase_id = ? AND active = 1', [phase.id]);
      wdm = recommend({ phase, items, failedTopics, attemptNumber: previousFailures + 1,
        timeSpentSeconds: progress.time_spent_seconds, contentCount: items.length });
    }
    const response = { attempt_id: attempt.insertId, score, total, percentage, passed, pass_score: session.pass_score,
      nextPhase, trackComplete, wdm };
    await query('INSERT INTO quiz_result_snapshots (attempt_id, result_snapshot) VALUES (?, ?)',
      [attempt.insertId, JSON.stringify(response)]);
    return { ...response, milestone };
  });
  if (result.denied) return res.status(403).json({ gate: result.gate });
  const { milestone, ...response } = result;
  // Notification failure must not turn a committed quiz result into a submission error.
  if (milestone) {
    try { await sendMilestone(req.user.id, milestone); }
    catch (error) { console.error('Milestone notification failed:', error.message); }
  }
  res.json(response);
}));

router.get('/:id/attempts', asyncHandler(async (req, res) => {
  const rows = await q(
    'SELECT id, percentage, passed, time_taken_seconds, created_at FROM quiz_attempts WHERE user_id = ? AND phase_id = ? ORDER BY created_at DESC',
    [req.user.id, positiveId(req.params.id)]
  );
  res.json({ attempts: rows });
}));

router.get('/:id/attempts/:attemptId', asyncHandler(async (req, res) => {
  const [attempt] = await q(
    `SELECT a.id AS attempt_id, a.score, a.total, a.percentage, a.passed,
            s.pass_score, r.result_snapshot
     FROM quiz_attempts a
     JOIN phases p ON p.id = a.phase_id
     LEFT JOIN quiz_result_snapshots r ON r.attempt_id = a.id
     LEFT JOIN quiz_sessions s ON s.result_id = a.id
     WHERE a.id = ? AND a.phase_id = ? AND a.user_id = ? AND p.track_id = ?`,
    [positiveId(req.params.attemptId), positiveId(req.params.id), req.user.id, positiveId(req.query.trackId)]
  );
  if (!attempt) throw requestError(404, 'Result not found.');
  const { result_snapshot: snapshot, ...scores } = attempt;
  res.json(snapshot ? JSON.parse(snapshot) : { ...scores, passed: Boolean(scores.passed), wdm: null });
}));

export default router;
