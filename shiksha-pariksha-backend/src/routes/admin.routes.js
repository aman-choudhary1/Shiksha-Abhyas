const express = require('express');
const path    = require('path');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { uploadExcel, uploadMaterial } = require('../middleware/upload.middleware');
const ApiResponse = require('../utils/apiResponse');
const db          = require('../config/db');

// Ported services from demo
const QuestionImportService = require('../services/questionImport.service');
const QuestionDetails = require('../services/questionDetails.service');
const ReportService = require('../services/report.service');
const AnalyticsService = require('../services/analytics.service');
const UsersService = require('../services/users.service');
const SettingsService = require('../services/settings.service');

const router = express.Router();

// ── Public Template Download (No Auth required for template download) ──
router.get('/question-imports/template', async (req, res, next) => {
  try {
    const fs = require('fs');
    const { generateTemplate } = require('../../scripts/generate_template');
    const templatePath = path.join(__dirname, '../../fixtures/Question_Upload_Template.xlsx');
    if (!fs.existsSync(templatePath)) {
      await generateTemplate(templatePath);
    }
    res.setHeader('Content-Disposition', 'attachment; filename="Question_Upload_Template.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return res.sendFile(templatePath);
  } catch (err) { next(err); }
});

// ── Authenticated Admin Routes ────────────────────────────────
router.use(authenticate, authorize('admin'));

// ── DASHBOARD STATS ──────────────────────────────────────────
router.get('/stats', async (req, res, next) => {
  try {
    const [questions, tests, users, materials] = await Promise.all([
      db.query('SELECT COUNT(*) FROM questions'),
      db.query('SELECT COUNT(*) FILTER (WHERE is_published) AS published, COUNT(*) AS total FROM practice_tests'),
      db.query(`SELECT
                  COUNT(*) FILTER (WHERE role='teacher') AS teachers,
                  COUNT(*) FILTER (WHERE role='student') AS students,
                  COUNT(*) FILTER (WHERE role='parent')  AS parents
                FROM users WHERE is_active = true`),
      db.query('SELECT COUNT(*) FROM study_materials WHERE is_active = true'),
    ]);

    return ApiResponse.success(res, {
      questions:  parseInt(questions.rows[0].count),
      tests:      { total: parseInt(tests.rows[0].total), published: parseInt(tests.rows[0].published) },
      users:      users.rows[0],
      materials:  parseInt(materials.rows[0].count),
    }, 'Stats fetched');
  } catch (err) { next(err); }
});

// ── DASHBOARD ANALYTICS (charts) ─────────────────────────────
router.get('/dashboard', async (req, res, next) => {
  try {
    const [subjects, years, language, activity, attempts, bands, recent] = await Promise.all([
      db.query(`SELECT s.name, COUNT(q.id)::int AS count
                  FROM questions q JOIN subjects s ON s.id = q.subject_id
                 GROUP BY s.name ORDER BY count DESC, s.name`),
      db.query(`SELECT e.year, COUNT(q.id)::int AS count, COUNT(DISTINCT e.id)::int AS papers
                  FROM questions q JOIN exams e ON e.id = q.exam_id
                 GROUP BY e.year ORDER BY e.year NULLS FIRST`),
      db.query(`SELECT
                  COUNT(*) FILTER (WHERE COALESCE(question_text_en,'') <> '' AND COALESCE(question_text_hi,'') <> '')::int AS bilingual,
                  COUNT(*) FILTER (WHERE COALESCE(question_text_en,'') <> '' AND COALESCE(question_text_hi,'') =  '')::int AS english_only,
                  COUNT(*) FILTER (WHERE COALESCE(question_text_en,'') =  '' AND COALESCE(question_text_hi,'') <> '')::int AS hindi_only
                  FROM questions`),
      db.query(`SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COUNT(ta.id)::int AS count
                  FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, interval '1 day') AS d(day)
             LEFT JOIN test_attempts ta
                    ON ta.submitted_at >= d.day AND ta.submitted_at < d.day + interval '1 day'
                   AND ta.status <> 'in_progress'
                 GROUP BY d.day ORDER BY d.day`),
      db.query(`SELECT COUNT(*)::int AS total,
                       COUNT(DISTINCT user_id)::int AS learners,
                       ROUND(AVG(percentage), 1)::float AS avg_percentage
                  FROM test_attempts WHERE status <> 'in_progress'`),
      db.query(`SELECT LEAST(GREATEST(FLOOR(percentage / 20), 0), 4)::int AS band, COUNT(*)::int AS count
                  FROM test_attempts WHERE status <> 'in_progress' AND percentage IS NOT NULL
                 GROUP BY band`),
      db.query(`SELECT ta.id, u.full_name, pt.title, ta.percentage::float AS percentage, ta.submitted_at
                  FROM test_attempts ta
                  JOIN users u           ON u.id = ta.user_id
                  JOIN practice_tests pt ON pt.id = ta.test_id
                 WHERE ta.status <> 'in_progress'
                 ORDER BY ta.submitted_at DESC NULLS LAST LIMIT 5`),
    ]);

    const labels = ['0–19%', '20–39%', '40–59%', '60–79%', '80–100%'];
    return ApiResponse.success(res, {
      subjects: subjects.rows,
      years: years.rows,
      language: language.rows[0],
      activity: activity.rows,
      attempts: attempts.rows[0],
      scoreBands: labels.map((label, i) => ({ label, count: bands.rows.find((b) => b.band === i)?.count || 0 })),
      recentAttempts: recent.rows,
    }, 'Dashboard fetched');
  } catch (err) { next(err); }
});

// GET /admin/analytics?from=&to=&role=&subject_id=&test_id= — sign-ins, activity and results
router.get('/analytics', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await AnalyticsService.overview(req.query), 'Analytics fetched');
  } catch (err) { next(err); }
});

