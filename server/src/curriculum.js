import { newQuestions, questionCorrections } from '../../database/curriculum-questions.mjs';
import { newResources, replacements } from '../../database/curriculum-resources.mjs';

export async function finalizeCurriculum(database) {
  await database.query(`CREATE TABLE IF NOT EXISTS curriculum_updates (
    name VARCHAR(80) PRIMARY KEY
  ) ENGINE=InnoDB`);
  const connection = database.getConnection ? await database.getConnection() : database;
  try {
    await connection.beginTransaction();
    const [marker] = await connection.query(
      'INSERT IGNORE INTO curriculum_updates (name) VALUES (?)', ['fyp-presentation-curriculum']);
    if (marker.affectedRows) {
      for (const [phase, oldUrl, url, title, source] of replacements) {
        await connection.query(
          'UPDATE content SET title=?, source=COALESCE(?, source), url=? WHERE phase_id=? AND url=?',
          [title, source, url, phase, oldUrl]);
      }
      for (const [phase, title, source, url, type, topic, depth] of newResources) {
        const [[{ last }]] = await connection.query(
          'SELECT COALESCE(MAX(sort_order), 0) AS last FROM content WHERE phase_id=?', [phase]);
        await connection.query(
          'INSERT INTO content (phase_id,title,source,url,resource_type,topic,depth,sort_order) VALUES (?,?,?,?,?,?,?,?)',
          [phase, title, source, url, type, topic, depth, last + 1]);
      }
      for (const [phase, previous, prompt, a, b, c, d, correct, topic] of questionCorrections) {
        const [result] = await connection.query(
          `UPDATE quiz_questions SET question_text=?, option_a=?, option_b=?, option_c=?, option_d=?, correct_index=?, topic=?
           WHERE phase_id=? AND question_text=?`, [prompt, a, b, c, d, correct, topic, phase, previous]);
        if (result.affectedRows !== 1) throw new Error(`Expected one existing question to revise in phase ${phase}: ${previous}`);
      }
      await connection.query(
        `INSERT INTO quiz_questions (phase_id,topic,question_text,option_a,option_b,option_c,option_d,correct_index) VALUES ?`,
        [newQuestions]);
      const [banks] = await connection.query(
        `SELECT phase_id, COUNT(*) AS size FROM quiz_questions WHERE active=1 AND phase_id BETWEEN 1 AND 6 GROUP BY phase_id`);
      if (banks.length !== 6 || banks.some(bank => bank.size !== 30)) {
        throw new Error('Curriculum upgrade needs exactly 30 active questions in each of the six existing phases.');
      }
      const [unmatched] = await connection.query(`
        SELECT DISTINCT q.phase_id, q.topic FROM quiz_questions q
        WHERE q.active=1 AND q.phase_id BETWEEN 1 AND 6 AND NOT EXISTS (
          SELECT 1 FROM content c WHERE c.active=1 AND c.phase_id=q.phase_id AND c.topic=q.topic
        )`);
      if (unmatched.length) throw new Error('Missing curriculum resources for ' + JSON.stringify(unmatched));
      await connection.query('UPDATE phases SET quiz_size=10, pass_score=70 WHERE id BETWEEN 1 AND 6');
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    if (connection !== database) connection.release();
  }
}
