import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { q, exec } from '../db.js';

/**
 * Email service (Nodemailer).
 * If SMTP_HOST is not configured the transporter runs in "console" mode —
 * messages are printed to the server terminal so developers can verify the
 * whole notification pipeline without an SMTP account. Every message is also
 * recorded in the `notifications` table (the audit trail shown to the user).
 */
let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  if (config.email.host) {
    transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.port === 465,
      auth: config.email.user ? { user: config.email.user, pass: config.email.pass } : undefined
    });
  } else {
    transporter = nodemailer.createTransport({ streamTransport: true, buffer: true });
    console.log('ℹ  No SMTP_HOST set — emails will be printed to the console instead of sent.');
  }
  return transporter;
}

async function dispatch(userId, type, subject, html, text) {
  const [user] = await q('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) return;

  const body = text || textFromHtml(html);
  try {
    if (config.email.host) {
      await getTransporter().sendMail({ from: config.email.from, to: user.email, subject, html, text: body });
      console.log(`✉  [${type}] email sent → ${user.email}: ${subject}`);
    } else {
      // console mode: fake send
      console.log('┌─────────────────────────────────────────────────────────────');
      console.log(`│ ✉ [${type.toUpperCase()}] TO: ${user.email}`);
      console.log(`│    SUBJECT: ${subject}`);
      console.log('└─────────────────────────────────────────────────────────────');
    }
  } catch (err) {
    console.error(`✖  Email send failed (${type}):`, err.message);
    return;
  }
  await exec('INSERT INTO notifications (user_id, type, subject, body) VALUES (?, ?, ?, ?)', [
    userId, type, subject, body
  ]);
}

// ── Message templates ───────────────────────────────────────────────────────

export function sendInactivityReminder(userId, daysInactive) {
  const base = config.clientUrl;
  return dispatch(
    userId,
    'inactivity',
    `You've been away for ${daysInactive} days — keep the streak alive!`,
    `<div style="font-family:Arial,sans-serif;max-width:560px">
       <h2 style="color:#4f46e5">Your progress is waiting 📚</h2>
       <p>It's been <strong>${daysInactive} days</strong> since your last study session.
       Momentum is the most important factor in learning to program —
       a short 20-minute session today is enough to keep your streak alive.</p>
       <p><a href="${base}/app" style="background:#4f46e5;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Continue learning</a></p>
       <p style="color:#6b7280;font-size:12px">Sent by the Pathways Progression System</p>
     </div>`,
    `It's been ${daysInactive} days since your last study session. Continue learning: ${base}/app`
  );
}

export function sendMilestone(userId, { trackName, phaseName, isTrackComplete }) {
  const base = config.clientUrl;
  const subject = isTrackComplete
    ? `🏆 You completed the ${trackName} track!`
    : `Phase passed: ${phaseName} (${trackName})`;
  return dispatch(
    userId,
    'milestone',
    subject,
    `<div style="font-family:Arial,sans-serif;max-width:560px">
       <h2 style="color:#4f46e5">${isTrackComplete ? '🏆 Track completed!' : '🎉 Phase passed!'}</h2>
       <p>${isTrackComplete
          ? `Congratulations — you have passed every competency gate in the <strong>${trackName}</strong> track. That is real, verified skill.`
          : `You passed the competency quiz for <strong>${phaseName}</strong> in the ${trackName} track. The next phase is now unlocked.`}</p>
       <p><a href="${base}/app" style="background:#4f46e5;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">View my progress</a></p>
       <p style="color:#6b7280;font-size:12px">Sent by the Pathways Progression System</p>
     </div>`,
    isTrackComplete ? `You completed the ${trackName} track!` : `You passed ${phaseName} in ${trackName}.`
  );
}

export function sendWeeklySummary(userId, stats) {
  const base = config.clientUrl;
  const lines = [
    `Phases completed: ${stats.phasesCompleted}`,
    `Quizzes passed: ${stats.quizzesPassed}`,
    `Average quiz score: ${stats.avgScore ?? '—'}%`,
    `Current streak: ${stats.currentStreak} day(s)`
  ];
  return dispatch(
    userId,
    'weekly',
    'Your weekly learning summary 📊',
    `<div style="font-family:Arial,sans-serif;max-width:560px">
       <h2 style="color:#4f46e5">Your weekly learning summary</h2>
       <ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>
       <p>Consistency beats intensity — keep showing up daily.</p>
       <p><a href="${base}/app" style="background:#4f46e5;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Open my dashboard</a></p>
       <p style="color:#6b7280;font-size:12px">Sent by the Pathways Progression System</p>
     </div>`,
    lines.join('\n')
  );
}

const textFromHtml = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
