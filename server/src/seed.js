/**
 * Seed runner — applies database/schema.sql and database/seed.sql.
 * Used automatically on server start when the DB is empty, and manually
 * via `npm run seed` (rebuilds everything: drops and recreates all tables).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config } from './config.js';
import { migrate } from './migrate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(__dirname, '../../database');

async function main() {
  // Connect to the server (no database yet) so the schema can create it.
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true
  });

  console.log('▶ Applying database/schema.sql …');
  const schema = readFileSync(path.join(dbDir, 'schema.sql'), 'utf8');
  await conn.query(schema);

  console.log('▶ Applying database/seed.sql …');
  const seed = readFileSync(path.join(dbDir, 'seed.sql'), 'utf8');
  await conn.query(seed);
  await migrate(conn);

  const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM quiz_questions');
  const [[{ c }]] = await conn.query('SELECT COUNT(*) AS c FROM content');
  console.log(`✔ Database ready: ${c} content items, ${n} quiz questions, admin + demo learner accounts created.`);
  await conn.end();
}

main().catch((err) => {
  console.error('✖ Seeding failed:', err.message);
  process.exit(1);
});
