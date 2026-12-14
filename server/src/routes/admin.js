import { Router } from 'express';
import { q, exec } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler, publicUser } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth, requireAdmin); // everything below is admin-only

// ── Admin dashboard stats ────────────────────────────────────────────────────
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [users] = await q('SELECT COUNT(*) AS n FROM users WHERE role = "learner"');
    const [tracks] = await q('SELECT COUNT(*) AS n FROM tracks');
    const [phases] = await q('SELECT COUNT(*) AS n FROM phases');
    const [content] = await q('SELECT COUNT(*) AS n FROM content WHERE active = 1');
    const [questions] = await q('SELECT COUNT(*) AS n FROM quiz_questions WHERE active = 1');
    const [enrollments] = await q('SELECT COUNT(*) AS n FROM enrollments');
    const [attempts] = await q('SELECT COUNT(*) AS n FROM quiz_attempts');
    const [passed] = await q('SELECT COUNT(*) AS n FROM quiz_attempts WHERE passed = 1');
    const recent = await q(
      `SELECT u.name, u.email, ua.percentage, ua.passed, p.name AS phase_name, t.name AS track_name, ua.created_at
         FROM quiz_attempts ua
         JOIN users u ON u.id = ua.user_id
         JOIN phases p ON p.id = ua.phase_id
         JOIN tracks t ON t.id = p.track_id
        ORDER BY ua.created_at DESC LIMIT 8`
    );
    const growth = await q(
      `SELECT DATE(created_at) AS d, COUNT(*) AS n
         FROM users WHERE created_at >= (CURDATE() - INTERVAL 30 DAY)
        GROUP BY DATE(created_at) ORDER BY d`
    );
    res.json({
      stats: {
        learners: users.n,
        tracks: tracks.n,
        phases: phases.n,
        contentItems: content.n,
        questions: questions.n,
        enrollments: enrollments.n,
        quizAttempts: attempts.n,
        passRate: attempts.n ? Math.round(((passed.n / attempts.n) * 1000) / 10) : 0
      },
      recentAttempts: recent,
      signupGrowth: growth
    });
  })
);

// ── Users management ─────────────────────────────────────────────────────────
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const rows = await q(
      `SELECT u.id, u.name, u.email, u.role, u.created_at, u.last_active_at,
              (SELECT COUNT(*) FROM enrollments e WHERE e.user_id = u.id) AS track_count,
              (SELECT COUNT(*) FROM phase_progress pp WHERE pp.user_id = u.id AND pp.status = "passed") AS phases_passed
         FROM users u ORDER BY u.created_at DESC`
    );
    res.json({ users: rows.map(publicUser).map((u, i) => ({ ...u, last_active_at: rows[i].last_active_at, track_count: rows[i].track_count, phases_passed: rows[i].phases_passed })) });
  })
);

router.put(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const { role } = req.body || {};
    if (!['learner', 'admin'].includes(role)) return res.status(400).json({ error: 'role must be learner or admin' });
    if (id === req.user.id && role === 'learner') return res.status(400).json({ error: 'You cannot demote your own account' });
    await exec('UPDATE users SET role = ? WHERE id = ?', [role, id]);
    res.json({ ok: true });
  })
);

router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account' });
    await exec('DELETE FROM users WHERE id = ? AND role = "learner"', [id]);
    res.json({ ok: true });
  })
);

// ── Content management (CRUD) ────────────────────────────────────────────────
router.get(
  '/content',
  asyncHandler(async (req, res) => {
    const rows = await q(
      `SELECT c.*, p.name AS phase_name, t.name AS track_name
         FROM content c
         JOIN phases p ON p.id = c.phase_id
         JOIN tracks t ON t.id = p.track_id
        ORDER BY t.sort_order, p.phase_order, c.sort_order`
    );
    res.json({ content: rows });
  })
);

router.post(
  '/content',
  asyncHandler(async (req, res) => {
    const { phase_id, title, source, url, resource_type, topic, depth, sort_order } = req.body || {};
    if (!phase_id || !title || !url || !topic) return res.status(400).json({ error: 'phase_id, title, url and topic are required' });
    const r = await exec(
      `INSERT INTO content (phase_id, title, source, url, resource_type, topic, depth, sort_order, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [Number(phase_id), title, source || 'Reference', url, ['video', 'article', 'practice'].includes(resource_type) ? resource_type : 'article', topic, Math.min(Math.max(Number(depth) || 2, 1), 5), Number(sort_order) || 0]
    );
    res.status(201).json({ id: r.insertId });
  })
);

router.put(
  '/content/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const allowed = ['phase_id', 'title', 'source', 'url', 'resource_type', 'topic', 'depth', 'sort_order', 'active'];
    const fields = [];
    const values = [];
    for (const key of allowed) {
      if (key in (req.body || {})) {
        fields.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
    values.push(id);
    await exec(`UPDATE content SET ${fields.join(', ')} WHERE id = ?`, values);
    res.json({ ok: true });
  })
);

router.delete(
  '/content/:id',
  asyncHandler(async (req, res) => {
    await exec('DELETE FROM content WHERE id = ?', [Number(req.params.id)]);
    res.json({ ok: true });
  })
);

// ── Quiz question bank management (CRUD) ─────────────────────────────────────
router.get(
  '/questions',
  asyncHandler(async (req, res) => {
    const rows = await q(
      `SELECT q.*, p.name AS phase_name, t.name AS track_name
         FROM quiz_questions q
         JOIN phases p ON p.id = q.phase_id
         JOIN tracks t ON t.id = p.track_id
        ORDER BY t.sort_order, p.phase_order, q.id`
    );
    res.json({ questions: rows });
  })
);

router.post(
  '/questions',
  asyncHandler(async (req, res) => {
    const { phase_id, question_text, option_a, option_b, option_c, option_d, correct_index, topic } = req.body || {};
    if (!phase_id || !question_text || !option_a || !option_b || !option_c || !option_d || !topic) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    const ci = Number(correct_index);
    if (![0, 1, 2, 3].includes(ci)) return res.status(400).json({ error: 'correct_index must be 0-3' });
    const r = await exec(
      'INSERT INTO quiz_questions (phase_id, question_text, option_a, option_b, option_c, option_d, correct_index, topic, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
      [Number(phase_id), question_text, option_a, option_b, option_c, option_d, ci, topic]
    );
    res.status(201).json({ id: r.insertId });
  })
);

router.put(
  '/questions/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const allowed = ['phase_id', 'question_text', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_index', 'topic', 'active'];
    const fields = [];
    const values = [];
    for (const key of allowed) {
      if (key in (req.body || {})) {
        fields.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
    values.push(id);
    await exec(`UPDATE quiz_questions SET ${fields.join(', ')} WHERE id = ?`, values);
    res.json({ ok: true });
  })
);

router.delete(
  '/questions/:id',
  asyncHandler(async (req, res) => {
    await exec('DELETE FROM quiz_questions WHERE id = ?', [Number(req.params.id)]);
    res.json({ ok: true });
  })
);

// ── Reference data (tracks/phases read-only for the UI selectors) ────────────
router.get(
  '/phases-list',
  asyncHandler(async (req, res) => {
    const rows = await q(
      `SELECT p.id, p.name, p.phase_order, p.pass_score, p.quiz_size, t.name AS track_name
         FROM phases p JOIN tracks t ON t.id = p.track_id ORDER BY t.sort_order, p.phase_order`
    );
    res.json({ phases: rows });
  })
);

export default router;
