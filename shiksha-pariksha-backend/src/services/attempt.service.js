const db = require('../config/db');

class AttemptService {
  /**
   * Start a new test attempt for a user (teacher or student)
   * Prevents duplicate active attempts
   */
  static async startAttempt(testId, userId, { exam = false } = {}) {
    // Check test exists and is published
    const testRes = await db.query(
      `SELECT id, title, duration_mins, total_marks, is_published, expires_at, target_role, is_exam
         FROM practice_tests WHERE id = $1`,
      [testId]
    );

    const test = testRes.rows[0];
    if (!test) {
      const err = new Error('Test not found');
      err.statusCode = 404;
      throw err;
    }
    if (!test.is_published) {
      const err = new Error('This test is not yet published');
      err.statusCode = 403;
      throw err;
    }
    if (test.expires_at && new Date(test.expires_at) < new Date()) {
      const err = new Error('This test has expired');
      err.statusCode = 410;
      throw err;
    }

    // An exam is taken only from the Exam Centre, and a practice test never from there
    if (test.is_exam !== exam) {
      const err = new Error(test.is_exam
        ? 'This is an exam. Open it from the Exam Centre.'
        : 'This test is not an exam. Open it from Practice Tests.');
      err.statusCode = 403;
      throw err;
    }

    // Check for existing in-progress attempt
    const existing = await db.query(
      `SELECT id FROM test_attempts WHERE test_id = $1 AND user_id = $2 AND status = 'in_progress'`,
      [testId, userId]
    );
    if (existing.rowCount > 0) {
      return { attemptId: existing.rows[0].id, resumed: true, test };
    }

    // An exam can be taken once
    if (test.is_exam) {
      const done = await db.query(
        `SELECT 1 FROM test_attempts WHERE test_id = $1 AND user_id = $2 AND status <> 'in_progress' LIMIT 1`,
        [testId, userId]
      );
      if (done.rowCount) {
        const err = new Error('You have already taken this exam.');
        err.statusCode = 409;
        throw err;
      }
    }

    // Create new attempt
    const ins = await db.query(
      `INSERT INTO test_attempts (test_id, user_id, total_marks, status, is_exam)
       VALUES ($1, $2, $3, 'in_progress', $4)
       RETURNING id`,
      [testId, userId, test.total_marks, test.is_exam]
    );

    return { attemptId: ins.rows[0].id, resumed: false, test };
  }

  /**
   * Fetch test questions for an active attempt (never expose is_correct)
   */
  static async getAttemptQuestions(attemptId, userId) {
    const attempt = await this._verifyAttemptOwnership(attemptId, userId);

    const questionsRes = await db.query(
      `SELECT
         q.id,
         q.question_text_en,
         q.question_text_hi,
         q.question_number,
         q.topic,
         s.name AS subject_name,
         tq.marks,
         tq.display_order,
         COALESCE(
           json_agg(
             json_build_object(
               'key', qo.option_key,
               'text_en', qo.option_text_en,
               'text_hi', qo.option_text_hi
             ) ORDER BY qo.option_key
           ), '[]'::json
         ) AS options,
         aa.selected_key
       FROM test_questions tq
       JOIN questions q        ON q.id = tq.question_id
       JOIN question_options qo ON qo.question_id = q.id
  LEFT JOIN subjects s         ON s.id = q.subject_id
  LEFT JOIN attempt_answers aa ON aa.attempt_id = $1 AND aa.question_id = q.id
      WHERE tq.test_id = $2
      GROUP BY q.id, q.question_text_en, q.question_text_hi, q.question_number, q.topic, s.name,
               tq.marks, tq.display_order, aa.selected_key
      ORDER BY tq.display_order NULLS LAST, q.question_number`,
      [attemptId, attempt.test_id]
    );

    const elapsedRes = await db.query(
      `SELECT GREATEST(FLOOR(EXTRACT(EPOCH FROM (NOW() - started_at))), 0)::int AS elapsed
         FROM test_attempts WHERE id = $1`,
      [attemptId]
    );

    return { attempt, elapsedSec: elapsedRes.rows[0].elapsed, questions: questionsRes.rows };
  }

