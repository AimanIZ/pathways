import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import express from 'express';
import { config } from '../src/config.js';

// Every write in this suite is confined to a uniquely named disposable database.
test('confirmed progression and existing-feature regressions (real MySQL)', async t => {
  const originalDatabase = config.db.database;
  const database = `progression_audit_${Date.now()}`;
  assert.match(database, /^progression_audit_\d+$/);
  const connection = await mysql.createConnection({ ...config.db, connectTimeout: 3000 });
  const tables = (await connection.query('SHOW TABLES'))[0].map(row => Object.values(row)[0]);
  async function originalCounts() {
    const result = {};
    for (const table of tables) {
      assert.match(table, /^[a-z_]+$/);
      const [[row]] = await connection.query(`SELECT COUNT(*) AS n FROM \`${originalDatabase}\`.\`${table}\``);
      result[table] = row.n;
    }
    return result;
  }
  const before = await originalCounts();
  let server, pool;
  const results = [];
  let sequence = 0;
  try {
    for (const file of ['schema.sql', 'seed.sql']) {
      const sql = (await readFile(new URL('../../database/' + file, import.meta.url), 'utf8')).replaceAll('progression_db', database);
      await connection.query(sql);
    }
    await connection.query(`INSERT INTO quiz_attempts
      (user_id, phase_id, score, total, percentage, passed) VALUES (2, 1, 4, 8, 50, 0)`);
    const [legacyAttempts] = await connection.query('SELECT * FROM quiz_attempts WHERE user_id=2');
    config.db.database = database;
    config.email.host = ''; // No external email from tests.
    ({ pool } = await import('../src/db.js'));
    const { migrate } = await import('../src/migrate.js');
    await migrate();
    await migrate(); // The additive migration must be repeatable.
    const { calculateStreaks, getStreaks } = await import('../src/services/streak.js');
    const { runWeeklySummaryIfDue, runInactivityCheck } = await import('../src/scheduler.js');
    const app = express();
    app.use(express.json());
    for (const [prefix, name] of [['auth', 'auth'], ['tracks', 'tracks'], ['phases', 'quiz'], ['dashboard', 'dashboard'], ['notifications', 'notifications'], ['admin', 'admin']]) {
      app.use('/api/' + prefix, (await import('../src/routes/' + name + '.js')).default);
    }
    app.use((error, req, res, next) => res.status(error.status || 500).json({ error: error.message }));
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api`;
    async function api(path, token, body, method) {
      const response = await fetch(base + path, {
        method: method || (body === undefined ? 'GET' : 'POST'),
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      return { status: response.status, body: await response.json() };
    }
    async function learner(enroll = true) {
      const response = await api('/auth/register', null, { name: 'Regression learner', email: `audit-${++sequence}@example.test`, password: 'Regression@123' });
      assert.equal(response.status, 201);
      const account = response.body;
      if (enroll) assert.equal((await api('/tracks/1/enroll', account.token, {})).status, 200);
      return account;
    }
    async function study(account, phase = 1, track = 1) {
      const response = await api(`/tracks/${track}/phases/${phase}/content`, account.token);
      assert.equal(response.status, 200);
      for (const item of response.body.items) {
        assert.equal((await api(`/tracks/content/${item.id}/complete`, account.token, { completed: true })).status, 200);
      }
      return response.body.items;
    }
    async function answers(quiz, wrong = 0) {
      const [rows] = await pool.query('SELECT * FROM quiz_questions WHERE phase_id = ?', [quiz.phase.id]);
      const byId = new Map(rows.map(row => [row.id, row]));
      return Object.fromEntries(quiz.questions.map((question, i) => {
        const row = byId.get(question.id);
        const correct = [row.option_a, row.option_b, row.option_c, row.option_d][row.correct_index];
        return [question.id, i < wrong ? question.options.find(option => option !== correct) : correct];
      }));
    }
    async function start(account, phase = 1) {
      const response = await api(`/phases/${phase}/quiz`, account.token);
      assert.equal(response.status, 200, JSON.stringify(response.body));
      return response.body;
    }
    async function submit(account, quiz, choices) {
      return api(`/phases/${quiz.phase.id}/quiz/submit`, account.token, { session_id: quiz.session_id, answers: choices, timeTakenSeconds: 999999 });
    }
    async function check(name, work) {
      await t.test(name, async () => { await work(); results.push({ name, passed: true }); });
    }

    await check('fresh schema, additive migration and demo login work', async () => {
      const response = await api('/auth/login', null, { email: 'admin@progression.com', password: 'Admin@123' });
      assert.equal(response.status, 200);
      const [[row]] = await pool.query('SELECT COUNT(*) AS n FROM quiz_questions');
      assert.equal(row.n, 180);
      assert.deepEqual((await pool.query('SELECT * FROM quiz_attempts WHERE user_id=2'))[0], legacyAttempts);
      const oldLearner = await api('/auth/login', null, { email: 'learner@progression.com', password: 'Learner@123' });
      assert.equal(oldLearner.status, 200);
      const oldResult = await api(`/phases/1/attempts/${legacyAttempts[0].id}?trackId=1`, oldLearner.body.token);
      assert.equal(oldResult.status, 200);
      assert.equal(oldResult.body.total, 8);
      assert.equal(oldResult.body.percentage, 50);
      assert.equal(oldResult.body.pass_score, null);
      const [banks] = await pool.query(`SELECT p.id, p.quiz_size, p.pass_score, COUNT(q.id) AS bank
        FROM phases p JOIN quiz_questions q ON q.phase_id=p.id AND q.active=1
        GROUP BY p.id, p.quiz_size, p.pass_score ORDER BY p.id`);
      assert.equal(banks.length, 6);
      assert(banks.every(row => row.bank === 30 && row.quiz_size === 10 && row.pass_score === 70));
      const [questions] = await pool.query(`SELECT q.*,
        EXISTS(SELECT 1 FROM content c WHERE c.active=1 AND c.phase_id=q.phase_id AND c.topic=q.topic) AS aligned
        FROM quiz_questions q WHERE q.active=1`);
      const prompts = new Set();
      for (const q of questions) {
        const key = q.phase_id + ':' + q.question_text.trim().toLowerCase();
        assert(!prompts.has(key), key);
        prompts.add(key);
        const options = [q.option_a, q.option_b, q.option_c, q.option_d].map(value => value.trim());
        assert.equal(new Set(options).size, 4);
        assert(options.every(Boolean) && [0, 1, 2, 3].includes(q.correct_index) && q.aligned);
      }
    });
    await check('unenrolled learners cannot read, complete, time or quiz a phase', async () => {
      const user = await learner(false);
      for (const response of [await api('/tracks/1/phases/1/content', user.token),
        await api('/tracks/content/1/complete', user.token, {}),
        await api('/tracks/progress/heartbeat', user.token, { phaseId: 1, seconds: 30 }),
        await api('/phases/1/quiz', user.token)]) assert.equal(response.status, 403);
      const [[row]] = await pool.query('SELECT COUNT(*) AS n FROM phase_progress WHERE user_id = ?', [user.user.id]);
      assert.equal(row.n, 0);
    });
    await check('locked phases and mismatched track IDs reject direct API requests without writes', async () => {
      const user = await learner();
      const [[content]] = await pool.query('SELECT id FROM content WHERE phase_id = 2 LIMIT 1');
      assert.equal((await api('/tracks/1/phases/2/content', user.token)).status, 403);
      assert.equal((await api('/tracks/2/phases/1/content', user.token)).status, 404);
      assert.equal((await api('/tracks/progress/heartbeat', user.token, { phaseId: 2, seconds: 30 })).status, 403);
      assert.equal((await api(`/tracks/content/${content.id}/complete`, user.token, {})).status, 403);
      const [[progress]] = await pool.query('SELECT status,time_spent_seconds FROM phase_progress WHERE user_id = ? AND phase_id = 2', [user.user.id]);
      assert.equal(progress.status, 'locked'); assert.equal(progress.time_spent_seconds, 0);
      // Old corrupt/unlocked state cannot circumvent the preceding competency gate.
      await pool.query("UPDATE phase_progress SET status='in_progress' WHERE user_id=? AND phase_id=2", [user.user.id]);
      assert.equal((await api('/phases/2/quiz', user.token)).status, 403);
    });
    await check('content gate explains incomplete content and gate checks create no quiz sessions', async () => {
      const user = await learner();
      const response = await api('/phases/1/gate', user.token);
      assert.equal(response.body.gate.reason, 'content_incomplete');
      assert.equal((await api('/phases/1/quiz', user.token)).status, 403);
      const [[row]] = await pool.query('SELECT COUNT(*) AS n FROM quiz_sessions WHERE user_id=?', [user.user.id]);
      assert.equal(row.n, 0);
    });
    await check('one correct answer, absent session and unassigned IDs cannot produce a pass', async () => {
      const user = await learner(); await study(user);
      const quiz = await start(user);
      assert.equal(quiz.questions.length, 10);
      assert(quiz.questions.every(question => !('correct' in question) && !('correct_index' in question)));
      assert.equal((await api('/phases/1/quiz/demo-answers', user.token,
        { session_id: quiz.session_id, correctCount: 10 })).status, 404);
      const choices = await answers(quiz);
      assert.equal((await submit(user, quiz, { [quiz.questions[0].id]: choices[quiz.questions[0].id] })).status, 400);
      assert.equal((await api('/phases/1/quiz/submit', user.token, { answers: choices })).status, 400);
      const injected = { ...choices }; delete injected[quiz.questions[0].id]; injected[999999] = 'fake';
      assert.equal((await submit(user, quiz, injected)).status, 400);
      const [[row]] = await pool.query('SELECT COUNT(*) AS n FROM quiz_attempts WHERE user_id=?', [user.user.id]);
      assert.equal(row.n, 0);
      assert.equal((await api('/tracks/1', user.token)).body.phases[1].status, 'locked');
    });
    await check('40% and 60% fail with WDM; 70% passes and unlocks only the next phase', async () => {
      const user = await learner(); const items = await study(user);
      for (const correct of [4, 6, 7]) {
        const quiz = await start(user);
        const response = await submit(user, quiz, await answers(quiz, 10 - correct));
        assert.equal(response.status, 200); assert.equal(response.body.total, 10);
        assert.equal(response.body.score, correct); assert.equal(response.body.percentage, correct * 10);
        assert.equal(response.body.passed, correct === 7);
        if (correct < 7) {
          const recommendations = response.body.wdm.recommendations;
          assert.equal(recommendations.length, 3);
          assert(recommendations.every(row => items.some(item => item.id === row.content.id)));
          assert(recommendations.every(row => Object.keys(row.breakdown).length === 4));
        }
        const phases = (await api('/tracks/1', user.token)).body.phases;
        assert.equal(phases[1].status, correct === 7 ? 'unlocked' : 'locked');
        assert.equal(phases[2].status, 'locked');
      }
    });
    await check('complete passing quiz unlocks only the next phase; duplicate/concurrent submissions grade once', async () => {
      const user = await learner(); await study(user); const quiz = await start(user);
      const choices = await answers(quiz);
      const responses = await Promise.all([submit(user, quiz, choices), submit(user, quiz, choices)]);
      assert.deepEqual(responses.map(row => row.status).sort(), [200, 409]);
      const result = responses.find(row => row.status === 200).body;
      assert.equal(result.passed, true); assert.equal(result.total, 10);
      assert.deepEqual((await api('/tracks/1', user.token)).body.phases.map(phase => phase.status), ['passed', 'unlocked', 'locked']);
      const [[attempts]] = await pool.query('SELECT COUNT(*) AS n, MAX(time_taken_seconds) AS seconds FROM quiz_attempts WHERE user_id=?', [user.user.id]);
      assert.equal(attempts.n, 1); assert(attempts.seconds < 60, 'Client-supplied time is not trusted');
      const [[notifications]] = await pool.query("SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND type='milestone'", [user.user.id]);
      assert.equal(notifications.n, 1);
    });
    await check('one-use sessions are owned, phase-bound and expire', async () => {
      const a = await learner(); const b = await learner(); await study(a); await study(b);
      const quiz = await start(a); const choices = await answers(quiz);
      assert.equal((await submit(b, quiz, choices)).status, 404);
      await pool.query('UPDATE quiz_sessions SET expires_at=DATE_SUB(NOW(),INTERVAL 1 SECOND) WHERE id=?', [quiz.session_id]);
      assert.equal((await submit(a, quiz, choices)).status, 409);
    });
    await check('grading uses the assigned snapshot even if the admin edits a question during the quiz', async () => {
      const user = await learner(); await study(user); const quiz = await start(user); const choices = await answers(quiz);
      const id = quiz.questions[0].id;
      const [[original]] = await pool.query('SELECT * FROM quiz_questions WHERE id=?', [id]);
      await pool.query('UPDATE quiz_questions SET correct_index = ? WHERE id=?', [(original.correct_index + 1) % 4, id]);
      try { assert.equal((await submit(user, quiz, choices)).body.percentage, 100); }
      finally { await pool.query('UPDATE quiz_questions SET correct_index=? WHERE id=?', [original.correct_index, id]); }
    });
    await check('retakes preserve completion time and milestones; dashboard averages all attempts', async () => {
      const user = await learner(); await study(user);
      assert.equal((await api('/dashboard', user.token)).body.overall.avgScore, 0);
      let quiz = await start(user);
      const failed = (await submit(user, quiz, await answers(quiz, 4))).body;
      assert.equal(failed.percentage, 60);
      quiz = await start(user);
      assert.equal((await submit(user, quiz, await answers(quiz))).body.percentage, 100);
      const [[first]] = await pool.query('SELECT passed_at FROM phase_progress WHERE user_id=? AND phase_id=1', [user.user.id]);
      const fixed = new Date(first.passed_at.getTime() - 86400000);
      await pool.query('UPDATE phase_progress SET passed_at=? WHERE user_id=? AND phase_id=1', [fixed, user.user.id]);
      quiz = await start(user); assert.equal(quiz.gate.reason, 'already_passed');
      assert.equal((await submit(user, quiz, await answers(quiz))).body.percentage, 100);
      const { overall } = (await api('/dashboard', user.token)).body;
      assert.equal(overall.avgScore, 86.7);
      assert.equal(overall.quizzesPassed, 2);
      const [[after]] = await pool.query('SELECT passed_at FROM phase_progress WHERE user_id=? AND phase_id=1', [user.user.id]);
      assert.equal(after.passed_at.getTime(), fixed.getTime());
      const [[mail]] = await pool.query("SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND type='milestone'", [user.user.id]);
      assert.equal(mail.n, 1);
    });
    await check('saved quiz results reopen with original recommendations and are scoped to the learner and route', async () => {
      const user = await learner(); await study(user);
      const quiz = await start(user);
      const failed = (await submit(user, quiz, await answers(quiz, 4))).body;
      assert.equal(failed.wdm.recommendations.length, 3);
      const path = `/phases/1/attempts/${failed.attempt_id}?trackId=1`;
      const saved = await api(path, user.token);
      assert.equal(saved.status, 200);
      assert.deepEqual(saved.body, failed);
      assert.equal((await api(path, (await learner()).token)).status, 404);
      assert.equal((await api(path.replace('trackId=1', 'trackId=2'), user.token)).status, 404);
      assert.equal((await api(path.replace('/phases/1/', '/phases/2/'), user.token)).status, 404);

      await pool.query('DELETE FROM quiz_result_snapshots WHERE attempt_id=?', [failed.attempt_id]);
      const legacy = await api(path, user.token);
      assert.equal(legacy.status, 200);
      assert.deepEqual(legacy.body, { attempt_id: failed.attempt_id, score: 6, total: 10,
        percentage: 60, passed: false, pass_score: 70, wdm: null });
    });
    await check('both three-phase tracks can still be completed normally', async () => {
      const user = await learner(); await api('/tracks/2/enroll', user.token, {});
      for (const [track, ids] of [[1, [1, 2, 3]], [2, [4, 5, 6]]]) {
        for (const phase of ids) {
          await study(user, phase, track); const quiz = await start(user, phase);
          assert.equal(quiz.questions.length, 10);
          assert.equal(new Set(quiz.questions.map(question => question.id)).size, 10);
          const response = await submit(user, quiz, await answers(quiz));
          assert.equal(response.body.passed, true); assert.equal(response.body.trackComplete, phase === ids[2]);
        }
      }
      const response = await api('/dashboard', user.token);
      assert.equal(response.body.overall.phasesPassed, 6);
      assert(response.body.tracks.every(track => track.progressPct === 100 && track.estimatedCompletion === null));
    });
    await check('hidden completions do not count toward active material; empty content returns an empty list', async () => {
      const user = await learner(); const content = (await api('/tracks/1/phases/1/content', user.token)).body.items;
      for (const item of content.slice(0, 7)) await api(`/tracks/content/${item.id}/complete`, user.token, { completed: true });
      await pool.query('UPDATE content SET active=0 WHERE id=?', [content[0].id]);
      try {
        const gate = (await api('/phases/1/gate', user.token)).body.gate;
        assert.equal(gate.allowed, false); assert.equal(gate.done, 6); assert.equal(gate.total, 7);
        assert.equal((await api('/tracks/1', user.token)).body.phases[0].contentProgress.done, 6);
        assert.equal((await api('/dashboard', user.token)).body.overall.contentDone, 6);
        await pool.query('UPDATE content SET active=0 WHERE phase_id=1');
        const empty = await api('/tracks/1/phases/1/content', user.token);
        assert.equal(empty.status, 200); assert.deepEqual(empty.body.items, []);
        assert.equal((await api('/phases/1/gate', user.token)).body.gate.reason, 'content_unavailable');
      } finally { await pool.query('UPDATE content SET active=1 WHERE phase_id=1'); }
    });
    await check('question banks smaller than quiz_size are rejected', async () => {
      const user = await learner(); await study(user);
      const [bank] = await pool.query('SELECT id FROM quiz_questions WHERE phase_id=1 ORDER BY id');
      await pool.query('UPDATE quiz_questions SET active=0 WHERE id IN (?)', [bank.slice(4).map(row => row.id)]);
      try { assert.equal((await api('/phases/1/quiz', user.token)).status, 409); }
      finally { await pool.query('UPDATE quiz_questions SET active=1 WHERE phase_id=1'); }
    });
    await check('study heartbeat records seconds and explicit completion is retry-safe', async () => {
      const user = await learner();
      assert.equal((await api('/tracks/progress/heartbeat', user.token, { phaseId: 1, seconds: 30 })).status, 200);
      assert.equal((await api('/tracks/progress/heartbeat', user.token, { phaseId: 1, seconds: -10 })).status, 400);
      for (let i=0;i<2;i++) assert.equal((await api('/tracks/content/1/complete', user.token, { completed:true })).body.completed, true);
      const [[row]] = await pool.query('SELECT time_spent_seconds FROM phase_progress WHERE user_id=? AND phase_id=1', [user.user.id]);
      assert.equal(row.time_spent_seconds, 30);
      assert.equal((await api('/tracks/1', user.token)).body.phases[0].contentProgress.done, 1);
    });
    await check('streaks handle yesterday, gaps, empty history and local database dates', async () => {
      assert.deepEqual(calculateStreaks([], '2026-12-03', '2026-12-02'), {currentStreak:0,bestStreak:0,lastActiveDate:null});
      assert.equal(calculateStreaks(['2026-12-02'], '2026-12-03', '2026-12-02').currentStreak, 1);
      assert.equal(calculateStreaks(['2026-12-03','2026-12-02','2026-12-01','2026-11-28'], '2026-12-03', '2026-12-02').currentStreak, 3);
      assert.deepEqual(calculateStreaks(['2026-11-30','2026-11-29'], '2026-12-03', '2026-12-02'), {currentStreak:0,bestStreak:2,lastActiveDate:'2026-11-30'});
      const user=await learner(false);
      await pool.query('DELETE FROM activity_log WHERE user_id=?',[user.user.id]);
      await pool.query("INSERT INTO activity_log (user_id,activity,created_at) VALUES (?,'study',CURDATE()-INTERVAL 1 DAY)",[user.user.id]);
      const streak=await getStreaks(user.user.id);assert.equal(streak.currentStreak,1);assert.equal(streak.bestStreak,1);
    });
    await check('weekly email template and counts work and duplicate reminders are suppressed', async () => {
      await pool.query('UPDATE users SET notify_weekly=0');
      const user=await learner();await study(user);const quiz=await start(user);await submit(user,quiz,await answers(quiz));
      const sunday=new Date();sunday.setDate(sunday.getDate()+((7-sunday.getDay())%7));sunday.setHours(10,0,0,0);
      const errors=[];const original=console.error;console.error=(...args)=>errors.push(args.join(' '));
      try { await runWeeklySummaryIfDue(sunday);await runWeeklySummaryIfDue(sunday); }
      finally {console.error=original;}
      assert.deepEqual(errors,[]);
      const [mail]=await pool.query("SELECT body FROM notifications WHERE user_id=? AND type='weekly'",[user.user.id]);
      assert.equal(mail.length,1);assert.match(mail[0].body,/Phases completed: 1/);assert.match(mail[0].body,/Quizzes passed: 1/);assert(!mail[0].body.includes('undefined'));
      await pool.query('UPDATE users SET last_active_at=DATE_SUB(NOW(),INTERVAL 10 DAY) WHERE id=?',[user.user.id]);
      await runInactivityCheck();await runInactivityCheck();
      const [[reminders]]=await pool.query("SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND type='inactivity'",[user.user.id]);assert.equal(reminders.n,1);
    });
    await check('saved preferences persist; malformed preference values are rejected',async()=>{
      const user=await learner(false);
      const response=await api('/notifications/settings',user.token,{notify_weekly:false},'PUT');assert.equal(response.status,200);
      assert.equal((await api('/auth/me',user.token)).body.user.notify_weekly,false);
      assert.equal((await api('/notifications/settings',user.token,{notify_weekly:'false'},'PUT')).status,400);
    });
    await check('demotion/deletion revoke existing token privileges; admin overview remains functional',async()=>{
      const login=await api('/auth/login',null,{email:'admin@progression.com',password:'Admin@123'});const token=login.body.token;
      const response=await api('/admin/stats',token);assert.equal(response.status,200);assert(Array.isArray(response.body.recentAttempts));assert(Array.isArray(response.body.signupGrowth));
      await pool.query("UPDATE users SET role='learner' WHERE id=?",[login.body.user.id]);
      assert.equal((await api('/admin/stats',token)).status,403);
      await pool.query("UPDATE users SET role='admin' WHERE id=?",[login.body.user.id]);
      const user=await learner(false);await pool.query('DELETE FROM users WHERE id=?',[user.user.id]);assert.equal((await api('/dashboard',user.token)).status,401);
    });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (pool) await pool.end();
    await connection.query(`DROP DATABASE IF EXISTS \`${database}\``);
    const after = await originalCounts();
    await connection.end();
    assert.deepEqual(after, before, 'Original application table counts must be preserved');
    config.db.database = originalDatabase;
    await writeFile(new URL('../../audit/fix-verification.json', import.meta.url), JSON.stringify({ database: 'Disposable MySQL database removed', originalTableCountsPreserved: true, tests: results }, null, 2));
  }
});
