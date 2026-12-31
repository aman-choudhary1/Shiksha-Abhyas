/**
 * Test reports for the upper roles: who took which test and how they scored.
 *   admin    - everyone (Developer and State login through VSK, or a local admin)
 *   district - only staff of their own district (users.district_cd from the VSK sign-in)
 * Only submitted / timed-out attempts count; a test still in progress is not a result.
 */
const express = require('express');
const ExcelJS = require('exceljs');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const ApiResponse = require('../utils/apiResponse');
const db = require('../config/db');
const AnalyticsService = require('../services/analytics.service');
const InsightsService = require('../services/insights.service');
const ReportCenter = require('../services/reportCenter.service');

const router = express.Router();
router.use(authenticate, authorize('admin', 'district'));

// A district account is pinned to its own district here, whatever the query string says.
router.use(async (req, res, next) => {
  try {
    req.scopeDistrict = null;
    if (req.user.role !== 'district') return next();
    const r = await db.query('SELECT district_cd FROM users WHERE id = $1 AND is_active = true', [req.user.id]);
    if (!r.rows[0]?.district_cd) return ApiResponse.forbidden(res, 'Your account is not linked to a district.');
    req.scopeDistrict = r.rows[0].district_cd;
    return next();
  } catch (err) { return next(err); }
});

// GET /reports/analytics: the admin dashboard numbers. A district login gets its own district only;
// an admin can pass ?district= to look at one district.
router.get('/analytics', async (req, res, next) => {
  try {
    const query = req.scopeDistrict ? { ...req.query, district: req.scopeDistrict } : req.query;
    return ApiResponse.success(res, await AnalyticsService.overview(query), 'Analytics fetched');
  } catch (err) { next(err); }
});

// GET /reports/insights: who takes tests, practises, does both or neither, and questions answered in all
router.get('/insights', async (req, res, next) => {
  try {
    const query = req.scopeDistrict ? { ...req.query, district: req.scopeDistrict } : req.query;
    return ApiResponse.success(res, await InsightsService.overview(query), 'Insights fetched');
  } catch (err) { next(err); }
});

// ── DOWNLOAD CENTRE: every report of the project, for the admin only ─────────
const center = express.Router();
center.use(authorize('admin'));

// The list of reports and the choices for the filters
center.get('/', async (req, res, next) => {
  try { return ApiResponse.success(res, await ReportCenter.catalog(), 'Reports fetched'); } catch (err) { next(err); }
});
// Every summary report in one workbook, a sheet for each
center.get('/workbook', async (req, res, next) => {
  try { await ReportCenter.workbook(req.query, res); } catch (err) { next(err); }
});
// First rows of a report and how many there are; limit up to 5,000 for the printable copy
center.get('/:id', async (req, res, next) => {
  try { return ApiResponse.success(res, await ReportCenter.preview(req.params.id, req.query), 'Report fetched'); } catch (err) { next(err); }
});
center.get('/:id/download', async (req, res, next) => {
  try { await ReportCenter.download(req.params.id, req.query, res); } catch (err) { next(err); }
});
router.use('/center', center);

const STAFF_GROUPS = ['REGULAR', 'SAGES', 'GUEST', 'NAGAR_NIGAM', 'OTHER'];
const VSK_ROLES = ['Teacher', 'headMaster', 'nonTeaching'];

// FROM + WHERE shared by every report. Returns { from, params } with $n placeholders numbered.
function scoped(req) {
  const q = req.query;
  const params = [];
  const where = [`ta.status <> 'in_progress'`, `u.role = 'teacher'`];
  const add = (sql, val) => { params.push(val); where.push(sql.replace('?', `$${params.length}`)); };

  const district = req.scopeDistrict || (q.district ? String(q.district).trim() : '');
  if (district) add('u.district_cd = ?', district);
  if (q.test_id && /^\d+$/.test(q.test_id)) add('ta.test_id = ?', q.test_id);
  if (STAFF_GROUPS.includes(q.staff_group)) add('u.staff_group = ?', q.staff_group);
  if (VSK_ROLES.includes(q.vsk_role)) add('u.vsk_role = ?', q.vsk_role);
  if (q.search && String(q.search).trim()) {
    const like = `%${String(q.search).trim().replace(/[\\%_]/g, '\\$&')}%`;
    params.push(like);
    where.push(`(u.full_name ILIKE $${params.length} OR u.sso_login ILIKE $${params.length} OR u.school_name ILIKE $${params.length} OR u.udise_code ILIKE $${params.length})`);
  }
  const from = `FROM test_attempts ta
                JOIN users u           ON u.id  = ta.user_id
                JOIN practice_tests pt ON pt.id = ta.test_id
               WHERE ${where.join(' AND ')}`;
  return { from, params };
}

