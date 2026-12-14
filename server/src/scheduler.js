import { q } from './db.js';
import { config } from './config.js';
import { sendInactivityReminder, sendWeeklySummary } from './services/email.js';
import { getStreaks } from './services/streak.js';

/**
 * Background notification scheduler (the "notification scheduler" integration
 * point from the report):
 *
 *  • Inactivity reminders — every 6 hours, learners with no activity for
 *    INACTIVITY_DAYS (default 3) get a nudge, at most one per 4 days.
 *  • Weekly summary       — Sundays at 09:00 local time, every enrolled
 *    learner gets their progress summary (skipped if one went this week).
 *
 * Milestone emails are fired synchronously inside the quiz route when a gate
 * is passed, so they land immediately.
 */

export async function runInactivityCheck() {
  try {
    const since = new Date(Date.now() - config.inactivityDays * 86400000);
    const candidates = await q(
      `SELECT u.id, u.name, u.email,
              TIMESTAMPDIFF(DAY, COALESCE(u.last_active_at, u.created_at), NOW()) AS days_inactive
         FROM users u
        WHERE u.role = "learner"
          AND u.notify_inactivity = 1
          AND COALESCE(u.last_active_at, u.created_at) < ?`,
      [since]
    );
    const fourDaysAgo = new Date(Date.now() - 4 * 86400000);
    for (const u of candidates) {
      const recent = await q(
        'SELECT id FROM notifications WHERE user_id = ? AND type = "inactivity" AND sent_at >= ?',
        [u.id, fourDaysAgo]
      );
      if (!recent.length) {
        await sendInactivityReminder(u.id, u.days_inactive || config.inactivityDays);
      }
    }
    if (candidates.length) console.log(`⏰ Inactivity check: ${candidates.length} candidate(s).`);
  } catch (err) {
    console.error('Inactivity check failed:', err.message);
  }
}

export async function runWeeklySummaryIfDue(now = new Date()) {
  try {
    const isSunday = now.getDay() === 0;
    const hour = now.getHours();
    if (!isSunday || hour < 9) return;

    const learners = await q('SELECT id FROM users WHERE role = "learner" AND notify_weekly = 1');
    const weekAgo = new Date(Date.now() - 7 * 86400000);
    let sent = 0;
    for (const u of learners) {
      const recent = await q('SELECT id FROM notifications WHERE user_id = ? AND type = "weekly" AND sent_at >= ?', [u.id, weekAgo]);
      if (recent.length) continue;

      const [{ phasesCompleted }] = await q('SELECT COUNT(*) AS phasesCompleted FROM phase_progress WHERE user_id = ? AND status = "passed"', [u.id]);
      const [{ quizzesPassed }] = await q('SELECT COUNT(*) AS quizzesPassed FROM quiz_attempts WHERE user_id = ? AND passed = 1', [u.id]);
      const [{ avgScore }] = await q('SELECT COALESCE(AVG(percentage), 0) AS avgScore FROM quiz_attempts WHERE user_id = ? AND passed = 1', [u.id]);
      const streaks = await getStreaks(u.id);

      await sendWeeklySummary(u.id, {
        phasesCompleted,
        quizzesPassed,
        avgScore: Math.round(avgScore) || null,
        currentStreak: streaks.currentStreak
      });
      sent++;
    }
    if (sent) console.log(`📊 Weekly summary: sent to ${sent} learner(s).`);
  } catch (err) {
    console.error('Weekly summary failed:', err.message);
  }
}

export function startScheduler() {
  console.log('⏰ Notification scheduler started (inactivity: 6h interval, weekly: Sundays 09:00).');
  runInactivityCheck();
  runWeeklySummaryIfDue();
  setInterval(runInactivityCheck, 6 * 60 * 60 * 1000);
  setInterval(runWeeklySummaryIfDue, 60 * 1000);
}
