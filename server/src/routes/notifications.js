import { Router } from 'express';
import { q, exec } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';

const router = Router();

/** GET /api/notifications — the learner's email audit trail (newest first) */
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = await q(
      'SELECT type, subject, body, sent_at FROM notifications WHERE user_id = ? ORDER BY sent_at DESC LIMIT 100',
      [req.user.id]
    );
    res.json({ notifications: rows });
  })
);

/** PUT /api/notifications/settings — toggle which emails the user wants */
router.put(
  '/settings',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const fields = [];
    const values = [];
    for (const key of ['notify_inactivity', 'notify_milestones', 'notify_weekly']) {
      if (key in body) {
        if (typeof body[key] !== 'boolean') return res.status(400).json({ error: `${key} must be true or false` });
        fields.push(`${key} = ?`);
        values.push(body[key] ? 1 : 0);
      }
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
    values.push(req.user.id);
    await exec(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    const row = await q('SELECT notify_inactivity, notify_milestones, notify_weekly FROM users WHERE id = ?', [req.user.id]);
    res.json({ settings: row[0] });
  })
);

export default router;