// GET /api/reports/summary — totals, per test, per staff group (same filters as the list)
router.get('/summary', async (req, res, next) => {
  try {
    const { from, params } = scoped(req);
    const [totals, byTest, byGroup, tests, districts] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS attempts, COUNT(DISTINCT ta.user_id)::int AS people,
                       ROUND(AVG(ta.percentage), 1)::float AS avg_percentage ${from}`, params),
      db.query(`SELECT pt.id AS test_id, pt.title, COUNT(*)::int AS attempts, COUNT(DISTINCT ta.user_id)::int AS people,
                       ROUND(AVG(ta.percentage), 1)::float AS avg_percentage ${from}
                 GROUP BY pt.id, pt.title ORDER BY pt.id DESC`, params),
      db.query(`SELECT COALESCE(u.staff_group, 'UNKNOWN') AS staff_group, COUNT(*)::int AS attempts,
                       COUNT(DISTINCT ta.user_id)::int AS people, ROUND(AVG(ta.percentage), 1)::float AS avg_percentage ${from}
                 GROUP BY 1 ORDER BY people DESC`, params),
      // Dropdown of every test with results in this scope, regardless of the test filter
      db.query(`SELECT DISTINCT pt.id, pt.title
                  FROM test_attempts ta JOIN users u ON u.id = ta.user_id JOIN practice_tests pt ON pt.id = ta.test_id
                 WHERE ta.status <> 'in_progress' AND u.role = 'teacher' AND ($1::text IS NULL OR u.district_cd = $1)
                 ORDER BY pt.id DESC`, [req.scopeDistrict]),
      req.scopeDistrict ? { rows: [] }
        : db.query(`SELECT DISTINCT district_cd FROM users WHERE role = 'teacher' AND district_cd IS NOT NULL ORDER BY district_cd`),
    ]);
    return ApiResponse.success(res, {
      totals: totals.rows[0], byTest: byTest.rows, byStaffGroup: byGroup.rows, tests: tests.rows,
      districts: districts.rows.map((d) => d.district_cd),
      scopeDistrict: req.scopeDistrict,
    }, 'Report summary');
  } catch (err) { next(err); }
});

const ROW_SQL = `ta.id, ta.test_id, pt.title AS test_title, u.full_name, u.sso_login AS login_id, u.vsk_role, u.staff_group,
                 u.school_name, u.udise_code, u.district_cd,
                 ta.score, ta.total_marks, ta.percentage::float AS percentage, ta.status, ta.time_taken_sec, ta.submitted_at,
                 ta.counted_marks, ta.raw_percentage::float AS raw_percentage,
                 (SELECT name FROM subjects WHERE id = ta.skipped_subject_id) AS skipped_subject,
                 ta.is_exam, ta.violations, ta.submit_reason`;

// GET /api/reports/attempts?page&limit — one row per submitted attempt, newest first
router.get('/attempts', async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const { from, params } = scoped(req);
    const [rows, count] = await Promise.all([
      db.query(`SELECT ${ROW_SQL} ${from} ORDER BY ta.submitted_at DESC NULLS LAST, ta.id DESC
                LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params),
      db.query(`SELECT COUNT(*)::int AS n ${from}`, params),
    ]);
    return ApiResponse.success(res, { rows: rows.rows, total: count.rows[0].n, page, limit }, 'Attempts fetched');
  } catch (err) { next(err); }
});

const EXPORT_LIMIT = 50000;

// GET /api/reports/attempts/export — the same rows as the list, as an Excel file
router.get('/attempts/export', async (req, res, next) => {
  try {
    const { from, params } = scoped(req);
    const { rows } = await db.query(
      `SELECT ${ROW_SQL} ${from} ORDER BY pt.id, ta.submitted_at DESC NULLS LAST LIMIT ${EXPORT_LIMIT}`, params);

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Test results');
    ws.columns = [
      { header: 'Login ID', key: 'login_id', width: 16 },
      { header: 'Name', key: 'full_name', width: 28 },
      { header: 'VSK role', key: 'vsk_role', width: 14 },
      { header: 'Staff group', key: 'staff_group', width: 14 },
      { header: 'School', key: 'school_name', width: 36 },
      { header: 'UDISE', key: 'udise_code', width: 14 },
      { header: 'District code', key: 'district_cd', width: 13 },
      { header: 'Test', key: 'test_title', width: 34 },
      { header: 'Score', key: 'score', width: 8 },
      { header: 'Out of', key: 'total_marks', width: 8 },
      { header: 'Percentage', key: 'percentage', width: 11 },
      { header: 'Subject not attempted', key: 'skipped_subject', width: 20 },
      { header: 'Whole paper %', key: 'raw_percentage', width: 13 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Time taken (min)', key: 'minutes', width: 15 },
      { header: 'Submitted (IST)', key: 'submitted', width: 20 },
      { header: 'Exam Centre', key: 'exam', width: 12 },
      { header: 'Exam warnings', key: 'violations', width: 14 },
      { header: 'How it was submitted', key: 'how', width: 22 },
    ];
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    for (const r of rows) {
      ws.addRow({
        ...r,
        total_marks: r.skipped_subject ? r.counted_marks : r.total_marks,
        minutes: r.time_taken_sec == null ? null : Math.round(r.time_taken_sec / 6) / 10,
        submitted: r.submitted_at ? new Date(r.submitted_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '',
        exam: r.is_exam ? 'Yes' : 'No',
        violations: r.is_exam ? r.violations : null,
        how: !r.is_exam ? '' : ({ manual: 'By the teacher', time: 'Time over', violations: 'Too many warnings' }[r.submit_reason] || ''),
      });
    }

    const stamp = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Shiksha-Abhyas_Test-Results_${stamp}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) { next(err); }
});

module.exports = router;
