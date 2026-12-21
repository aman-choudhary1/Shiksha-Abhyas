const db = require('../config/db');

const MAX_QUESTIONS = 50;

/*
 * "Wrong" means the most recent answer the user gave to a question was wrong,
 * whether in a submitted test or in practice. Answering it correctly later
 * removes it from the list. $1 is always the user id.
 */
const WRONG_CTE = `
  history AS (
    SELECT aa.question_id, aa.selected_key, aa.is_correct, aa.answered_at
      FROM attempt_answers aa
      JOIN test_attempts ta ON ta.id = aa.attempt_id
     WHERE ta.user_id = $1 AND ta.status <> 'in_progress'
    UNION ALL
    SELECT question_id, selected_key, is_correct, answered_at
      FROM practice_answers
     WHERE user_id = $1
  ),
  latest AS (
    SELECT DISTINCT ON (question_id) question_id, selected_key, is_correct, answered_at
      FROM history
     ORDER BY question_id, answered_at DESC
  )`;

// Answers must not be revealed for a test the user is taking right now
const NOT_IN_RUNNING_TEST = `
  NOT EXISTS (
    SELECT 1
      FROM test_attempts ta
      JOIN practice_tests pt ON pt.id = ta.test_id
      JOIN test_questions tq ON tq.test_id = ta.test_id
     WHERE ta.user_id = $1
       AND ta.status = 'in_progress'
       AND NOW() <= ta.started_at + make_interval(mins => COALESCE(pt.duration_mins, 30), secs => 60)
       AND tq.question_id = q.id
  )`;

/*
 * Teachers practise the exam bank (no class); a student sees only their own class.
 * $1 is the user id. The role comes from the verified login, never from the request.
 */
const audience = (role) => (role === 'student'
  ? `q.class_level = COALESCE((SELECT class_level FROM student_profiles WHERE user_id = $1), 10)`
  : 'q.class_level IS NULL');