// ── EXCEL QUESTION IMPORT (ported from demo) ──────────────────

// Problems with the uploaded file are explained to the admin in every environment
function sendImportError(res, next, err) {
  if (!err.statusCode || err.statusCode >= 500) return next(err);
  return res.status(err.statusCode).json({
    success: false,
    message: err.message,
    errors: err.report || err.errors || null,
  });
}

router.post('/question-imports/validate', (req, res, next) => {
  uploadExcel(req, res, async (err) => {
    if (err) return ApiResponse.error(res, err.message, 400);
    if (!req.file) return ApiResponse.error(res, 'No Excel file uploaded', 400);
    try {
      const result = await QuestionImportService.validateUpload(
        req.file.buffer, req.file.originalname, req.body
      );
      return ApiResponse.success(res, result, 'Validation complete');
    } catch (e) { sendImportError(res, next, e); }
  });
});

router.post('/question-imports', (req, res, next) => {
  uploadExcel(req, res, async (err) => {
    if (err) return ApiResponse.error(res, err.message, 400);
    if (!req.file) return ApiResponse.error(res, 'No Excel file uploaded', 400);
    try {
      const { mode, duplicate_policy, confirm_replace, exam_name, year, shift, language } = req.body;
      const result = await QuestionImportService.importQuestions(
        req.file.buffer, req.file.originalname,
        { mode, duplicate_policy, confirm_replace: confirm_replace === 'true', exam_name, year, shift, language }
      );
      return ApiResponse.created(res, result, 'Questions imported successfully');
    } catch (e) { sendImportError(res, next, e); }
  });
});

router.get('/question-imports/history', async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT ij.id, ij.file_name, ij.status, ij.total_rows, ij.imported_rows,
              ij.failed_rows, ij.created_at, e.year, e.shift,
              COALESCE(
                e.name,
                (SELECT string_agg(x->>'label', ', ')
                   FROM jsonb_array_elements(
                          CASE WHEN jsonb_typeof(ij.error_details->'exams') = 'array'
                               THEN ij.error_details->'exams' ELSE '[]'::jsonb END) x)
              ) AS exam_name
         FROM import_jobs ij
    LEFT JOIN exams e ON e.id = ij.exam_id
        ORDER BY ij.created_at DESC LIMIT 50`
    );
    return ApiResponse.success(res, r.rows, 'Import history fetched');
  } catch (err) { next(err); }
});

router.get('/question-imports/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return ApiResponse.error(res, 'Invalid import id', 400);
    const r = await db.query(
      `SELECT id, file_name, status, total_rows, imported_rows, failed_rows, created_at,
              error_details->'report' AS report
         FROM import_jobs WHERE id = $1`,
      [id]
    );
    if (!r.rowCount) return ApiResponse.notFound(res, 'Import not found');
    return ApiResponse.success(res, r.rows[0], 'Import details fetched');
  } catch (err) { next(err); }
});

// ── PRACTICE TESTS ────────────────────────────────────────────
router.get('/tests', async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT pt.id, pt.title, pt.description, pt.total_marks, pt.duration_mins,
              pt.class_level, pt.is_published, pt.target_role, pt.created_at, pt.is_exam,
              s.name AS subject_name,
              COUNT(tq.question_id) AS question_count,
              (SELECT COUNT(*)::int FROM test_attempts ta WHERE ta.test_id = pt.id) AS attempt_count
         FROM practice_tests pt
    LEFT JOIN subjects s ON s.id = pt.subject_id
    LEFT JOIN test_questions tq ON tq.test_id = pt.id
        GROUP BY pt.id, s.name
        ORDER BY pt.created_at DESC`
    );
    return ApiResponse.success(res, r.rows, 'Tests fetched');
  } catch (err) { next(err); }
});

