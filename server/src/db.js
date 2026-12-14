import mysql from 'mysql2/promise';
import { config } from './config.js';

/**
 * Shared MySQL connection pool.
 * One pool for the whole app; every route uses `pool.query(sql, params)`
 * with ? placeholders (prevents SQL injection).
 */
export const pool = mysql.createPool(config.db);

/** Convenience: run a query and return only the rows. */
export async function q(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/** Convenience: run a write query and return the result metadata. */
export async function exec(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result;
}

/** Keep a learner action and its progress updates atomic. */
export async function transaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const query = async (sql, params = []) => (await connection.query(sql, params))[0];
    const result = await work(query);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
