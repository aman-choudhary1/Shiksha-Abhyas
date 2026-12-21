/**
 * Routes shared by students and teachers. Mounted inside their routers,
 * after authentication and the role check.
 */
const express = require('express');
const AttemptService  = require('../services/attempt.service');
const PracticeService = require('../services/practice.service');
const ReportService   = require('../services/report.service');
const ApiResponse     = require('../utils/apiResponse');

const router = express.Router();

// GET attempts/:id/review — questions, answers and explanations of a submitted attempt
router.get('/attempts/:id/review', async (req, res, next) => {
  try {
    const data = await AttemptService.getReview(parseInt(req.params.id, 10) || 0, req.user.id);
    return ApiResponse.success(res, data, 'Review fetched');
  } catch (err) { next(err); }
});

// GET practice/overview — subjects, topics and wrong-question counts
router.get('/practice/overview', async (req, res, next) => {
  try {
    const data = await PracticeService.getOverview(req.user.id, req.user.role);
    return ApiResponse.success(res, data, 'Practice overview fetched');
  } catch (err) { next(err); }
});

// GET practice/questions?mode=topic|wrong&subject_id=&topic=&limit=
router.get('/practice/questions', async (req, res, next) => {
  try {
    const data = await PracticeService.getQuestions(req.user.id, req.user.role, req.query);
    return ApiResponse.success(res, data, 'Questions fetched');
  } catch (err) { next(err); }
});

// GET practice/mistakes — wrong answers with the correct one, for revision
router.get('/practice/mistakes', async (req, res, next) => {
  try {
    const data = await PracticeService.getMistakes(req.user.id, req.user.role);
    return ApiResponse.success(res, data, 'Mistakes fetched');
  } catch (err) { next(err); }
});

// POST practice/check { question_id, selected_key }
router.post('/practice/check', async (req, res, next) => {
  try {
    const data = await PracticeService.checkAnswer(req.user.id, req.user.role, req.body.question_id, req.body.selected_key);
    return ApiResponse.success(res, data, 'Answer checked');
  } catch (err) { next(err); }
});

// GET practice/solution/:id — hints and worked steps
router.get('/practice/solution/:id', async (req, res, next) => {
  try {
    const data = await PracticeService.getSolution(req.user.id, req.user.role, req.params.id);
    return ApiResponse.success(res, data, 'Solution fetched');
  } catch (err) { next(err); }
});

// POST reports { question_id, issue_type, suggested_key?, comment?, attempt_id? } — report a mistake in a question
router.post('/reports', async (req, res, next) => {
  try {
    const data = await ReportService.create(req.user.id, req.body);
    return ApiResponse.created(res, data, 'Thank you. The report was sent to the admin.');
  } catch (err) { next(err); }
});

// GET reports — the learner's own reports and what the admin decided
router.get('/reports', async (req, res, next) => {
  try {
    const data = await ReportService.listMine(req.user.id);
    return ApiResponse.success(res, { reports: data }, 'Reports fetched');
  } catch (err) { next(err); }
});

module.exports = router;