router.post('/tests', async (req, res, next) => {
  try {
    const { title, description, subject_id, class_level, duration_mins, target_role, question_ids } = req.body;
    if (!title) return ApiResponse.error(res, 'title is required', 400);

    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      // Calculate total marks from question_ids
      let totalMarks = 0;
      if (question_ids?.length) {
        const marksRes = await client.query(
          `SELECT COUNT(*) AS cnt FROM questions WHERE id = ANY($1::bigint[])`,
          [question_ids]
        );
        totalMarks = parseInt(marksRes.rows[0].cnt, 10); // 1 mark per question default
      }

      const ins = await client.query(
        `INSERT INTO practice_tests
           (title, description, subject_id, class_level, duration_mins, target_role, total_marks, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [title, description || null, subject_id || null, class_level || null,
         duration_mins || 30, target_role || 'both', totalMarks, req.user.id]
      );
      const testId = ins.rows[0].id;

      // Insert test-question links
      if (question_ids?.length) {
        const values = question_ids.map((qid, i) =>
          `($1, $${i + 2}, 1, ${i + 1})`
        ).join(', ');
        await client.query(
          `INSERT INTO test_questions (test_id, question_id, marks, display_order) VALUES ${values}`,
          [testId, ...question_ids]
        );
      }

      await client.query('COMMIT');
      return ApiResponse.created(res, { id: testId }, 'Test created');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally { client.release(); }
  } catch (err) { next(err); }
});

router.put('/tests/:id/publish', async (req, res, next) => {
  try {
    const { publish } = req.body;
    await db.query(
      `UPDATE practice_tests SET is_published = $1, updated_at = NOW() WHERE id = $2`,
      [publish !== false, req.params.id]
    );
    return ApiResponse.success(res, null, publish !== false ? 'Test published' : 'Test unpublished');
  } catch (err) { next(err); }
});

// PUT /admin/tests/:id/exam { is_exam } — an exam is taken in the teachers' Exam Centre: full screen, once
router.put('/tests/:id/exam', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return ApiResponse.error(res, 'Invalid test id', 400);
    const isExam = req.body?.is_exam === true;
    const r = await db.query(
      'UPDATE practice_tests SET is_exam = $1, updated_at = NOW() WHERE id = $2 RETURNING id',
      [isExam, id]
    );
    if (!r.rowCount) return ApiResponse.notFound(res, 'Test not found');
    return ApiResponse.success(res, { id, is_exam: isExam }, isExam ? 'Test moved to the Exam Centre' : 'Test moved back to practice tests');
  } catch (err) { next(err); }
});

router.delete('/tests/:id', async (req, res, next) => {
  try {
    await db.query('DELETE FROM practice_tests WHERE id = $1', [req.params.id]);
    return ApiResponse.success(res, null, 'Test deleted');
  } catch (err) { next(err); }
});

// ── QUESTION REPORTS (mistakes reported by learners) ────────
router.get('/question-reports/summary', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await ReportService.summary(), 'Report summary fetched');
  } catch (err) { next(err); }
});

// GET /question-reports?status=open|fixed|rejected|all&search=&page=
router.get('/question-reports', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await ReportService.listForAdmin(req.query), 'Reports fetched');
  } catch (err) { next(err); }
});

// POST /question-reports/:questionId/resolve { action: fix|reject, note?, correct_key?, question/option/explanation text? }
router.post('/question-reports/:questionId/resolve', async (req, res, next) => {
  try {
    const data = await ReportService.resolve(parseInt(req.params.questionId, 10) || 0, req.user.id, req.body);
    return ApiResponse.success(res, data, data.status === 'fixed' ? 'Question updated' : 'Reports closed');
  } catch (err) { next(err); }
});

// ── QUESTIONS BROWSER (for test builder) ─────────────────────
router.get('/questions', async (req, res, next) => {
  try {
    const { subject_id, exam_id, search } = req.query;
    const page  = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 500);
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (subject_id) { params.push(subject_id); conditions.push(`q.subject_id = $${params.length}`); }
    if (exam_id)    { params.push(exam_id);    conditions.push(`q.exam_id = $${params.length}`); }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(q.question_text_en ILIKE $${params.length} OR q.question_text_hi ILIKE $${params.length})`);
    }

    params.push(limit, offset);
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const r = await db.query(
      `SELECT q.id, q.question_number, q.question_text_en, q.question_text_hi,
              q.subject_id, s.name AS subject_name,
              q.exam_id, e.name AS exam_name, e.year, e.shift
         FROM questions q
    LEFT JOIN subjects s ON s.id = q.subject_id
    LEFT JOIN exams e    ON e.id = q.exam_id
        ${where}
        ORDER BY e.year DESC NULLS LAST, e.name, e.shift NULLS FIRST, q.question_number, q.id
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const countRes = await db.query(
      `SELECT COUNT(*) FROM questions q ${where}`,
      params.slice(0, -2)
    );

    return ApiResponse.success(res, {
      // ids as numbers so they match ids returned by /questions/pick
      questions: r.rows.map((row) => ({
        ...row,
        id: Number(row.id),
        exam_id: row.exam_id && Number(row.exam_id),
        subject_id: row.subject_id && Number(row.subject_id),
      })),
      pagination: { page, limit, total: parseInt(countRes.rows[0].count, 10) },
    }, 'Questions fetched');
  } catch (err) { next(err); }
});

// ── QUICK BUILD: pick question IDs in bulk ────────────────────
// Body: { exam_id?, subject_id?, count? (blank = all), order: 'number' | 'random', exclude_ids?: [] }
router.post('/questions/pick', async (req, res, next) => {
  try {
    const { exam_id, subject_id, order = 'number' } = req.body;
    const excludeIds = Array.isArray(req.body.exclude_ids)
      ? req.body.exclude_ids.map((x) => parseInt(x, 10)).filter((x) => x > 0)
      : [];
    let count = null;
    if (req.body.count !== undefined && req.body.count !== null && req.body.count !== '') {
      count = parseInt(req.body.count, 10);
      if (isNaN(count) || count < 1 || count > 1000) {
        return ApiResponse.error(res, 'count must be a number between 1 and 1000 (or blank for all)', 400);
      }
    }
    if (!exam_id && !subject_id) {
      return ApiResponse.error(res, 'Select an exam paper or a subject', 400);
    }

    const params = [];
    const conditions = [];
    if (exam_id)    { params.push(exam_id);    conditions.push(`q.exam_id = $${params.length}`); }
    if (subject_id) { params.push(subject_id); conditions.push(`q.subject_id = $${params.length}`); }
    if (excludeIds.length) { params.push(excludeIds); conditions.push(`q.id <> ALL($${params.length}::bigint[])`); }
    const where = `WHERE ${conditions.join(' AND ')}`;

    const availableRes = await db.query(`SELECT COUNT(*)::int AS n FROM questions q ${where}`, params);
    const available = availableRes.rows[0].n;

    const orderBy = order === 'random'
      ? 'random()'
      : 'q.exam_id, q.question_number, q.id';
    let limitSql = '';
    if (count) { params.push(count); limitSql = `LIMIT $${params.length}`; }

    const r = await db.query(
      `SELECT q.id FROM questions q ${where} ORDER BY ${orderBy} ${limitSql}`,
      params
    );

    return ApiResponse.success(res, {
      ids: r.rows.map((row) => Number(row.id)),
      requested: count,
      available,
    }, `Picked ${r.rowCount} question(s)`);
  } catch (err) { next(err); }
});

// ── EXAM PAPERS (for filters / quick build) ───────────────────
router.get('/exams', async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT e.id, e.name, e.year, e.shift, COUNT(q.id)::int AS question_count
         FROM exams e
    LEFT JOIN questions q ON q.exam_id = e.id
        GROUP BY e.id
       HAVING COUNT(q.id) > 0
        ORDER BY e.year DESC NULLS LAST, e.name, e.shift NULLS FIRST`
    );
    const exams = r.rows.map((e) => ({
      ...e,
      label: [e.name, e.year, e.shift].filter(Boolean).join(' · '),
    }));
    return ApiResponse.success(res, exams, 'Exams fetched');
  } catch (err) { next(err); }
});

