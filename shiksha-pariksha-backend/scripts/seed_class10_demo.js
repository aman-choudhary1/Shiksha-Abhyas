/**
 * Loads Class 10 questions with hints and worked steps from a JSON file in data/
 * (kept out of git, like all question data). Safe to run twice.
 *   npm run seed:class10                      CGBSE model paper 2026-27
 *   npm run seed:class10 -- class10_demo.json  practice demo questions
 */
const fs = require('fs');
const path = require('path');
const db = require('../src/config/db');

const FILE = path.join(__dirname, '..', 'data', path.basename(process.argv[2] || 'class10_cgbse_2026.json'));

async function run() {
  if (!fs.existsSync(FILE)) throw new Error(`Question file not found: ${FILE}`);
  const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const questions = Array.isArray(data) ? data : data.questions;
  const EXAM = data.exam || 'Class 10 Demo';
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const found = await client.query('SELECT 1 FROM exams WHERE name = $1', [EXAM]);
    if (found.rowCount) {
      console.log(`"${EXAM}" is already loaded. Nothing changed.`);
      await client.query('ROLLBACK');
      return;
    }
    const exam = await client.query('INSERT INTO exams (name, year) VALUES ($1, 2026) RETURNING id', [EXAM]);
    const subjects = new Map();
    let number = 0;
    for (const q of questions) {
      if (!subjects.has(q.subject)) {
        const s = await client.query(
          'INSERT INTO subjects (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id',
          [q.subject]
        );
        subjects.set(q.subject, s.rows[0].id);
      }
      number += 1;
      const r = await client.query(
        `INSERT INTO questions (exam_id, subject_id, question_number, question_text_en, question_text_hi,
                                topic, explanation_en, explanation_hi, class_level)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,10) RETURNING id`,
        [exam.rows[0].id, subjects.get(q.subject), number, q.question.en, q.question.hi,
          q.topic, q.explanation.en, q.explanation.hi]
      );
      const id = r.rows[0].id;
      for (const [i, o] of q.options.entries()) {
        const key = 'ABCD'[i];
        await client.query(
          `INSERT INTO question_options (question_id, option_key, option_text_en, option_text_hi, is_correct)
           VALUES ($1,$2,$3,$4,$5)`,
          [id, key, o.en, o.hi, key === q.correct]
        );
      }
      await client.query(
        'INSERT INTO question_solutions (question_id, hints, steps) VALUES ($1,$2,$3)',
        [id, JSON.stringify(q.hints), JSON.stringify(q.steps)]
      );
    }
    await client.query('COMMIT');
    console.log(`Loaded ${number} questions from "${EXAM}".`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => { console.error(err.message); process.exit(1); });
