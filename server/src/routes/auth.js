import { Router } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { q, exec } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler, publicUser } from '../utils/helpers.js';
import { logActivity } from '../services/streak.js';

const router = Router();
const demoCodes = new Set();
const localDemoEnabled = process.env.NODE_ENV !== 'production' && !config.demoLearnerId;
const isLoopback = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const handoffPurpose = 'pathways-presentation';

router.post('/demo/start', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  if (!config.demoLearnerId && config.demoOrigin && config.demoHandoffSecret.length >= 32) {
    const code = jwt.sign({}, config.demoHandoffSecret, {
      algorithm: 'HS256', audience: config.demoOrigin, issuer: handoffPurpose,
      expiresIn: '60s', jwtid: randomUUID()
    });
    return res.set('Cache-Control', 'no-store').json({ code, origin: config.demoOrigin });
  }
  if (!localDemoEnabled || !isLoopback(req)) return res.sendStatus(404);
  try {
    const health = await fetch('http://127.0.0.1:33003/api/health', { signal: AbortSignal.timeout(1500) });
    if (!health.ok || !(await health.json()).demonstration) throw new Error('Demo unavailable');
  } catch {
    return res.status(503).json({ error: 'Start the presentation demo with npm run demo, then try again.' });
  }
  const code = randomBytes(32).toString('base64url');
  demoCodes.add(code);
  setTimeout(() => demoCodes.delete(code), 30_000).unref();
  res.set('Cache-Control', 'no-store').json({ code, origin: 'http://127.0.0.1:5174' });
}));

router.post('/demo/consume', (req, res) => {
  if (!localDemoEnabled || !isLoopback(req)) return res.sendStatus(404);
  res.sendStatus(demoCodes.delete(req.body?.code) ? 204 : 401);
});

router.post('/demo/login', asyncHandler(async (req, res) => {
  const hosted = config.demoOrigin && config.adminOrigin && config.demoHandoffSecret.length >= 32;
  if (!config.demoLearnerId || (!hosted && !isLoopback(req))) return res.sendStatus(404);
  const { code } = req.body || {};
  if (typeof code !== 'string' || code.length > 1024 || (!hosted && !/^[\w-]{43}$/.test(code))) {
    return res.status(400).json({ error: 'Invalid presentation sign-in code.' });
  }
  const [user] = await q('SELECT * FROM users WHERE id = ? AND role = ?', [config.demoLearnerId, 'learner']);
  if (!user) return res.status(503).json({ error: 'Presentation account unavailable.' });
  const invalid = () => res.status(401).json({ error: 'Open the presentation demo again from the admin dashboard.' });
  if (hosted) {
    let ticket;
    try {
      ticket = jwt.verify(code, config.demoHandoffSecret, {
        algorithms: ['HS256'], issuer: handoffPurpose, audience: config.demoOrigin, maxAge: '60s'
      });
    } catch {
      return invalid();
    }
    if (!/^[\da-f-]{36}$/.test(ticket.jti ?? '')) return invalid();
    await exec('DELETE FROM demo_handoffs WHERE expires_at <= NOW()');
    const redeemed = await exec('INSERT IGNORE INTO demo_handoffs (id, expires_at) VALUES (?, FROM_UNIXTIME(?))', [ticket.jti, ticket.exp]);
    if (redeemed.affectedRows !== 1) return invalid();
  } else {
    const response = await fetch('http://127.0.0.1:3001/api/auth/demo/consume', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(1500)
    }).catch(() => null);
    if (response?.status !== 204) return invalid();
  }
  const token = jwt.sign({ id: user.id, role: user.role }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
  await logActivity(user.id, 'login');
  res.set('Cache-Control', 'no-store').json({ token, user: publicUser(user) });
}));

/** POST /api/auth/register — create a learner account */
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    if (config.demoLearnerId && config.adminOrigin) {
      return res.status(404).json({
        error: 'Create your learner account on the main Pathways site.',
        registrationUrl: new URL('/register', config.adminOrigin).href
      });
    }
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
