/**
 * Routes shared by students and teachers. Mounted inside their routers,
 * after authentication and the role check.
 */
const express = require('express');
const AttemptService  = require('../services/attempt.service');
const PracticeService = require('../services/practice.service');
const ReportService   = require('../services/report.service');
const ApiResponse     = require('../utils/apiResponse');
const db              = require('../config/db');
const { buildResultPdf } = require('../services/resultPdf.service');

const router = express.Router();

// GET attempts/:id/review — questions, answers and explanations of a submitted attempt
router.get('/attempts/:id/review', async (req, res, next) => {
  try {
    const data = await AttemptService.getReview(parseInt(req.params.id, 10) || 0, req.user.id);
    return ApiResponse.success(res, data, 'Review fetched');
  } catch (err) { next(err); }
});

// GET attempts/:id/report.pdf?lang=both|en|hi&detail=mistakes|all|none — result card as a PDF file
router.get('/attempts/:id/report.pdf', async (req, res, next) => {
  try {
    const attemptId = parseInt(req.params.id, 10) || 0;
    const data = await AttemptService.getReview(attemptId, req.user.id);
    const who = await db.query('SELECT full_name AS name FROM users WHERE id = $1', [req.user.id]);
    const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
    const doc = buildResultPdf(data, {
      name: who.rows[0]?.name,
      lang: pick(req.query.lang, ['both', 'en', 'hi'], 'both'),
      detail: pick(req.query.detail, ['mistakes', 'all', 'none'], 'mistakes'),
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Result_${attemptId}.pdf"`);
    doc.pipe(res);
    doc.end();
  } catch (err) { next(err); }
});

// GET practice/overview — subjects, topics and wrong-question counts
router.get('/practice/overview', async (req, res, next) => {
  try {
    const data = await PracticeService.getOverview(req.user.id);
    return ApiResponse.success(res, data, 'Practice overview fetched');
  } catch (err) { next(err); }
});

// GET practice/questions?mode=topic|wrong&subject_id=&topic=&limit=
router.get('/practice/questions', async (req, res, next) => {
  try {
    const data = await PracticeService.getQuestions(req.user.id, req.query);
    return ApiResponse.success(res, data, 'Questions fetched');
  } catch (err) { next(err); }
});

// POST practice/check { question_id, selected_key }
router.post('/practice/check', async (req, res, next) => {
  try {
    const data = await PracticeService.checkAnswer(req.user.id, req.body.question_id, req.body.selected_key);
    return ApiResponse.success(res, data, 'Answer checked');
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
