import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import trackRoutes from './routes/tracks.js';
import quizRoutes from './routes/quiz.js';
import dashboardRoutes from './routes/dashboard.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ── Health + API routes ──────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({
  ok: true, service: 'progression-api', time: new Date().toISOString(),
  ...(config.demoLearnerId && { demonstration: true }),
  ...(config.demoLearnerId && config.adminOrigin && {
    registrationUrl: new URL('/register', config.adminOrigin).href
  })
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

export default app;
