const express = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const AttemptService = require('../services/attempt.service');
const ApiResponse    = require('../utils/apiResponse');
const db             = require('../config/db');

const router = express.Router();
router.use(authenticate, authorize('teacher'));
router.use(require('./learner.routes'));

// GET /api/teacher/tests — browse available published tests
router.get('/tests', async (req, res, next) => {
  try {
    const { subject_id, class_level, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const conditions = [`pt.is_published = true`, `pt.target_role IN ('teacher','both')`];
    const params     = [];

    if (subject_id) { params.push(subject_id);   conditions.push(`pt.subject_id = $${params.length}`); }
    if (class_level){ params.push(class_level);  conditions.push(`pt.class_level = $${params.length}`); }

    params.push(parseInt(limit), offset);

    const testsRes = await db.query(
      `SELECT pt.id, pt.title, pt.description, pt.total_marks, pt.duration_mins,
              pt.class_level, pt.publish_at, pt.expires_at,
              s.name AS subject_name,
              ta.id AS my_attempt_id, ta.status AS my_status,
              ta.score, ta.percentage
         FROM practice_tests pt
    LEFT JOIN subjects s ON s.id = pt.subject_id
    -- one row per test: the running attempt if any, otherwise the latest one
    LEFT JOIN LATERAL (
           SELECT id, status, score, percentage FROM test_attempts
            WHERE test_id = pt.id AND user_id = $1
            ORDER BY (status = 'in_progress') DESC, started_at DESC
            LIMIT 1
         ) ta ON true
        WHERE pt.is_published = true AND NOT pt.is_exam AND pt.target_role IN ('teacher','both')
        ORDER BY pt.created_at DESC
        LIMIT $2 OFFSET $3`,
      [req.user.id, parseInt(limit), offset]
    );

    return ApiResponse.success(res, { tests: testsRes.rows }, 'Tests fetched');
  } catch (err) { next(err); }
});

// ── EXAM CENTRE ──────────────────────────────────────────────
// Leaving full screen or the exam window gives a warning; at this many the server submits the paper
const EXAM_WARNING_LIMIT = 3;
const VIOLATIONS = ['left_fullscreen', 'left_window', 'reload'];

// GET /api/teacher/exams — published exams with this teacher's attempt (an exam is taken once)
router.get('/exams', async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT pt.id, pt.title, pt.description, pt.total_marks, pt.duration_mins, pt.expires_at,
              s.name AS subject_name,
              (SELECT COUNT(*)::int FROM test_questions tq WHERE tq.test_id = pt.id) AS question_count,
              ta.id AS my_attempt_id, ta.status AS my_status, ta.score, ta.percentage,
              ta.violations, ta.submit_reason, ta.submitted_at
         FROM practice_tests pt
    LEFT JOIN subjects s ON s.id = pt.subject_id
    LEFT JOIN LATERAL (
           SELECT id, status, score, percentage, violations, submit_reason, submitted_at FROM test_attempts
            WHERE test_id = pt.id AND user_id = $1
            ORDER BY (status = 'in_progress') DESC, started_at DESC
            LIMIT 1
         ) ta ON true
        WHERE pt.is_published AND pt.is_exam AND pt.target_role IN ('teacher','both')
        ORDER BY pt.created_at DESC
        LIMIT 200`,
      [req.user.id]
    );
    return ApiResponse.success(res, { exams: r.rows, warningLimit: EXAM_WARNING_LIMIT }, 'Exams fetched');
  } catch (err) { next(err); }
});

// POST /api/teacher/attempts/:id/violation — the learner left full screen or the window during an exam
router.post('/attempts/:id/violation', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const type = String(req.body?.type || '');
    if (!VIOLATIONS.includes(type)) return ApiResponse.error(res, 'Unknown violation type', 400);

    const attempt = await AttemptService._verifyActiveAttempt(id, req.user.id);
    if (!attempt.is_exam) return ApiResponse.error(res, 'This attempt is not an exam', 400);

    const r = await db.query(
      `UPDATE test_attempts
          SET violations = violations + 1,
              violation_log = CASE WHEN jsonb_array_length(violation_log) < 100
                                   THEN violation_log || jsonb_build_array(jsonb_build_object('type', $2::text, 'at', NOW()))
                                   ELSE violation_log END
        WHERE id = $1 AND status = 'in_progress'
    RETURNING violations`,
      [id, type]
    );
    if (!r.rowCount) return ApiResponse.error(res, 'Attempt already submitted', 409);

    const violations = r.rows[0].violations;
    if (violations < EXAM_WARNING_LIMIT) {
      return ApiResponse.success(res, { violations, limit: EXAM_WARNING_LIMIT, submitted: false }, 'Warning recorded');
    }
    // Last warning: the server submits the paper
    try {
      const result = await AttemptService.submitAttempt(id, req.user.id, 'violations');
      return ApiResponse.success(res, { violations, limit: EXAM_WARNING_LIMIT, submitted: true, result }, 'Exam submitted');
    } catch (err) {
      if (err.statusCode === 400) {
        return ApiResponse.success(res, { violations, limit: EXAM_WARNING_LIMIT, submitted: true, result: null }, 'Exam already submitted');
      }
      throw err;
    }
  } catch (err) { next(err); }
});

// POST /api/teacher/attempts/start
router.post('/attempts/start', async (req, res, next) => {
  try {
    const { test_id } = req.body;
    if (!test_id) return ApiResponse.error(res, 'test_id is required', 400);

    const result = await AttemptService.startAttempt(parseInt(test_id), req.user.id, { exam: req.body.exam === true });
    return ApiResponse.success(res, result, result.resumed ? 'Attempt resumed' : 'Attempt started');
  } catch (err) { next(err); }
});

// GET /api/teacher/attempts/:id/questions
router.get('/attempts/:id/questions', async (req, res, next) => {
  try {
    const data = await AttemptService.getAttemptQuestions(parseInt(req.params.id), req.user.id);
    return ApiResponse.success(res, data, 'Questions fetched');
  } catch (err) { next(err); }
});

// POST /api/teacher/attempts/:id/answer
router.post('/attempts/:id/answer', async (req, res, next) => {
  try {
    const { question_id, selected_key, time_spent_sec } = req.body;
    if (!question_id || !selected_key) return ApiResponse.error(res, 'question_id and selected_key are required', 400);

    const data = await AttemptService.saveAnswer(
      parseInt(req.params.id), req.user.id,
      parseInt(question_id), selected_key.toUpperCase(), time_spent_sec
    );
    return ApiResponse.success(res, data, 'Answer saved');
  } catch (err) { next(err); }
});

// DELETE /api/teacher/attempts/:id/answer/:questionId — clear a choice
router.delete('/attempts/:id/answer/:questionId', async (req, res, next) => {
  try {
    const data = await AttemptService.clearAnswer(
      parseInt(req.params.id, 10), req.user.id, parseInt(req.params.questionId, 10)
    );
    return ApiResponse.success(res, data, 'Answer cleared');
  } catch (err) { next(err); }
});

// POST /api/teacher/attempts/:id/submit
router.post('/attempts/:id/submit', async (req, res, next) => {
  try {
    const reason = req.body?.reason === 'time' ? 'time' : 'manual';
    const result = await AttemptService.submitAttempt(parseInt(req.params.id), req.user.id, reason);
    return ApiResponse.success(res, result, 'Test submitted successfully');
  } catch (err) { next(err); }
});

// GET /api/teacher/results
router.get('/results', async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const data = await AttemptService.getUserResults(req.user.id, parseInt(page), parseInt(limit));
    return ApiResponse.success(res, data, 'Results fetched');
  } catch (err) { next(err); }
});

module.exports = router;
