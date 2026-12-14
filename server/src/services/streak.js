import { q } from '../db.js';

// Use MySQL calendar dates throughout, so NOW(), activity dates and "today"
// share a timezone. Converting local midnight to UTC shifted Malaysian dates.
export function calculateStreaks(dates, today, yesterday) {
  let best = 0;
  let run = 0;
  let previous = null;
  for (const day of dates) {
    const timestamp = Date.parse(day + 'T00:00:00Z');
    run = previous !== null && previous - timestamp === 86400000 ? run + 1 : 1;
    if (best === 0 || run > best) best = run;
    previous = timestamp;
  }
  // Count the first consecutive run separately; yesterday is its first day too.
  let current = 0;
  if (dates[0] === today || dates[0] === yesterday) {
    current = 1;
    while (current < dates.length && Date.parse(dates[current - 1] + 'T00:00:00Z') - Date.parse(dates[current] + 'T00:00:00Z') === 86400000) current++;
  }
  return { currentStreak: current, bestStreak: best, lastActiveDate: dates[0] || null };
}

export async function getStreaks(userId) {
  const dates = await q(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d FROM activity_log
     WHERE user_id = ? GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d') ORDER BY d DESC`, [userId]
  );
  const [calendar] = await q(
    `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today,
            DATE_FORMAT(CURDATE() - INTERVAL 1 DAY, '%Y-%m-%d') AS yesterday`
  );
  return calculateStreaks(dates.map(row => row.d), calendar.today, calendar.yesterday);
}

export async function logActivity(userId, activity, query = q) {
  await query('INSERT INTO activity_log (user_id, activity) VALUES (?, ?)', [userId, activity]);
  await query('UPDATE users SET last_active_at = NOW() WHERE id = ?', [userId]);
}
