import { Router } from 'express';
import { q } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import { getStreaks } from '../services/streak.js';

const router = Router();

/**
 * GET /api/dashboard
 * The personalised learner dashboard payload:
 *  - streaks (current / best / last active)
 *  - overall counters (quizzes passed, phases passed, content done)
 *  - per-track breakdown with phase statuses, quiz best scores and
 *    an estimated completion date per track
 */
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.user.id;

    const streaks = await getStreaks(userId);

    const [{ quizzesPassed }] = await q('SELECT COUNT(*) AS quizzesPassed FROM quiz_attempts WHERE user_id = ? AND passed = 1', [userId]);
    const [{ phasesPassed }] = await q('SELECT COUNT(*) AS phasesPassed FROM phase_progress WHERE user_id = ? AND status = "passed"', [userId]);
    const [{ contentDone }] = await q('SELECT COUNT(*) AS contentDone FROM content_progress cp JOIN content c ON c.id = cp.content_id WHERE cp.user_id = ? AND c.active = 1', [userId]);
    const [{ avgScore }] = await q('SELECT COALESCE(AVG(percentage), 0) AS avgScore FROM quiz_attempts WHERE user_id = ?', [userId]);

    const enrollments = await q(
      `SELECT e.track_id, t.name AS track_name, t.icon, e.created_at
         FROM enrollments e JOIN tracks t ON t.id = e.track_id
        WHERE e.user_id = ? ORDER BY t.sort_order`,
      [userId]
    );

    const tracks = [];
    for (const en of enrollments) {
      const phases = await q('SELECT * FROM phases WHERE track_id = ? ORDER BY phase_order', [en.track_id]);
      const prog = await q('SELECT * FROM phase_progress WHERE user_id = ? AND track_id = ?', [userId, en.track_id]);
      const phaseIds = phases.length ? phases.map(p => p.id) : [0];
      const quizzes = await q(
        'SELECT phase_id, percentage, passed, created_at FROM quiz_attempts WHERE user_id = ? AND phase_id IN (?) ORDER BY created_at',
        [userId, phaseIds]
      );
      const contentProg = await q(
        `SELECT cp.content_id, c.phase_id FROM content_progress cp
           JOIN content c ON c.id = cp.content_id
          WHERE cp.user_id = ? AND c.active = 1 AND c.phase_id IN (?)`,
        [userId, phaseIds]
      );
      const totals = await q(
        'SELECT phase_id, COUNT(*) AS n FROM content WHERE phase_id IN (?) AND active = 1 GROUP BY phase_id',
        [phaseIds]
      );
      const totalMap = Object.fromEntries(totals.map((t) => [t.phase_id, t.n]));
      const doneMap = {};
      for (const r of contentProg) doneMap[r.phase_id] = (doneMap[r.phase_id] || 0) + 1;

      const phaseViews = phases.map((ph) => {
        const p = prog.find((x) => x.phase_id === ph.id) || { status: 'locked', time_spent_seconds: 0 };
        const qs = quizzes.filter((x) => x.phase_id === ph.id);
        return {
          id: ph.id,
          name: ph.name,
          order: ph.phase_order,
          status: p.status,
          timeSpentSeconds: p.time_spent_seconds || 0,
          passed_at: p.passed_at,
          contentDone: doneMap[ph.id] || 0,
          contentTotal: totalMap[ph.id] || 0,
          quizScores: qs.map((x) => ({ percentage: x.percentage, passed: !!x.passed, at: x.created_at }))
        };
      });

      const passed = phaseViews.filter((p) => p.status === 'passed').length;
      const remaining = phases.length - passed;
      const completedDates = prog.filter(p => p.status === 'passed' && p.passed_at).map(p => new Date(p.passed_at));

      // Estimated completion: average days per passed phase (fallback 7 days),
      // projected over the remaining phases.
      const firstEnroll = new Date(en.created_at);
      const now = Date.now();
      let avgDays = 7;
      if (completedDates.length) {
        const lastPass = new Date(Math.max(...completedDates.map(date => date.getTime())));
        const spanDays = (lastPass - firstEnroll) / 86400000;
        if (spanDays > 0.5) avgDays = spanDays / completedDates.length;
      }
      const eta = remaining > 0 ? new Date(now + remaining * avgDays * 86400000) : null;

      tracks.push({
        id: en.track_id,
        name: en.track_name,
        icon: en.icon,
        enrolledAt: en.created_at,
        phases: phaseViews,
        phasesPassed: passed,
        phasesTotal: phases.length,
        progressPct: phases.length ? Math.round((passed / phases.length) * 100) : 0,
        estimatedCompletion: eta ? eta.toISOString().slice(0, 10) : null
      });
    }

    res.json({
      streaks,
      overall: {
        quizzesPassed,
        phasesPassed,
        contentDone,
        avgScore: Math.round(avgScore * 10) / 10
      },
      tracks
    });
  })
);

export default router;
