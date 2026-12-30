const express = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const AttemptService = require('../services/attempt.service');
const WrittenService = require('../services/written.service');
const ApiResponse    = require('../utils/apiResponse');
const db             = require('../config/db');

const router = express.Router();
router.use(authenticate, authorize('student'));
router.use(require('./learner.routes'));

// GET /api/student/tests
router.get('/tests', async (req, res, next) => {
  try {
    const { subject_id, class_level, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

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
        WHERE pt.is_published = true AND NOT pt.is_exam
          AND pt.target_role IN ('student','both')
          ${subject_id  ? `AND pt.subject_id  = ${parseInt(subject_id)}`  : ''}
          ${class_level ? `AND pt.class_level = ${parseInt(class_level)}` : ''}
        ORDER BY pt.created_at DESC
        LIMIT $2 OFFSET $3`,
      [req.user.id, parseInt(limit), offset]
    );
    return ApiResponse.success(res, { tests: testsRes.rows }, 'Tests fetched');
  } catch (err) { next(err); }
});

// POST /api/student/attempts/start
router.post('/attempts/start', async (req, res, next) => {
  try {
    const { test_id } = req.body;
    if (!test_id) return ApiResponse.error(res, 'test_id is required', 400);

    const result = await AttemptService.startAttempt(parseInt(test_id), req.user.id);
    return ApiResponse.success(res, result, result.resumed ? 'Attempt resumed' : 'Attempt started');
  } catch (err) { next(err); }
});

// GET /api/student/attempts/:id/questions
router.get('/attempts/:id/questions', async (req, res, next) => {
  try {
    const data = await AttemptService.getAttemptQuestions(parseInt(req.params.id), req.user.id);
    return ApiResponse.success(res, data, 'Questions fetched');
  } catch (err) { next(err); }
});

// POST /api/student/attempts/:id/answer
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

// DELETE /api/student/attempts/:id/answer/:questionId — clear a choice
router.delete('/attempts/:id/answer/:questionId', async (req, res, next) => {
  try {
    const data = await AttemptService.clearAnswer(
      parseInt(req.params.id, 10), req.user.id, parseInt(req.params.questionId, 10)
    );
    return ApiResponse.success(res, data, 'Answer cleared');
  } catch (err) { next(err); }
});

// POST /api/student/attempts/:id/submit
router.post('/attempts/:id/submit', async (req, res, next) => {
  try {
    const result = await AttemptService.submitAttempt(parseInt(req.params.id), req.user.id);
    return ApiResponse.success(res, result, 'Test submitted successfully');
  } catch (err) { next(err); }
});

// GET /api/student/results
router.get('/results', async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const data = await AttemptService.getUserResults(req.user.id, parseInt(page), parseInt(limit));
    return ApiResponse.success(res, data, 'Results fetched');
  } catch (err) { next(err); }
});

// GET /api/student/written — written questions with the latest self-marked score
router.get('/written', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await WrittenService.list(req.user.id), 'Written questions fetched');
  } catch (err) { next(err); }
});

// GET /api/student/written/:id — hints, model answer and marking points
router.get('/written/:id', async (req, res, next) => {
  try {
    return ApiResponse.success(res, await WrittenService.get(req.user.id, req.params.id), 'Question fetched');
  } catch (err) { next(err); }
});

// POST /api/student/written/:id/mark { ticked: [0, 2] }
router.post('/written/:id/mark', async (req, res, next) => {
  try {
    const data = await WrittenService.mark(req.user.id, req.params.id, req.body.ticked);
    return ApiResponse.success(res, data, 'Marks saved');
  } catch (err) { next(err); }
});

// GET /api/student/profile
router.get('/profile', async (req, res, next) => {
  try {
    const r = await db.query(
      `SELECT u.id, u.full_name, u.email, u.phone,
              sp.class_level, sp.section, sp.roll_number, sp.school_name, sp.board
         FROM users u
    LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.id = $1`,
      [req.user.id]
    );
    return ApiResponse.success(res, r.rows[0] || null, 'Profile fetched');
  } catch (err) { next(err); }
});

module.exports = router;
