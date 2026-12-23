/**
 * Checks the dashboard numbers against a tiny data set worked out by hand, and that repeated
 * requests share one run.
 *
 *   createdb shiksha_test && DB_NAME=shiksha_test DB_PASSWORD=... node migrations/run_migrations.js
 *   DB_NAME=shiksha_test DB_PASSWORD=... node scripts/verify_analytics.js
 *
 * Wipes users, questions, tests and attempts, so it only runs on a DB whose name has "test".
 */
const assert = require('assert');

if (!/test/i.test(process.env.DB_NAME || '')) throw new Error('Set DB_NAME to a scratch database with "test" in its name');

const db = require('../src/config/db');
const Analytics = require('../src/services/analytics.service');

async function seed() {
  await db.query('TRUNCATE users, exams, subjects, questions, practice_tests, login_events, practice_answers RESTART IDENTITY CASCADE');
  await db.query(`INSERT INTO subjects (name) VALUES ('Hindi'), ('Maths')`);
  await db.query(`INSERT INTO questions (subject_id, topic, question_text_en)
                  SELECT CASE WHEN g <= 2 THEN 1 ELSE 2 END, CASE WHEN g <= 2 THEN 'Grammar' ELSE 'Algebra' END, 'Q' || g FROM generate_series(1, 4) g`);
  await db.query(`INSERT INTO question_options (question_id, option_key, option_text_en, is_correct)
                  SELECT q.id, k, k, k = 'A' FROM questions q, unnest(ARRAY['A','B','C','D']) k`);
  // 1-3 teachers in district 5, 4 teacher in district 7, 5 officer (never counted)
  await db.query(`INSERT INTO users (full_name, sso_sub, password_hash, role, district_cd, udise_code)
                  SELECT 'U' || g, 's' || g, 'x', CASE WHEN g = 5 THEN 'district' ELSE 'teacher' END,
                         CASE WHEN g = 4 THEN '7' ELSE '5' END, CASE WHEN g = 1 THEN '111111' ELSE '222222' END
                    FROM generate_series(1, 5) g`);
  await db.query(`INSERT INTO practice_tests (title, total_marks, is_published) VALUES ('Paper', 4, true)`);
  await db.query('INSERT INTO test_questions (test_id, question_id) SELECT 1, id FROM questions');
  // Users 1, 2, 4 submitted now; 3 is still writing; 1 also submitted 40 days ago (the period before)
  await db.query(`INSERT INTO test_attempts (test_id, user_id, started_at, submitted_at, percentage, time_taken_sec, status) VALUES
    (1, 1, NOW(), NOW(), 80, 600, 'submitted'), (1, 2, NOW(), NOW(), 20, 1200, 'timed_out'), (1, 4, NOW(), NOW(), 50, 600, 'submitted'),
    (1, 3, NOW(), NULL, NULL, NULL, 'in_progress'),
    (1, 1, NOW() - interval '40 days', NOW() - interval '40 days', 10, 60, 'submitted')`);
  // Question 1 right for everyone, 2 left blank by user 2, 3 and 4 answered B (wrong)
  await db.query(`INSERT INTO attempt_answers (attempt_id, question_id, selected_key, is_correct)
                  SELECT a, q, CASE WHEN a = 2 AND q = 2 THEN NULL WHEN q <= 2 THEN 'A' ELSE 'B' END,
                         CASE WHEN a = 2 AND q = 2 THEN NULL ELSE q <= 2 END
                    FROM generate_series(1, 5) a, generate_series(1, 4) q`);
  await db.query(`INSERT INTO login_events (user_id, role) VALUES (1, 'teacher'), (1, 'teacher'), (4, 'teacher'), (5, 'district')`);
}

async function main() {
  await seed();

  const all = await Analytics.overview({});
  const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
  assert.deepStrictEqual(
    pick(all.summary, ['registered', 'activeUsers', 'prevActiveUsers', 'logins', 'submitted', 'prevSubmitted', 'timedOut', 'inProgress', 'takers', 'avgScore', 'passRate']),
    { registered: 4, activeUsers: 4, prevActiveUsers: 1, logins: 3, submitted: 3, prevSubmitted: 1, timedOut: 1, inProgress: 1, takers: 3, avgScore: 50, passRate: 66.7 });
  assert.deepStrictEqual(all.subjects, [
    { subject: 'Maths', answered: 6, correct: 0, learners: 3, accuracy: 0 },
    { subject: 'Hindi', answered: 5, correct: 5, learners: 3, accuracy: 100 },
  ]);
  assert.deepStrictEqual(all.weakTopics.map((t) => [t.topic, t.answered]), [['Algebra', 6], ['Grammar', 5]]);
  assert.deepStrictEqual(all.hardest.map((q) => [q.question_id, q.correct_key, q.common_wrong]), [['3', 'A', 'B'], ['4', 'A', 'B'], ['1', 'A', null]]);
  assert.deepStrictEqual(all.schools.map((x) => [x.udise_code, x.teachers, x.submitted, x.avg_score]), [['222222', 3, 2, 35], ['111111', 1, 1, 80]]);
  assert.strictEqual(all.series.reduce((a, d) => a + d.submitted, 0), 3);

  // One district sees only its own people, also when the state's numbers are already kept
  const d5 = await Analytics.overview({ district: '5' });
  assert.deepStrictEqual(pick(d5.summary, ['registered', 'submitted', 'takers']), { registered: 3, submitted: 2, takers: 2 });

  // TV mode asks for some parts only: the same numbers, and the rest is left empty
  const some = await Analytics.overview({ parts: 'subjects,series' });
  assert.deepStrictEqual([some.series, some.subjects, some.tests, some.options.tests], [all.series, all.subjects, [], []]);

  // Two requests at the same time, and one right after, share a single run
  const real = db.reportQuery;
  let runs = 0;
  db.reportQuery = (...a) => { runs += 1; return real(...a); };
  const [a, b] = await Promise.all([Analytics.overview({ role: 'teacher' }), Analytics.overview({ role: 'teacher' })]);
  const once = runs;
  assert.strictEqual(a, b);
  await Analytics.overview({ role: 'teacher' });
  assert.strictEqual(runs, once);

  // A failed run is not kept
  db.reportQuery = () => Promise.reject(new Error('down'));
  await assert.rejects(Analytics.overview({ role: 'parent' }), /down/);
  db.reportQuery = real;
  assert.strictEqual((await Analytics.overview({ role: 'parent' })).summary.registered, 0);

  console.log('Analytics checks passed');
}

main().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
