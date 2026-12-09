const express = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const ApiResponse = require('../utils/apiResponse');
const db          = require('../config/db');

/**
 * Admin tools that feed the Student Plus portal: mark attendance, post diary
 * entries and calendar events, enter marks, answer requests and decide leaves.
 * Mounted at /api/admin/student-plus.
 */
const router = express.Router();
router.use(authenticate, authorize('admin'));

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const text = (v, max) => (v === undefined || v === null ? '' : String(v).trim().slice(0, max));
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (v, label) => {
  const s = text(v, 10);
  if (!ISO_DATE.test(s)) throw fail(`${label} must look like 2026-12-31`);
  return s;
};

const STATUSES = ['present', 'absent', 'leave', 'medical_leave', 'on_duty', 'permitted_leave'];

// PUT /attendance { entries: [{ student_id, date, status, remark? }, ...] }
router.put('/attendance', wrap(async (req, res) => {
  const entries = Array.isArray(req.body.entries) ? req.body.entries : [req.body];
  if (!entries.length || entries.length > 500) throw fail('Send between 1 and 500 entries');
  for (const e of entries) {
    const studentId = parseInt(e.student_id, 10);
    if (!studentId) throw fail('student_id is required');
    if (!STATUSES.includes(e.status)) throw fail(`status must be one of ${STATUSES.join(', ')}`);
    await db.query(
      `INSERT INTO pp_attendance (student_user_id, att_date, status, remark)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (student_user_id, att_date)
       DO UPDATE SET status = EXCLUDED.status, remark = EXCLUDED.remark`,
      [studentId, date(e.date, 'date'), e.status, text(e.remark, 300) || null]
    );
  }
  return ApiResponse.success(res, { saved: entries.length }, 'Attendance saved');
}));

// POST /calendar { event_date, end_date?, title, kind }
router.post('/calendar', wrap(async (req, res) => {
  const kind = ['holiday', 'event', 'exam', 'meeting'].includes(req.body.kind) ? req.body.kind : 'event';
  const title = text(req.body.title, 200);
  if (!title) throw fail('title is required');
  const end = req.body.end_date ? date(req.body.end_date, 'end_date') : null;
  const r = await db.query(
    `INSERT INTO pp_calendar_events (event_date, end_date, title, kind)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (event_date, title) DO UPDATE SET end_date = EXCLUDED.end_date, kind = EXCLUDED.kind
     RETURNING id`,
    [date(req.body.event_date, 'event_date'), end, title, kind]
  );
  return ApiResponse.created(res, { id: r.rows[0].id }, 'Calendar updated');
}));

// POST /diary { class_level, section?, student_id?, category, subject?, title, body?, entry_date? }
router.post('/diary', wrap(async (req, res) => {
  const category = req.body.category;
  if (!['homework', 'indiscipline', 'low_attendance', 'notice', 'activity'].includes(category)) throw fail('Unknown category');
  const title = text(req.body.title, 200);
  if (!title) throw fail('title is required');
  const studentId = parseInt(req.body.student_id, 10) || null;
  const classLevel = parseInt(req.body.class_level, 10) || null;
  if (!studentId && !classLevel) throw fail('Give class_level (for a class) or student_id (for one student)');
  const r = await db.query(
    `INSERT INTO pp_diary (class_level, section, student_user_id, category, subject, title, body, entry_date, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::date, CURRENT_DATE), $9) RETURNING id`,
    [
      classLevel,
      text(req.body.section, 5) || null,
      studentId,
      category,
      text(req.body.subject, 80) || null,
      title,
      text(req.body.body, 2000) || null,
      req.body.entry_date ? date(req.body.entry_date, 'entry_date') : null,
      req.user.id,
    ]
  );
  return ApiResponse.created(res, { id: r.rows[0].id }, 'Diary entry added');
}));

// POST /marks { student_id, class_level?, exam_name, exam_date?, subject, marks_obtained, max_marks, grade? }
router.post('/marks', wrap(async (req, res) => {
  const studentId = parseInt(req.body.student_id, 10);
  const got = Number(req.body.marks_obtained);
  const max = Number(req.body.max_marks);
  const exam = text(req.body.exam_name, 80);
  const subject = text(req.body.subject, 80);
  if (!studentId || !exam || !subject) throw fail('student_id, exam_name and subject are required');
  if (!(max > 0) || !(got >= 0) || got > max) throw fail('Marks must be between 0 and the maximum');
  // The class defaults to the student's current class.
  const cls = parseInt(req.body.class_level, 10)
    || (await db.query('SELECT class_level FROM student_profiles WHERE user_id = $1', [studentId])).rows[0]?.class_level
    || 0;
  await db.query(
    `INSERT INTO pp_marks (student_user_id, class_level, exam_name, exam_date, subject, marks_obtained, max_marks, grade)
     VALUES ($1, $8, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (student_user_id, class_level, exam_name, subject)
     DO UPDATE SET marks_obtained = EXCLUDED.marks_obtained, max_marks = EXCLUDED.max_marks,
                   grade = EXCLUDED.grade, exam_date = EXCLUDED.exam_date`,
    [studentId, exam, req.body.exam_date ? date(req.body.exam_date, 'exam_date') : null, subject, got, max,
     text(req.body.grade, 5) || null, cls]
  );
  return ApiResponse.success(res, null, 'Marks saved');
}));