// ── TOPICS & EXPLANATIONS for questions already in the bank ──
router.get('/question-details/summary', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await QuestionDetails.getSummary(), 'Summary fetched');
  } catch (err) { next(err); }
});

router.get('/question-details/export', async (req, res, next) => {
  try {
    const subjectId = parseInt(req.query.subject_id, 10) || null;
    const workbook = await QuestionDetails.buildWorkbook({ subjectId });
    res.setHeader('Content-Disposition', 'attachment; filename="Topics_and_Explanations.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    await workbook.xlsx.write(res);
    return res.end();
  } catch (err) { next(err); }
});

router.post('/question-details/import', (req, res, next) => {
  uploadExcel(req, res, async (err) => {
    if (err) return ApiResponse.error(res, err.message, 400);
    if (!req.file) return ApiResponse.error(res, 'No Excel file uploaded', 400);
    try {
      const report = await QuestionDetails.applyWorkbook(req.file.buffer);
      return ApiResponse.success(res, report, 'Topics and explanations updated');
    } catch (e) { sendImportError(res, next, e); }
  });
});

// ── QUESTION BANK: every question with options + correct answer (printable report) ──
// Query: exam_id?, subject_id? (blank = all)
router.get('/question-bank/report', async (req, res, next) => {
  try {
    const examId = req.query.exam_id ? parseInt(req.query.exam_id, 10) : null;
    const subjectId = req.query.subject_id ? parseInt(req.query.subject_id, 10) : null;
    if (Number.isNaN(examId) || Number.isNaN(subjectId)) return ApiResponse.error(res, 'Invalid paper or subject', 400);

    const r = await db.query(
      `SELECT q.id, q.question_number, q.question_text_en, q.question_text_hi,
              q.topic, q.explanation_en, q.explanation_hi,
              s.name AS subject_name, e.id AS exam_id, e.name AS exam_name, e.year, e.shift,
              COALESCE((
                SELECT json_agg(json_build_object(
                         'key', o.option_key, 'text_en', o.option_text_en,
                         'text_hi', o.option_text_hi, 'correct', o.is_correct)
                       ORDER BY o.option_key)
                  FROM question_options o WHERE o.question_id = q.id
              ), '[]'::json) AS options
         FROM questions q
    LEFT JOIN subjects s ON s.id = q.subject_id
    LEFT JOIN exams e    ON e.id = q.exam_id
        WHERE ($1::bigint IS NULL OR q.exam_id = $1::bigint)
          AND ($2::bigint IS NULL OR q.subject_id = $2::bigint)
        ORDER BY e.year DESC NULLS LAST, e.name, e.shift NULLS FIRST, e.id, q.question_number NULLS LAST, q.id`,
      [examId, subjectId]
    );
    const questions = r.rows.map((q) => ({
      ...q,
      id: Number(q.id),
      exam_id: q.exam_id && Number(q.exam_id),
      paper: [q.exam_name, q.year, q.shift].filter(Boolean).join(' · ') || 'No paper',
    }));
    return ApiResponse.success(res, { questions, total: questions.length }, 'Questions fetched');
  } catch (err) { next(err); }
});

// ── QUESTION BANK: papers overview + paper-wise delete ───────
router.get('/question-bank', async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT e.id, e.name, e.year, e.shift, e.created_at,
              COUNT(q.id)::int                    AS question_count,
              COUNT(DISTINCT q.subject_id)::int   AS subject_count,
              (SELECT COUNT(DISTINCT tq.test_id)::int
                 FROM test_questions tq
                 JOIN questions q2 ON q2.id = tq.question_id
                WHERE q2.exam_id = e.id)          AS test_count
         FROM exams e
    LEFT JOIN questions q ON q.exam_id = e.id
        GROUP BY e.id
        ORDER BY e.year DESC NULLS LAST, e.name, e.shift NULLS FIRST`
    );
    const papers = r.rows.map((e) => ({
      ...e,
      id: Number(e.id),
      label: [e.name, e.year, e.shift].filter(Boolean).join(' · '),
    }));
    return ApiResponse.success(res, papers, 'Question bank fetched');
  } catch (err) { next(err); }
});

router.delete('/exams/:id', async (req, res, next) => {
  const examId = parseInt(req.params.id, 10);
  if (!examId) return ApiResponse.error(res, 'Invalid paper id', 400);

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const exam = await client.query('SELECT id, name, year, shift FROM exams WHERE id = $1 FOR UPDATE', [examId]);
    if (!exam.rowCount) {
      await client.query('ROLLBACK');
      return ApiResponse.notFound(res, 'Paper not found');
    }

    // Never break existing tests / student results
    const used = await client.query(
      `SELECT DISTINCT pt.id, pt.title
         FROM practice_tests pt
         JOIN test_questions tq ON tq.test_id = pt.id
         JOIN questions q       ON q.id = tq.question_id
        WHERE q.exam_id = $1
        ORDER BY pt.title`,
      [examId]
    );
    if (used.rowCount) {
      await client.query('ROLLBACK');
      const names = used.rows.map((t) => `"${t.title}"`).join(', ');
      return ApiResponse.error(
        res,
        `This paper is used in ${used.rowCount} practice test(s): ${names}. Delete those tests first.`,
        409
      );
    }

    const del = await client.query('DELETE FROM questions WHERE exam_id = $1', [examId]);
    await client.query('DELETE FROM exams WHERE id = $1', [examId]);

    // Remove subjects that nothing refers to any more
    await client.query(
      `DELETE FROM subjects s
        WHERE NOT EXISTS (SELECT 1 FROM questions q        WHERE q.subject_id = s.id)
          AND NOT EXISTS (SELECT 1 FROM study_materials m  WHERE m.subject_id = s.id)
          AND NOT EXISTS (SELECT 1 FROM practice_tests pt  WHERE pt.subject_id = s.id)
          AND NOT EXISTS (SELECT 1 FROM written_questions w WHERE w.subject_id = s.id)`
    );

    await client.query('COMMIT');
    const e = exam.rows[0];
    return ApiResponse.success(
      res,
      { id: examId, deleted_questions: del.rowCount },
      `Deleted ${[e.name, e.year, e.shift].filter(Boolean).join(' · ')} (${del.rowCount} questions)`
    );
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// ── STUDY MATERIALS ───────────────────────────────────────────
router.get('/materials', async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT sm.id, sm.title, sm.description, sm.file_url, sm.file_name, sm.file_type,
              sm.file_size_bytes, sm.download_count, sm.is_active, sm.created_at,
              s.name AS subject_name, sm.class_level
         FROM study_materials sm
    LEFT JOIN subjects s ON s.id = sm.subject_id
        ORDER BY sm.created_at DESC`
    );
    return ApiResponse.success(res, r.rows, 'Materials fetched');
  } catch (err) { next(err); }
});