  /**
   * Save/update a single answer during the attempt
   */
  static async saveAnswer(attemptId, userId, questionId, selectedKey, timeSpentSec) {
    await this._verifyActiveAttempt(attemptId, userId);

    // Verify the question belongs to this attempt's test and get correct answer
    const qRes = await db.query(
      `SELECT qo.is_correct
         FROM test_questions tq
         JOIN question_options qo ON qo.question_id = tq.question_id AND qo.option_key = $1
        WHERE tq.question_id = $2
          AND tq.test_id = (SELECT test_id FROM test_attempts WHERE id = $3)`,
      [selectedKey, questionId, attemptId]
    );

    if (!qRes.rowCount) {
      const err = new Error('Question or option does not belong to this test');
      err.statusCode = 400;
      throw err;
    }
    const isCorrect = qRes.rows[0].is_correct;

    await db.query(
      `INSERT INTO attempt_answers (attempt_id, question_id, selected_key, is_correct, time_spent_sec)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (attempt_id, question_id)
       DO UPDATE SET selected_key = EXCLUDED.selected_key,
                     is_correct   = EXCLUDED.is_correct,
                     time_spent_sec = EXCLUDED.time_spent_sec,
                     answered_at  = NOW()`,
      [attemptId, questionId, selectedKey, isCorrect, timeSpentSec || null]
    );

    return { saved: true };
  }

  /**
   * Remove the answer for a question (the learner cleared their choice)
   */
  static async clearAnswer(attemptId, userId, questionId) {
    await this._verifyActiveAttempt(attemptId, userId);
    await db.query(
      'DELETE FROM attempt_answers WHERE attempt_id = $1 AND question_id = $2',
      [attemptId, questionId]
    );
    return { cleared: true };
  }

  /**
   * Submit the attempt — calculate score, mark as submitted
   */
  static async submitAttempt(attemptId, userId, reason = 'manual') {
    const attempt = await this._verifyAttemptOwnership(attemptId, userId);
    if (attempt.status !== 'in_progress') {
      const err = new Error('Attempt already submitted');
      err.statusCode = 400;
      throw err;
    }

    const timeTaken = Math.floor((Date.now() - new Date(attempt.started_at).getTime()) / 1000);
    // Only the first submit counts (an exam can be submitted by the learner and by the server at once)
    const upd = await db.query(
      `UPDATE test_attempts
          SET status = 'submitted', submitted_at = NOW(), time_taken_sec = $1,
              submit_reason = CASE WHEN is_exam THEN $3 END
        WHERE id = $2 AND status = 'in_progress'`,
      [timeTaken, attemptId, ['manual', 'time', 'violations'].includes(reason) ? reason : 'manual']
    );
    if (!upd.rowCount) {
      const err = new Error('Attempt already submitted');
      err.statusCode = 400;
      throw err;
    }
    // Score, including leaving out a subject the teacher did not take (migration 020)
    await db.query('SELECT recalc_attempt_score($1)', [attemptId]);
    const scored = await db.query(
      `SELECT ta.score, ta.percentage::float AS percentage, ta.raw_percentage::float AS raw_percentage,
              ta.counted_marks, s.name AS skipped_subject,
              (SELECT COUNT(*)::int FROM attempt_answers aa
                WHERE aa.attempt_id = ta.id AND aa.selected_key IS NOT NULL) AS answered_count
         FROM test_attempts ta
    LEFT JOIN subjects s ON s.id = ta.skipped_subject_id
        WHERE ta.id = $1`,
      [attemptId]
    );
    const r = scored.rows[0] || {};

    // Return result with correct answers
    const review = await this._reviewRows(attemptId, attempt.test_id);

    return {
      attemptId,
      score: r.score ?? 0,
      totalMarks: attempt.total_marks,
      percentage: r.percentage ?? 0,
      rawPercentage: r.raw_percentage ?? r.percentage ?? 0,
      countedMarks: r.counted_marks ?? attempt.total_marks,
      skippedSubject: r.skipped_subject || null,
      timeTakenSec: timeTaken,
      isExam: attempt.is_exam,
      submitReason: attempt.is_exam ? reason : null,
      violations: attempt.violations || 0,
      answeredCount: r.answered_count ?? 0,
      review,
    };
  }