// POST /requests/:id/reply { message, status? } — the school answers a parent's request
router.post('/requests/:id/reply', wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10) || 0;
  const message = text(req.body.message, 2000);
  if (!message) throw fail('message is required');
  const status = ['active', 'resolved', 'closed'].includes(req.body.status) ? req.body.status : 'resolved';
  const r = await db.query('SELECT id FROM pp_requests WHERE id = $1', [id]);
  if (!r.rowCount) return ApiResponse.notFound(res, 'Request not found');
  await db.query(
    `INSERT INTO pp_request_messages (request_id, sender, message) VALUES ($1, 'school', $2)`,
    [id, message]
  );
  await db.query('UPDATE pp_requests SET status = $2, updated_at = NOW() WHERE id = $1', [id, status]);
  return ApiResponse.success(res, null, 'Reply sent');
}));

// PUT /leaves/:id { status: approved|rejected, school_note? }
router.put('/leaves/:id', wrap(async (req, res) => {
  if (!['approved', 'rejected'].includes(req.body.status)) throw fail('status must be approved or rejected');
  const r = await db.query(
    'UPDATE pp_leaves SET status = $2, school_note = $3 WHERE id = $1 RETURNING id',
    [parseInt(req.params.id, 10) || 0, req.body.status, text(req.body.school_note, 500) || null]
  );
  if (!r.rowCount) return ApiResponse.notFound(res, 'Leave not found');
  return ApiResponse.success(res, null, 'Leave updated');
}));

// PUT /students/:id/details { admission_no, dob, gender, blood_group, ... }
router.put('/students/:id/details', wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10) || 0;
  const b = req.body;
  const u = await db.query(`SELECT 1 FROM users WHERE id = $1 AND role = 'student'`, [id]);
  if (!u.rowCount) return ApiResponse.notFound(res, 'Student not found');
  await db.query(
    `INSERT INTO pp_student_details (student_user_id, admission_no, dob, gender, blood_group, mother_tongue,
        permanent_address, correspondence_address, class_teacher_name, class_teacher_phone)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (student_user_id) DO UPDATE SET
        admission_no = EXCLUDED.admission_no, dob = EXCLUDED.dob, gender = EXCLUDED.gender,
        blood_group = EXCLUDED.blood_group, mother_tongue = EXCLUDED.mother_tongue,
        permanent_address = EXCLUDED.permanent_address,
        correspondence_address = EXCLUDED.correspondence_address,
        class_teacher_name = EXCLUDED.class_teacher_name,
        class_teacher_phone = EXCLUDED.class_teacher_phone`,
    [id, text(b.admission_no, 30) || null, b.dob ? date(b.dob, 'dob') : null, text(b.gender, 10) || null,
     text(b.blood_group, 5) || null, text(b.mother_tongue, 40) || null, text(b.permanent_address, 500) || null,
     text(b.correspondence_address, 500) || null, text(b.class_teacher_name, 120) || null,
     text(b.class_teacher_phone, 20) || null]
  );
  return ApiResponse.success(res, null, 'Student details saved');
}));

// PUT /school { name, region, phone, email, website, address, ... }
router.put('/school', wrap(async (req, res) => {
  const b = req.body;
  const name = text(b.name, 200);
  if (!name) throw fail('name is required');
  await db.query(
    `INSERT INTO pp_school (id, name, region, phone, email, website, address, udise_code, board_affiliation, established)
     VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, region = EXCLUDED.region, phone = EXCLUDED.phone,
        email = EXCLUDED.email, website = EXCLUDED.website, address = EXCLUDED.address,
        udise_code = EXCLUDED.udise_code, board_affiliation = EXCLUDED.board_affiliation,
        established = EXCLUDED.established, updated_at = NOW()`,
    [name, text(b.region, 100) || null, text(b.phone, 30) || null, text(b.email, 150) || null,
     text(b.website, 200) || null, text(b.address, 500) || null, text(b.udise_code, 30) || null,
     text(b.board_affiliation, 50) || null, text(b.established, 20) || null]
  );
  return ApiResponse.success(res, null, 'School profile saved');
}));

module.exports = router;
