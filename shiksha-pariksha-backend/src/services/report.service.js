const db = require('../config/db');

const ISSUE_TYPES = ['wrong_answer', 'question_error', 'option_error', 'translation', 'other'];
const KEYS = ['A', 'B', 'C', 'D'];
const MAX_PER_DAY = 60;

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const clean = (value, max) => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text ? text.slice(0, max) : null;
};

/**
 * Learners report a mistake in a question; admins review the reports,
 * correct the question and, when the answer key changes, re-score past attempts.
 */
class ReportService {
  // ── Learner ─────────────────────────────────────────────────
  static async create(userId, body = {}) {
    const questionId = parseInt(body.question_id, 10);
    const issueType = String(body.issue_type || '');
    const suggestedKey = body.suggested_key ? String(body.suggested_key).toUpperCase() : null;
    const comment = clean(body.comment, 1000);
    const attemptId = parseInt(body.attempt_id, 10) || null;

    if (!questionId) throw fail('question_id is required');
    if (!ISSUE_TYPES.includes(issueType)) throw fail('Choose what is wrong with the question');
    if (suggestedKey && !KEYS.includes(suggestedKey)) throw fail('Suggested answer must be A, B, C or D');
    if (issueType === 'wrong_answer' && !suggestedKey && !comment) throw fail('Choose the correct option or write a comment');
    if (issueType !== 'wrong_answer' && !comment) throw fail('Please describe the mistake in a few words');

    const q = await db.query('SELECT id FROM questions WHERE id = $1', [questionId]);
    if (!q.rowCount) throw fail('Question not found', 404);

    const recent = await db.query(
      `SELECT COUNT(*)::int AS n FROM question_reports WHERE user_id = $1 AND updated_at > NOW() - INTERVAL '1 day'`,
      [userId]
    );
    if (recent.rows[0].n >= MAX_PER_DAY) throw fail('You have sent many reports today. Please try again tomorrow.', 429);

    // Keep the attempt only when it belongs to this learner
    let attempt = null;
    if (attemptId) {
      const a = await db.query('SELECT id FROM test_attempts WHERE id = $1 AND user_id = $2', [attemptId, userId]);
      attempt = a.rows[0]?.id || null;
    }

    const res = await db.query(
      `INSERT INTO question_reports (question_id, user_id, attempt_id, issue_type, suggested_key, comment)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (question_id, user_id) WHERE status = 'open'
       DO UPDATE SET issue_type = EXCLUDED.issue_type,
                     suggested_key = EXCLUDED.suggested_key,
                     comment = EXCLUDED.comment,
                     attempt_id = COALESCE(EXCLUDED.attempt_id, question_reports.attempt_id),
                     updated_at = NOW()
       RETURNING id, question_id, issue_type, suggested_key, comment, status, admin_note, created_at, updated_at`,
      [questionId, userId, attempt, issueType, suggestedKey, comment]
    );
    return res.rows[0];
  }

  /** The learner's reports, newest first (one row per question: the latest report) */
  static async listMine(userId) {
    const res = await db.query(
      `SELECT DISTINCT ON (r.question_id)
              r.id, r.question_id, r.issue_type, r.suggested_key, r.comment, r.status,
              r.admin_note, r.created_at, r.updated_at, r.resolved_at,
              q.question_text_en, q.question_text_hi, q.question_number,
              s.name AS subject_name
         FROM question_reports r
         JOIN questions q ON q.id = r.question_id
    LEFT JOIN subjects s ON s.id = q.subject_id
        WHERE r.user_id = $1
        ORDER BY r.question_id, r.updated_at DESC`,
      [userId]
    );
    return res.rows.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  }

  // ── Admin ───────────────────────────────────────────────────
  static async summary() {
    const res = await db.query(
      `SELECT COUNT(*) FILTER (WHERE status = 'open')::int AS open_reports,
              COUNT(DISTINCT question_id) FILTER (WHERE status = 'open')::int AS open_questions,
              COUNT(*) FILTER (WHERE status = 'fixed')::int AS fixed,
              COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected
         FROM question_reports`
    );
    return res.rows[0];
  }