router.post('/materials', (req, res, next) => {
  uploadMaterial(req, res, async (err) => {
    if (err) return ApiResponse.error(res, err.message, 400);
    if (!req.file) return ApiResponse.error(res, 'No file uploaded', 400);
    try {
      const { title, description, subject_id, class_level } = req.body;
      if (!title) return ApiResponse.error(res, 'title is required', 400);

      const fileUrl  = `/uploads/materials/${req.file.filename}`;
      const fileType = path.extname(req.file.originalname).replace('.', '').toLowerCase();

      const ins = await db.query(
        `INSERT INTO study_materials (title, description, file_url, file_name, file_type,
                                      file_size_bytes, subject_id, class_level, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, title, file_url`,
        [title, description || null, fileUrl, req.file.originalname, fileType,
         req.file.size, subject_id || null, class_level || null, req.user.id]
      );
      return ApiResponse.created(res, ins.rows[0], 'Material uploaded');
    } catch (e) { next(e); }
  });
});

router.delete('/materials/:id', async (req, res, next) => {
  try {
    await db.query('UPDATE study_materials SET is_active = false WHERE id = $1', [req.params.id]);
    return ApiResponse.success(res, null, 'Material removed');
  } catch (err) { next(err); }
});

// ── NOTIFICATIONS ─────────────────────────────────────────────
router.get('/notifications', async (req, res, next) => {
  try {
    const r = await db.query('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 100');
    return ApiResponse.success(res, r.rows, 'Notifications fetched');
  } catch (err) { next(err); }
});

