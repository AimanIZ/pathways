import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { q } from '../db.js';

/**
 * Auth middleware — verifies the `Authorization: Bearer <jwt>` header.
 * On success attaches the decoded payload (id, role) to req.user.
 */
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = jwt.verify(token, config.jwt.secret);
    if (!Number.isSafeInteger(req.user?.id) || req.user.id < 1) throw new Error('Invalid account');
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  try {
    const [account] = await q('SELECT id, role FROM users WHERE id = ?', [req.user.id]);
    if (!account) return res.status(401).json({ error: 'Account no longer exists' });
    req.user = { ...req.user, role: account.role };
    next();
  } catch (error) {
    next(error);
  }
}

/** Admin-only middleware — use AFTER requireAuth. */
export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required' });
  }
  next();
}