function fail(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const toId = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

class PracticeService {
  /** Subjects with their topics, question counts and the user's wrong questions */
  static async getOverview(userId, role) {
    const res = await db.query(
      `WITH ${WRONG_CTE}
       SELECT s.id AS subject_id, s.name AS subject, q.topic,
              COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE l.is_correct = false)::int AS wrong,
              COUNT(l.question_id)::int AS attempted
         FROM questions q
         JOIN subjects s ON s.id = q.subject_id
    LEFT JOIN latest l   ON l.question_id = q.id
        WHERE ${audience(role)}
        GROUP BY s.id, s.name, q.topic
        ORDER BY s.name, q.topic NULLS LAST`,
      [userId]
    );

    const subjects = new Map();
    for (const row of res.rows) {
      if (!subjects.has(row.subject_id)) {
        subjects.set(row.subject_id, {
          subject_id: Number(row.subject_id), subject: row.subject,
          total: 0, attempted: 0, wrong: 0, topics: [],
        });
      }
      const s = subjects.get(row.subject_id);
      s.total += row.total;
      s.attempted += row.attempted;
      s.wrong += row.wrong;
      if (row.topic) s.topics.push({ topic: row.topic, total: row.total, attempted: row.attempted, wrong: row.wrong });
    }

    const list = [...subjects.values()];
    return { subjects: list, wrongTotal: list.reduce((sum, s) => sum + s.wrong, 0) };
  }

  /** A set of practice questions, without the answers */
  static async getQuestions(userId, role, { mode = 'topic', subject_id: subjectId, topic, limit = 10 } = {}) {
    if (!['topic', 'wrong'].includes(mode)) throw fail('mode must be "topic" or "wrong"', 400);
    const subject = toId(subjectId);
    if (mode === 'topic' && !subject) throw fail('subject_id is required', 400);

    const params = [userId];
    const where = [NOT_IN_RUNNING_TEST, audience(role)];
    if (mode === 'wrong') where.push('l.is_correct = false');
    if (subject) { params.push(subject); where.push(`q.subject_id = $${params.length}`); }
    if (topic) { params.push(String(topic)); where.push(`q.topic = $${params.length}`); }
    params.push(Math.min(Math.max(parseInt(limit, 10) || 10, 1), MAX_QUESTIONS));

    // Topic practice prefers questions the user has not answered yet
    const order = mode === 'wrong' ? 'l.answered_at DESC' : '(l.question_id IS NOT NULL), random()';

    const res = await db.query(
      `WITH ${WRONG_CTE}
       SELECT q.id, q.question_text_en, q.question_text_hi, q.question_number, q.topic,
              s.name AS subject_name,
              EXISTS (SELECT 1 FROM question_solutions qs WHERE qs.question_id = q.id) AS has_solution,
              (SELECT json_agg(json_build_object('key', o.option_key, 'text_en', o.option_text_en, 'text_hi', o.option_text_hi)
                               ORDER BY o.option_key)
                 FROM question_options o WHERE o.question_id = q.id) AS options
         FROM questions q
         JOIN subjects s ON s.id = q.subject_id
    LEFT JOIN latest l   ON l.question_id = q.id
        WHERE ${where.join(' AND ')}
        ORDER BY ${order}
        LIMIT $${params.length}`,
      params
    );
    return { mode, questions: res.rows };
  }

  /** Every question whose latest answer was wrong, newest first, ready to be reviewed */
  static async getMistakes(userId, role) {
    const res = await db.query(
      `WITH ${WRONG_CTE}
       SELECT q.id AS question_id, q.question_text_en, q.question_text_hi, q.topic,
              q.explanation_en, q.explanation_hi, s.name AS subject_name,
              l.selected_key, l.is_correct,
              EXISTS (SELECT 1 FROM question_solutions qs WHERE qs.question_id = q.id) AS has_solution,
              (SELECT option_key FROM question_options WHERE question_id = q.id AND is_correct LIMIT 1) AS correct_key,
              (SELECT json_agg(json_build_object('key', o.option_key, 'text_en', o.option_text_en, 'text_hi', o.option_text_hi)
                               ORDER BY o.option_key)
                 FROM question_options o WHERE o.question_id = q.id) AS options
         FROM latest l
         JOIN questions q ON q.id = l.question_id
         JOIN subjects s ON s.id = q.subject_id
        WHERE l.is_correct = false AND ${audience(role)} AND ${NOT_IN_RUNNING_TEST}
        ORDER BY l.answered_at DESC
        LIMIT 200`,
      [userId]
    );
    return { questions: res.rows };
  }

  /** Check one practice answer, remember it, and explain the correct one */
  static async checkAnswer(userId, role, questionId, selectedKey) {
    const id = toId(questionId);
    const key = String(selectedKey || '').toUpperCase();
    if (!id || !['A', 'B', 'C', 'D'].includes(key)) throw fail('question_id and selected_key (A-D) are required', 400);

    const res = await db.query(
      `SELECT q.explanation_en, q.explanation_hi,
              (SELECT option_key FROM question_options WHERE question_id = q.id AND is_correct LIMIT 1) AS correct_key,
              ${NOT_IN_RUNNING_TEST} AS allowed
         FROM questions q
        WHERE q.id = $2 AND ${audience(role)}`,
      [userId, id]
    );
    const q = res.rows[0];
    if (!q) throw fail('Question not found', 404);
    if (!q.allowed) throw fail('This question is part of a test you are taking now', 403);

    const isCorrect = q.correct_key === key;
    await db.query(
      'INSERT INTO practice_answers (user_id, question_id, selected_key, is_correct) VALUES ($1, $2, $3, $4)',
      [userId, id, key, isCorrect]
    );

    return {
      is_correct: isCorrect,
      correct_key: q.correct_key,
      explanation_en: q.explanation_en,
      explanation_hi: q.explanation_hi,
    };
  }

  /** Hints and worked steps for one question, never for a test that is running */
  static async getSolution(userId, role, questionId) {
    const id = toId(questionId);
    if (!id) throw fail('Question not found', 404);
    const res = await db.query(
      `SELECT qs.hints, qs.steps, qs.verified, ${NOT_IN_RUNNING_TEST} AS allowed
         FROM questions q
         JOIN question_solutions qs ON qs.question_id = q.id
        WHERE q.id = $2 AND ${audience(role)}`,
      [userId, id]
    );
    const row = res.rows[0];
    if (!row) throw fail('No solution has been added for this question yet', 404);
    if (!row.allowed) throw fail('This question is part of a test you are taking now', 403);
    return { hints: row.hints, steps: row.steps, verified: row.verified };
  }
}

module.exports = PracticeService;