  /** Reports grouped by question, the most reported first */
  static async listForAdmin({ status = 'open', search = '', page = 1, limit = 20 } = {}) {
    const statuses = ['open', 'fixed', 'rejected'];
    const params = [];
    const where = [];
    if (statuses.includes(status)) { params.push(status); where.push(`r.status = $${params.length}`); }
    if (search) {
      params.push(`%${search}%`);
      where.push(`(q.question_text_en ILIKE $${params.length} OR q.question_text_hi ILIKE $${params.length} OR r.comment ILIKE $${params.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pageNo = Math.max(parseInt(page, 10) || 1, 1);
    const size = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 50);

    const groups = await db.query(
      `SELECT r.question_id, COUNT(*)::int AS report_count, MAX(r.updated_at) AS last_reported,
              COUNT(*) OVER()::int AS total_groups
         FROM question_reports r
         JOIN questions q ON q.id = r.question_id
        ${whereSql}
        GROUP BY r.question_id
        ORDER BY COUNT(*) DESC, MAX(r.updated_at) DESC
        LIMIT ${size} OFFSET ${(pageNo - 1) * size}`,
      params
    );
    const ids = groups.rows.map((g) => g.question_id);
    if (!ids.length) return { questions: [], pagination: { page: pageNo, limit: size, total: 0 } };

    const [questions, reports, usage] = await Promise.all([
      db.query(
        `SELECT q.id, q.question_number, q.question_text_en, q.question_text_hi, q.topic,
                q.explanation_en, q.explanation_hi, s.name AS subject_name,
                e.name AS exam_name, e.year AS exam_year, e.shift AS exam_shift,
                (SELECT json_agg(json_build_object('key', o.option_key, 'text_en', o.option_text_en,
                                                   'text_hi', o.option_text_hi, 'is_correct', o.is_correct)
                                 ORDER BY o.option_key)
                   FROM question_options o WHERE o.question_id = q.id) AS options
           FROM questions q
      LEFT JOIN subjects s ON s.id = q.subject_id
      LEFT JOIN exams e ON e.id = q.exam_id
          WHERE q.id = ANY($1::bigint[])`,
        [ids]
      ),
      db.query(
        `SELECT r.id, r.question_id, r.issue_type, r.suggested_key, r.comment, r.status, r.admin_note,
                r.created_at, r.updated_at, r.resolved_at,
                u.full_name AS reporter, u.role AS reporter_role,
                pt.title AS test_title
           FROM question_reports r
           JOIN users u ON u.id = r.user_id
      LEFT JOIN test_attempts ta ON ta.id = r.attempt_id
      LEFT JOIN practice_tests pt ON pt.id = ta.test_id
          WHERE r.question_id = ANY($1::bigint[]) ${statuses.includes(status) ? 'AND r.status = $2' : ''}
          ORDER BY r.updated_at DESC`,
        statuses.includes(status) ? [ids, status] : [ids]
      ),
      db.query(
        `SELECT question_id, COUNT(*)::int AS answered,
                COUNT(*) FILTER (WHERE is_correct)::int AS correct
           FROM attempt_answers WHERE question_id = ANY($1::bigint[])
          GROUP BY question_id`,
        [ids]
      ),
    ]);

    const byId = new Map(questions.rows.map((q) => [String(q.id), q]));
    const usageById = new Map(usage.rows.map((u) => [String(u.question_id), u]));
    const list = groups.rows.map((g) => {
      const qReports = reports.rows.filter((r) => String(r.question_id) === String(g.question_id));
      const suggested = {};
      qReports.forEach((r) => { if (r.suggested_key) suggested[r.suggested_key] = (suggested[r.suggested_key] || 0) + 1; });
      return {
        question: byId.get(String(g.question_id)),
        report_count: g.report_count,
        last_reported: g.last_reported,
        suggested,
        usage: usageById.get(String(g.question_id)) || { answered: 0, correct: 0 },
        reports: qReports,
      };
    });

    return {
      questions: list,
      pagination: { page: pageNo, limit: size, total: groups.rows[0].total_groups },
    };
  }

  /**
   * Close the open reports of a question.
   * body: { action: 'fix' | 'reject', note?, correct_key?, question_text_en?, question_text_hi?,
   *         explanation_en?, explanation_hi?, options?: [{ key, text_en, text_hi }] }
   */
  static async resolve(questionId, adminId, body = {}) {
    const action = body.action === 'reject' ? 'rejected' : body.action === 'fix' ? 'fixed' : null;
    if (!action) throw fail('action must be fix or reject');
    const note = clean(body.note, 1000);
    const correctKey = body.correct_key ? String(body.correct_key).toUpperCase() : null;
    if (correctKey && !KEYS.includes(correctKey)) throw fail('Correct answer must be A, B, C or D');

    const client = await db.getClient();
    try {
      await client.query('BEGIN');
      const qRes = await client.query(
        'SELECT id, question_text_en, question_text_hi FROM questions WHERE id = $1 FOR UPDATE',
        [questionId]
      );
      const question = qRes.rows[0];
      if (!question) throw fail('Question not found', 404);

      let answerChanged = false;
      let rescored = 0;
      const changes = [];

      if (action === 'fixed') {
        // 1. Question text and explanation
        const fields = ['question_text_en', 'question_text_hi', 'explanation_en', 'explanation_hi'];
        const sets = [];
        const values = [];
        fields.forEach((f) => {
          if (body[f] !== undefined) { values.push(clean(body[f], 8000)); sets.push(`${f} = $${values.length}`); }
        });
        if (sets.length) {
          const en = body.question_text_en !== undefined ? clean(body.question_text_en, 8000) : question.question_text_en;
          const hi = body.question_text_hi !== undefined ? clean(body.question_text_hi, 8000) : question.question_text_hi;
          if (!en && !hi) throw fail('The question needs text in English or Hindi');
          values.push(questionId);
          await client.query(`UPDATE questions SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${values.length}`, values);
          changes.push('text');
        }

        // 2. Option text
        if (Array.isArray(body.options)) {
          for (const o of body.options) {
            const key = String(o.key || '').toUpperCase();
            if (!KEYS.includes(key)) continue;
            const en = clean(o.text_en, 2000);
            const hi = clean(o.text_hi, 2000);
            if (!en && !hi) throw fail(`Option ${key} needs text in English or Hindi`);
            const up = await client.query(
              `UPDATE question_options SET option_text_en = $1, option_text_hi = $2
                WHERE question_id = $3 AND option_key = $4
                  AND (option_text_en IS DISTINCT FROM $1 OR option_text_hi IS DISTINCT FROM $2)`,
              [en, hi, questionId, key]
            );
            if (up.rowCount) changes.push(`option ${key}`);
          }
        }

        // 3. Answer key, then re-score everything answered with the old key
        if (correctKey) {
          const current = await client.query(
            'SELECT option_key FROM question_options WHERE question_id = $1 AND is_correct = true',
            [questionId]
          );
          const exists = await client.query(
            'SELECT 1 FROM question_options WHERE question_id = $1 AND option_key = $2', [questionId, correctKey]
          );
          if (!exists.rowCount) throw fail(`This question has no option ${correctKey}`);
          const was = current.rows.map((r) => r.option_key);
          if (was.length !== 1 || was[0] !== correctKey) {
            await client.query(
              'UPDATE question_options SET is_correct = (option_key = $2) WHERE question_id = $1',
              [questionId, correctKey]
            );
            await client.query(
              `UPDATE attempt_answers SET is_correct = (selected_key = $2)
                WHERE question_id = $1 AND selected_key IS NOT NULL`,
              [questionId, correctKey]
            );
            await client.query(
              'UPDATE practice_answers SET is_correct = (selected_key = $2) WHERE question_id = $1',
              [questionId, correctKey]
            );
            const re = await client.query(
              `WITH affected AS (
                 SELECT DISTINCT aa.attempt_id FROM attempt_answers aa
                   JOIN test_attempts ta ON ta.id = aa.attempt_id
                  WHERE aa.question_id = $1 AND ta.status IN ('submitted','timed_out')
               ), scores AS (
                 SELECT ta.id, COALESCE(SUM(CASE WHEN aa.is_correct THEN tq.marks ELSE 0 END), 0)::int AS score
                   FROM test_attempts ta
                   JOIN affected a ON a.attempt_id = ta.id
                   JOIN attempt_answers aa ON aa.attempt_id = ta.id
                   JOIN test_questions tq ON tq.test_id = ta.test_id AND tq.question_id = aa.question_id
                  GROUP BY ta.id
               )
               UPDATE test_attempts ta
                  SET score = s.score,
                      percentage = CASE WHEN ta.total_marks > 0 THEN ROUND(s.score * 100.0 / ta.total_marks, 2) ELSE 0 END
                 FROM scores s WHERE s.id = ta.id`,
              [questionId]
            );
            rescored = re.rowCount;
            answerChanged = true;
            changes.push(`answer ${was.join('/') || '-'} → ${correctKey}`);
          }
        }
      }

      const closed = await client.query(
        `UPDATE question_reports
            SET status = $2, admin_note = $3, resolved_by = $4, resolved_at = NOW(), updated_at = NOW()
          WHERE question_id = $1 AND status = 'open'`,
        [questionId, action, note, adminId]
      );

      await client.query('COMMIT');
      return { status: action, closed_reports: closed.rowCount, answer_changed: answerChanged, rescored_attempts: rescored, changes };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }
}

module.exports = ReportService;
