import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from './db.js';
import { finalizeCurriculum } from './curriculum.js';

export async function migrate(connection = pool) {
  for (const file of ['001_quiz_sessions.sql', '002_quiz_result_snapshots.sql']) {
    const sql = await readFile(new URL('../../database/migrations/' + file, import.meta.url), 'utf8');
    await connection.query(sql);
  }
  await finalizeCurriculum(connection);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await migrate();
    console.log('Database migration complete. Existing data preserved.');
  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
