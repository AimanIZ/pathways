import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { pool, q } from './db.js';
import { startScheduler } from './scheduler.js';
import authRoutes from './routes/auth.js';
import trackRoutes from './routes/tracks.js';
import quizRoutes from './routes/quiz.js';
import dashboardRoutes from './routes/dashboard.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import { migrate } from './migrate.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ── Health + API routes ──────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({
  ok: true, service: 'progression-api', time: new Date().toISOString(),
  ...(config.demoLearnerId && { demonstration: true })
}));
app.use('/api/auth', authRoutes);
app.use('/api/tracks', trackRoutes);
app.use('/api/phases', quizRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

// 404 for unknown API routes
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Central error handler
app.use((err, req, res, next) => {
  console.error('✖', err.message);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Internal server error' });
});

// ── Startup: ensure DB is seeded, then listen ────────────────────────────────
async function ready() {
  await q('SELECT id FROM users LIMIT 1');
  await migrate();
}

let server;
ready().then(() => {
  server = app.listen(config.port, config.demoLearnerId ? '127.0.0.1' : '0.0.0.0', () => {
    console.log(`🚀 Progression API listening on http://localhost:${config.port}`);
    if (!config.demoLearnerId) startScheduler();
  });
}).catch(async error => {
  console.error('Database unavailable. Start MySQL and verify the existing schema/credentials:', error.message);
  await pool.end();
  process.exitCode = 1;
});

// Graceful shutdown
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    console.log(`\n${sig} received — shutting down.`);
    if (server) server.close(() => pool.end().finally(() => process.exit(0)));
    else pool.end().finally(() => process.exit(0));
  });
}
