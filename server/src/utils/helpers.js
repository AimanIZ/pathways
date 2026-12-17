import { config } from '../config.js';

/** Wrap async route handlers so rejected promises hit the error handler. */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Map a row {name, email, password_hash, role, …} to a safe JSON shape. */
export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    ...(row.id === config.demoLearnerId && {
      demonstration: true,
      demoReturnUrl: new URL('/admin', config.adminOrigin || 'http://localhost:5173').href
    }),
    notify_inactivity: !!row.notify_inactivity,
    notify_milestones: !!row.notify_milestones,
    notify_weekly: !!row.notify_weekly,
    created_at: row.created_at
  };
}

export const fmtDate = (d) =>
  d ? new Date(d).toISOString().slice(0, 10) : null;
