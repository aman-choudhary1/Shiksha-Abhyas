const db = require('../config/db');

/* Written questions: the student writes on paper, compares with the model answer and marks it. */

// A student only ever sees their own class. $1 is the user id.
const MY_CLASS = 'w.class_level = COALESCE((SELECT class_level FROM student_profiles WHERE user_id = $1), 10)';

function fail(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const toId = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

class WrittenService {
  /** Every written question of the student's class, with their latest marks */
  static async list(userId) {
    const res = await db.query(
      `SELECT w.id, w.subject_id, s.name AS subject, w.source, w.code, w.marks, w.topic,
              w.text_en, w.text_hi, a.marks_awarded
         FROM written_questions w
         JOIN subjects s ON s.id = w.subject_id
    LEFT JOIN LATERAL (
           SELECT marks_awarded FROM written_attempts
            WHERE user_id = $1 AND question_id = w.id
            ORDER BY created_at DESC, id DESC LIMIT 1
         ) a ON true
        WHERE ${MY_CLASS}
        ORDER BY s.name, w.source, w.id`,
      [userId]
    );
    return {
      questions: res.rows.map((r) => ({
        ...r,
        id: Number(r.id),
        subject_id: Number(r.subject_id),
        marks_awarded: r.marks_awarded === null ? null : Number(r.marks_awarded),
      })),
    };
  }

  /** One question with its hints, model answer and marking points */
  static async get(userId, questionId) {
    const id = toId(questionId);
    if (!id) throw fail('Question not found', 404);
    const res = await db.query(
      `SELECT w.id, s.name AS subject, w.source, w.code, w.marks, w.topic, w.text_en, w.text_hi,
              w.table_data, w.hints, w.answer, w.points, w.verified
         FROM written_questions w
         JOIN subjects s ON s.id = w.subject_id
        WHERE w.id = $2 AND ${MY_CLASS}`,
      [userId, id]
    );
    if (!res.rows[0]) throw fail('Question not found', 404);
    return { ...res.rows[0], id };
  }

  /** Save the student's own marking. The marks are worked out here, not taken from the browser. */
  static async mark(userId, questionId, ticked) {
    const question = await WrittenService.get(userId, questionId);
    const valid = Array.isArray(ticked)
      && ticked.every((i) => Number.isInteger(i) && i >= 0 && i < question.points.length)
      && new Set(ticked).size === ticked.length;
    if (!valid) throw fail('ticked must list marking points of this question', 400);

    const awarded = ticked.reduce((sum, i) => sum + question.points[i].marks, 0);
    await db.query(
      'INSERT INTO written_attempts (user_id, question_id, ticked, marks_awarded) VALUES ($1, $2, $3, $4)',
      [userId, question.id, JSON.stringify(ticked), awarded]
    );
    return { marks_awarded: awarded, marks: question.marks };
  }
}

module.exports = WrittenService;