  /**
   * Review a finished attempt again: questions, the user's answers, correct answers, explanations
   */
  static async getReview(attemptId, userId) {
    const attempt = await this._verifyAttemptOwnership(attemptId, userId);
    if (attempt.status === 'in_progress') {
      const err = new Error('Submit the test to see the review');
      err.statusCode = 409;
      throw err;
    }
    const [test, review, comparison, skipped] = await Promise.all([
      db.query(
        `SELECT pt.title, pt.duration_mins, s.name AS subject_name
           FROM practice_tests pt LEFT JOIN subjects s ON s.id = pt.subject_id
          WHERE pt.id = $1`,
        [attempt.test_id]
      ),
      this._reviewRows(attemptId, attempt.test_id),
      this._comparison(attempt),
      db.query('SELECT name FROM subjects WHERE id = $1', [attempt.skipped_subject_id || 0]),
    ]);
    return {
      attempt: {
        id: attempt.id,
        test_id: attempt.test_id,
        title: test.rows[0]?.title,
        subject_name: test.rows[0]?.subject_name,
        duration_mins: test.rows[0]?.duration_mins,
        score: attempt.score,
        total_marks: attempt.total_marks,
        percentage: attempt.percentage,
        raw_percentage: attempt.raw_percentage ?? attempt.percentage,
        counted_marks: attempt.counted_marks ?? attempt.total_marks,
        skipped_subject: skipped.rows[0]?.name || null,
        time_taken_sec: attempt.time_taken_sec,
        started_at: attempt.started_at,
        submitted_at: attempt.submitted_at,
        status: attempt.status,
      },
      comparison,
      review,
    };
  }

  /**
   * How this attempt compares: rank among everyone's best score on the test,
   * the average and top score, and the learner's previous attempt.
   */
  static async _comparison(attempt) {
    const res = await db.query(
      `WITH best AS (
         SELECT DISTINCT ON (user_id) user_id, percentage
           FROM test_attempts
          WHERE test_id = $1 AND status IN ('submitted','timed_out') AND user_id <> $2
          ORDER BY user_id, percentage DESC
       )
       SELECT
         (SELECT COUNT(*)::int FROM best) + 1                                   AS takers,
         (SELECT COUNT(*)::int FROM best WHERE percentage > $3) + 1             AS rank,
         (SELECT COUNT(*)::int FROM best WHERE percentage < $3)                 AS below,
         (SELECT ROUND(AVG(percentage), 1) FROM (SELECT percentage FROM best UNION ALL SELECT $3::numeric) a) AS average,
         (SELECT GREATEST(MAX(percentage), $3::numeric) FROM best)              AS top,
         (SELECT COUNT(*)::int FROM test_attempts
           WHERE test_id = $1 AND user_id = $2 AND status IN ('submitted','timed_out')
             AND id <= $4)                                              AS attempt_no,
         (SELECT percentage FROM test_attempts
           WHERE test_id = $1 AND user_id = $2 AND status IN ('submitted','timed_out')
             AND id < $4
           ORDER BY id DESC LIMIT 1)                                    AS previous_percentage`,
      [attempt.test_id, attempt.user_id, attempt.percentage || 0, attempt.id]
    );
    const r = res.rows[0];
    const others = r.takers - 1;
    return {
      takers: r.takers,
      rank: r.rank,
      // Share of other learners who scored lower
      percentile: others > 0 ? Math.round((r.below / others) * 100) : null,
      average: r.average === null ? null : Number(r.average),
      top: r.top === null ? null : Number(r.top),
      attempt_no: r.attempt_no,
      previous_percentage: r.previous_percentage === null ? null : Number(r.previous_percentage),
    };
  }

