import { fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { createServer } from 'vite';
import { config, demoDatabasePattern } from './config.js';

const database = 'pathways_demo_' + randomBytes(12).toString('hex');
const email = 'presenter@example.test';
const password = randomBytes(12).toString('base64url');
const apiOrigin = 'http://127.0.0.1:33003';
const webOrigin = 'http://127.0.0.1:5174';
const connection = await mysql.createConnection({ ...config.db, database: undefined });
let created = false;
let api, web, http;
const stopped = new Promise(resolve => {
  process.once('SIGINT', resolve);
  process.once('SIGTERM', resolve);
});

async function request(path, { token, body } = {}) {
  const response = await fetch(apiOrigin + '/api' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(2500)
  });
  if (!response.ok) throw new Error(`Demo setup request ${path} failed with HTTP ${response.status}`);
  return response.json();
}

try {
  if (!demoDatabasePattern.test(database) || database === config.db.database) throw new Error('Invalid demo database');
  await connection.query('CREATE DATABASE ?? CHARACTER SET utf8mb4', [database]);
  created = true;
  for (const file of ['schema.sql', 'seed.sql']) {
    const sql = await readFile(new URL('../../database/' + file, import.meta.url), 'utf8');
    await connection.query(sql.replaceAll('progression_db', database));
  }
  // Replace the seed accounts only in the newly created, disposable database.
  await connection.query('DELETE FROM users');
  const [learner] = await connection.query(
    `INSERT INTO users (name,email,password_hash,role,notify_inactivity,notify_milestones,notify_weekly)
     VALUES (?,?,?,'learner',0,0,0)`, ['FYP Demo Learner', email, await bcrypt.hash(password, 10)]);

  api = fork(fileURLToPath(new URL('./index.js', import.meta.url)), [], {
    execArgv: [],
    env: { ...process.env, DB_NAME: database, PORT: '33003', PATHWAYS_FYP_DEMO: '1',
      PATHWAYS_DEMO_LEARNER_ID: String(learner.insertId), JWT_SECRET: randomBytes(32).toString('hex'),
      CLIENT_URL: webOrigin, SMTP_HOST: '' }
  });
  const apiExit = new Promise(resolve => api.once('exit', resolve));
  let ready = false;
  for (let attempt = 0; attempt < 60 && api.exitCode === null && !api.signalCode; attempt++) {
    try { await request('/health'); ready = true; break; }
    catch { await delay(250); }
  }
  if (!ready) throw new Error('Demo API did not start. Check MySQL and port 33003.');
  const { token, user } = await request('/auth/login', { body: { email, password } });
  if (!user.demonstration) throw new Error('Demo account unavailable.');
  await request('/tracks/1/enroll', { token, body: {} });
  const { items } = await request('/tracks/1/phases/1/content', { token });
  for (const item of items) await request(`/tracks/content/${item.id}/complete`, { token, body: { completed: true } });

  const root = fileURLToPath(new URL('../../client/', import.meta.url));
  web = await createServer({ root, server: {
    middlewareMode: true, hmr: false, proxy: { '/api': apiOrigin }
  } });
  http = createHttpServer(web.middlewares);
  await once(http.listen(5174, '127.0.0.1'), 'listening');
  console.log(`\nPathways FYP demonstration: ${webOrigin}\nEmail: ${email}\nPassword: ${password}`);
  console.log('C Programming Foundations is ready. Press Ctrl+C and run npm run demo again to reset.');
  await Promise.race([stopped, apiExit]);
} finally {
  try {
    if (http?.listening) {
      const closed = once(http, 'close');
      http.close();
      http.closeAllConnections();
      await closed;
    }
    await web?.close();
  }
  finally {
    if (api && api.exitCode === null && !api.signalCode) {
      const exit = new Promise(resolve => api.once('exit', resolve));
      api.kill();
      await exit;
    }
    try {
      if (created) await connection.query('DROP DATABASE ??', [database]);
    } finally {
      await connection.end();
    }
  }
}
