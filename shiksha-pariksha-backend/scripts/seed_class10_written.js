/**
 * Loads Class 10 written questions from data/class10_written_2026.json (kept out of git).
 * Safe to run again: existing questions are updated, students' marks are kept.
 *   npm run seed:written
 */
const fs = require('fs');
const path = require('path');
const db = require('../src/config/db');

const FILE = path.join(__dirname, '..', 'data', path.basename(process.argv[2] || 'class10_written_2026.json'));

async function run() {
  if (!fs.existsSync(FILE)) throw new Error(`Question file not found: ${FILE}`);
  const { source, questions } = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const subjects = new Map();
    for (const q of questions) {
      if (!subjects.has(q.subject)) {
        const s = await client.query(
          'INSERT INTO subjects (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id',
          [q.subject]
        );
        subjects.set(q.subject, s.rows[0].id);
      }
      await client.query(
        `INSERT INTO written_questions (class_level, subject_id, source, code, marks, topic,
                                        text_en, text_hi, table_data, hints, answer, points)
         VALUES (10,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (subject_id, source, code) DO UPDATE SET
           marks = EXCLUDED.marks, topic = EXCLUDED.topic, text_en = EXCLUDED.text_en,
           text_hi = EXCLUDED.text_hi, table_data = EXCLUDED.table_data, hints = EXCLUDED.hints,
           answer = EXCLUDED.answer, points = EXCLUDED.points, updated_at = NOW()`,
        [subjects.get(q.subject), source, q.code, q.marks, q.topic, q.question.en, q.question.hi,
          q.table ? JSON.stringify(q.table) : null,
          JSON.stringify(q.hints), JSON.stringify(q.answer), JSON.stringify(q.points)]
      );
    }
    await client.query('COMMIT');
    console.log(`Loaded ${questions.length} written questions from "${source}".`);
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
