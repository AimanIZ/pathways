import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { q, exec } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, publicUser } from '../utils/helpers.js';
import { logActivity } from '../services/streak.js';

const router = Router();

/** POST /api/auth/register — create a learner account */
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const existing = await q('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing.length) return res.status(409).json({ error: 'An account with this email already exists' });

    const hash = bcrypt.hashSync(password, 10);
    const result = await exec(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, "learner")',
      [name.trim(), email.toLowerCase(), hash]
    );
    const user = await q('SELECT * FROM users WHERE id = ?', [result.insertId]);
    const token = jwt.sign({ id: user[0].id, role: 'learner' }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
    await logActivity(user[0].id, 'login');
    res.status(201).json({ token, user: publicUser(user[0]) });
  })
);

/** POST /api/auth/login */
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'email and password are required' });

    const rows = await q('SELECT * FROM users WHERE email = ?', [String(email).toLowerCase()]);
    const user = rows[0];
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = jwt.sign({ id: user.id, role: user.role }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
    await logActivity(user.id, 'login');
    res.json({ token, user: publicUser(user) });
  })
);

/** GET /api/auth/me */
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = await q('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json({ user: publicUser(rows[0]) });
  })
);

export default router;