  static async _reviewRows(attemptId, testId) {
    const res = await db.query(
      `SELECT
         q.id AS question_id,
         q.question_text_en,
         q.question_text_hi,
         q.topic,
         q.explanation_en,
         q.explanation_hi,
         s.name AS subject_name,
         aa.selected_key,
         aa.is_correct,
         EXISTS (SELECT 1 FROM question_solutions qs WHERE qs.question_id = q.id) AS has_solution,
         (SELECT option_key FROM question_options WHERE question_id = q.id AND is_correct = true LIMIT 1) AS correct_key,
         (SELECT json_agg(json_build_object('key', o.option_key, 'text_en', o.option_text_en, 'text_hi', o.option_text_hi)
                          ORDER BY o.option_key)
            FROM question_options o WHERE o.question_id = q.id) AS options
       FROM test_questions tq
       JOIN questions q ON q.id = tq.question_id
  LEFT JOIN subjects s ON s.id = q.subject_id
  LEFT JOIN attempt_answers aa ON aa.question_id = q.id AND aa.attempt_id = $1
      WHERE tq.test_id = $2
      ORDER BY tq.display_order NULLS LAST, q.question_number`,
      [attemptId, testId]
    );
    return res.rows;
  }

  /**
   * Get result history for a user
   */
  static async getUserResults(userId, page = 1, limit = 10) {
    page = Math.max(page || 1, 1);
    limit = Math.min(Math.max(limit || 10, 1), 200);
    const offset = (page - 1) * limit;
    const res = await db.query(
      `SELECT
         ta.id, ta.test_id, ta.score, ta.total_marks, ta.percentage,
         ta.raw_percentage, ta.counted_marks,
         (SELECT name FROM subjects WHERE id = ta.skipped_subject_id) AS skipped_subject,
         ta.time_taken_sec, ta.submitted_at, ta.status,
         pt.title, pt.duration_mins,
         s.name AS subject_name,
         (SELECT COUNT(*)::int FROM test_questions tq WHERE tq.test_id = ta.test_id) AS question_count,
         (SELECT COUNT(*)::int FROM attempt_answers aa WHERE aa.attempt_id = ta.id AND aa.is_correct) AS correct_count,
         (SELECT COUNT(*)::int FROM attempt_answers aa
           WHERE aa.attempt_id = ta.id AND aa.selected_key IS NOT NULL AND NOT aa.is_correct) AS wrong_count,
         (SELECT COUNT(*)::int FROM test_attempts p
           WHERE p.test_id = ta.test_id AND p.user_id = ta.user_id
             AND p.status IN ('submitted','timed_out') AND p.started_at <= ta.started_at) AS attempt_no
       FROM test_attempts ta
       JOIN practice_tests pt ON pt.id = ta.test_id
  LEFT JOIN subjects s         ON s.id = pt.subject_id
      WHERE ta.user_id = $1 AND ta.status IN ('submitted','timed_out')
      ORDER BY ta.submitted_at DESC
      LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    const countRes = await db.query(
      `SELECT COUNT(*) FROM test_attempts WHERE user_id = $1 AND status IN ('submitted','timed_out')`,
      [userId]
    );

    return {
      results: res.rows,
      pagination: {
        page, limit,
        total: parseInt(countRes.rows[0].count, 10),
        pages: Math.ceil(parseInt(countRes.rows[0].count, 10) / limit),
      },
    };
  }

  static async _verifyActiveAttempt(attemptId, userId) {
    const attempt = await this._verifyAttemptOwnership(attemptId, userId);
    if (attempt.status !== 'in_progress') {
      const err = new Error('Attempt already submitted');
      err.statusCode = 409;
      throw err;
    }
    // Enforce the time limit on the server (with a short grace period for slow networks)
    const late = await db.query(
      `SELECT NOW() > ta.started_at + make_interval(mins => COALESCE(pt.duration_mins, 30), secs => 60) AS over
         FROM test_attempts ta
         JOIN practice_tests pt ON pt.id = ta.test_id
        WHERE ta.id = $1`,
      [attemptId]
    );
    if (late.rows[0]?.over) {
      const err = new Error('Time is over for this test');
      err.statusCode = 403;
      throw err;
    }
    return attempt;
  }

  static async _verifyAttemptOwnership(attemptId, userId) {
    const res = await db.query(
      `SELECT * FROM test_attempts WHERE id = $1 AND user_id = $2`,
      [attemptId, userId]
    );
    if (!res.rows[0]) {
      const err = new Error('Attempt not found or access denied');
      err.statusCode = 404;
      throw err;
    }
    return res.rows[0];
  }
}

module.exports = AttemptService;
