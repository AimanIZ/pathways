import app from './app.js';
import { config } from './config.js';
import { pool, q } from './db.js';
import { startScheduler } from './scheduler.js';
import { migrate } from './migrate.js';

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