router.post('/notifications', async (req, res, next) => {
  try {
    const { title, body, is_important, target_role } = req.body;
    if (!title) return ApiResponse.error(res, 'title is required', 400);

    const ins = await db.query(
      `INSERT INTO notifications (title, body, is_important, target_role, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [title, body || null, is_important || false, target_role || 'all', req.user.id]
    );
    return ApiResponse.created(res, ins.rows[0], 'Notification posted');
  } catch (err) { next(err); }
});

router.delete('/notifications/:id', async (req, res, next) => {
  try {
    await db.query('DELETE FROM notifications WHERE id = $1', [req.params.id]);
    return ApiResponse.success(res, null, 'Notification deleted');
  } catch (err) { next(err); }
});

// ── USER MANAGEMENT ───────────────────────────────────────────
router.get('/users', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await UsersService.list(req.query), 'Users fetched');
  } catch (err) { next(err); }
});

router.get('/users/summary', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await UsersService.counts(), 'User counts');
  } catch (err) { next(err); }
});

router.post('/users', async (req, res, next) => {
  try {
    return ApiResponse.created(res, await UsersService.create(req.body || {}, req.user.id), 'User created');
  } catch (err) { next(err); }
});

// Approval mode for new registrations: { auto_approve: true | false }
router.get('/settings/registration', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await SettingsService.registration(), 'Registration settings');
  } catch (err) { next(err); }
});

router.put('/settings/registration', async (req, res, next) => {
  try {
    const out = await SettingsService.setAutoApprove(req.body?.auto_approve, req.user.id);
    return ApiResponse.success(res, out, out.auto_approve ? 'Auto approve is on' : 'Manual approval is on');
  } catch (err) { next(err); }
});

router.post('/users/approve-pending', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await UsersService.approveAllPending(req.user.id), 'Approved');
  } catch (err) { next(err); }
});

// Approve / reject / activate / deactivate many at once: { ids: [...], action, note }
router.post('/users/bulk', async (req, res, next) => {
  try {
    const { ids, action, note } = req.body || {};
    return ApiResponse.success(res, await UsersService.apply(ids, action, req.user.id, note), 'Done');
  } catch (err) { next(err); }
});

router.get('/users/:id(\\d+)', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await UsersService.get(req.params.id), 'User fetched');
  } catch (err) { next(err); }
});

router.patch('/users/:id(\\d+)', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await UsersService.update(req.params.id, req.body || {}, req.user.id), 'User updated');
  } catch (err) { next(err); }
});

router.post('/users/:id(\\d+)/:action(approve|reject|activate|deactivate)', async (req, res, next) => {
  try {
    const result = await UsersService.apply([req.params.id], req.params.action, req.user.id, req.body?.note);
    return ApiResponse.success(res, result, 'Done');
  } catch (err) { next(err); }
});

// Old menu toggle, kept for older clients
router.patch('/users/:id(\\d+)/toggle', async (req, res, next) => {
  try {
    const r = await db.query('SELECT is_active FROM users WHERE id = $1', [req.params.id]);
    if (!r.rowCount) return ApiResponse.notFound(res, 'User not found');
    const action = r.rows[0].is_active ? 'deactivate' : 'activate';
    return ApiResponse.success(res, await UsersService.apply([req.params.id], action, req.user.id), 'Done');
  } catch (err) { next(err); }
});

router.post('/users/:id(\\d+)/password', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await UsersService.resetPassword(req.params.id, req.body?.password), 'Password changed');
  } catch (err) { next(err); }
});

router.delete('/users/:id(\\d+)', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await UsersService.remove(req.params.id, req.user.id), 'User deleted');
  } catch (err) { next(err); }
});

// ── SUBJECTS ──────────────────────────────────────────────────
router.get('/subjects', async (req, res, next) => {
  try {
    const { exam_id } = req.query;
    const r = exam_id
      ? await db.query(
          `SELECT s.id, s.name, COUNT(q.id)::int AS question_count
             FROM subjects s
             JOIN questions q ON q.subject_id = s.id AND q.exam_id = $1
            GROUP BY s.id ORDER BY s.name`,
          [exam_id]
        )
      : await db.query(
          `SELECT s.id, s.name, COUNT(q.id)::int AS question_count
             FROM subjects s
        LEFT JOIN questions q ON q.subject_id = s.id
            GROUP BY s.id ORDER BY s.name`
        );
    return ApiResponse.success(res, r.rows, 'Subjects fetched');
  } catch (err) { next(err); }
});

module.exports = router;
