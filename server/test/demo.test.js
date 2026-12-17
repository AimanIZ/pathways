import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import mysql from 'mysql2/promise';
import { config } from '../src/config.js';
import { finalizeCurriculum } from '../src/curriculum.js';

test('hosted presentation uses a separate database and one-time admin handoff', async () => {
  const suffix = randomBytes(12).toString('hex');
  const adminDatabase = 'pathways_admin_test_' + suffix;
  const demoDatabase = 'pathways_demo_' + suffix;
  const adminOrigin = 'http://127.0.0.1:33911';
  const demoOrigin = 'http://127.0.0.1:33912';
  const secret = randomBytes(32).toString('hex');
  const connection = await mysql.createConnection({ ...config.db, database: undefined });
  const created = [];
  const processes = [];
  async function request(origin, path, { body, token, status = 200 } = {}) {
    const response = await fetch(origin + '/api' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000)
    });
    assert.equal(response.status, status, path);
    return status < 300 ? response.json() : null;
  }

  try {
    for (const database of [adminDatabase, demoDatabase]) {
      await connection.query('CREATE DATABASE ?? CHARACTER SET utf8mb4', [database]);
      created.push(database);
      await connection.query('USE ??', [database]);
      for (const file of ['schema.sql', 'seed.sql']) {
        const sql = await readFile(new URL('../../database/' + file, import.meta.url), 'utf8');
        await connection.query(sql.replaceAll('progression_db', database));
      }
      if (database === demoDatabase) {
        await connection.query(await readFile(new URL('../../database/demo-handoffs.sql', import.meta.url), 'utf8'));
      }
      await finalizeCurriculum(connection);
    }
    for (const [database, port] of [[adminDatabase, '33911'], [demoDatabase, '33912']]) {
      processes.push(spawn(process.execPath, ['src/index.js'], {
        cwd: new URL('../', import.meta.url),
        env: {
          ...process.env, DB_NAME: database, PORT: port, PATHWAYS_DEMO_ORIGIN: demoOrigin,
          PATHWAYS_ADMIN_ORIGIN: adminOrigin, PATHWAYS_DEMO_HANDOFF_SECRET: secret,
          PATHWAYS_FYP_DEMO: database === demoDatabase ? '1' : '0', PATHWAYS_DEMO_LEARNER_ID: '2',
          JWT_SECRET: randomBytes(32).toString('hex'), SMTP_HOST: ''
        },
        stdio: 'ignore', windowsHide: true
      }));
    }
    for (const origin of [adminOrigin, demoOrigin]) {
      let healthy = false;
      for (let i = 0; i < 50 && !healthy; i++) {
        try { await request(origin, '/health'); healthy = true; }
        catch { await delay(100); }
      }
      assert.ok(healthy, origin + ' did not start');
    }
    await request(adminOrigin, '/auth/demo/start', { body: {}, status: 401 });
    const admin = await request(adminOrigin, '/auth/login', { body: { email:'admin@progression.com', password:'Admin@123' } });
    const { origin, code } = await request(adminOrigin, '/auth/demo/start', { body: {}, token: admin.token });
    assert.equal(origin, demoOrigin);
    await request(demoOrigin, '/auth/demo/login', { body: { code: code + 'x' }, status: 401 });
    const { token, user } = await request(demoOrigin, '/auth/demo/login', { body: { code } });
    assert.equal(user.demonstration, true);
    assert.equal(user.demoReturnUrl, adminOrigin + '/admin');
    await request(demoOrigin, '/auth/demo/login', { body: { code }, status: 401 });
    await request(adminOrigin, '/auth/me', { token, status: 401 });
    await request(demoOrigin, '/auth/register', { body: {}, status: 404 });
    await request(demoOrigin, '/tracks/1/enroll', { token, body: {} });
    const { items } = await request(demoOrigin, '/tracks/1/phases/1/content', { token });
    for (const item of items) await request(demoOrigin, '/tracks/content/' + item.id + '/complete', { token, body: { completed: true } });
    for (const correctCount of [4, 10]) {
      const quiz = await request(demoOrigin, '/phases/1/quiz', { token });
      const { answers } = await request(demoOrigin, '/phases/1/quiz/demo-answers', { token, body: { session_id: quiz.session_id, correctCount } });
      const result = await request(demoOrigin, '/phases/1/quiz/submit', { token, body: { session_id: quiz.session_id, answers } });
      assert.equal(result.passed, correctCount === 10);
      if (result.passed) assert.equal(result.nextPhase?.id, 2);
      else assert.ok(result.wdm);
    }
    const [[adminRecords]] = await connection.query('SELECT COUNT(*) AS attempts FROM ??.quiz_attempts', [adminDatabase]);
    assert.equal(adminRecords.attempts, 0);
  } finally {
    await Promise.all(processes.map(proc => new Promise(resolve => {
      if (proc.exitCode !== null || proc.signalCode) return resolve();
      proc.once('exit', resolve);
      proc.kill();
    })));
    for (const database of created) await connection.query('DROP DATABASE ??', [database]);
    await connection.end();
  }
});
