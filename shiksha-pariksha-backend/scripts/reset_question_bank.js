/**
 * Wipes the question bank so it can be re-imported in the new Excel format.
 *
 * Deletes: exams, questions, question_options, import_jobs,
 *          practice_tests, test_questions, test_attempts, attempt_answers,
 *          and subjects not used by any study material.
 * Keeps:   users, study_materials, notifications.
 *
 * Usage: npm run reset:questions -- --yes
 */
const { Pool } = require('pg');
require('dotenv').config();

if (!process.argv.includes('--yes')) {
  console.error('This permanently deletes all questions, exams, tests and attempts.');
  console.error('Re-run with --yes to confirm:  npm run reset:questions -- --yes');
  process.exit(1);
}

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME     || 'shiksha_pariksha',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

async function reset() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const before = await client.query(`
      SELECT (SELECT COUNT(*) FROM exams)::int          AS exams,
             (SELECT COUNT(*) FROM questions)::int      AS questions,
             (SELECT COUNT(*) FROM practice_tests)::int AS tests,
             (SELECT COUNT(*) FROM test_attempts)::int  AS attempts
    `);

    await client.query(`
      TRUNCATE practice_answers, attempt_answers, test_attempts, test_questions, practice_tests,
               question_options, questions, import_jobs, exams
      RESTART IDENTITY
    `);

    const subj = await client.query(`
      DELETE FROM subjects s
       WHERE NOT EXISTS (SELECT 1 FROM study_materials m WHERE m.subject_id = s.id)
    `);

    await client.query('COMMIT');

    const b = before.rows[0];
    console.log('✅ Question bank cleared.');
    console.log(`   Removed ${b.exams} exams, ${b.questions} questions, ${b.tests} tests, ${b.attempts} attempts, ${subj.rowCount} unused subjects.`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('❌ Reset failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

reset();
