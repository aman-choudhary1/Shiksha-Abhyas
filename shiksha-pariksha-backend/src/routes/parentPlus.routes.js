const express   = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const ApiResponse = require('../utils/apiResponse');
const db          = require('../config/db');

/**
 * Parent Plus portal API (role: parent_plus).
 *
 * Children come from the existing parent_student_links table, so the existing
 * /api/parent/* endpoints (report, materials, notices) work for this role too.
 * Dates are returned as plain 'YYYY-MM-DD' strings.
 */
const router = express.Router();
router.use(authenticate, authorize('parent_plus'));

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

const CATEGORIES = ['general', 'academic', 'fee', 'transport', 'health', 'other'];
const PRESENT_LIKE = ['present', 'medical_leave', 'on_duty', 'permitted_leave'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_MONTH = /^\d{4}-\d{2}$/;

const text = (v, max) => {
  if (v === undefined || v === null) return '';
  return String(v).trim().slice(0, max);
};

// Express 4 does not catch async errors, so wrap every handler.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

/** Throws 403 unless [studentId] is one of this parent's children. */
async function assertLinked(parentId, studentId) {
  const id = parseInt(studentId, 10);
  if (!id) throw fail('Invalid child', 400);
  const r = await db.query(
    'SELECT 1 FROM parent_student_links WHERE parent_user_id = $1 AND student_user_id = $2',
    [parentId, id]
  );
  if (!r.rowCount) throw fail('This child is not linked to your account', 403);
  return id;
}

/** [first day, first day of next month) for a 'YYYY-MM' string (default: this month). */
function monthRange(month) {
  let y; let m;
  if (month) {
    if (!ISO_MONTH.test(month)) throw fail('month must look like 2026-12');
    [y, m] = month.split('-').map(Number);
    if (m < 1 || m > 12) throw fail('month must look like 2026-12');
  } else {
    const now = new Date();
    y = now.getFullYear();
    m = now.getMonth() + 1;
  }
  const pad = (n) => String(n).padStart(2, '0');
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return { label: `${y}-${pad(m)}`, from: `${y}-${pad(m)}-01`, to: `${ny}-${pad(nm)}-01` };
}

/** { working_days, present_days, percentage, counts } from [{status, n}] rows. */
function summarize(rows) {
  const counts = {};
  let total = 0;
  let present = 0;
  for (const r of rows) {
    counts[r.status] = r.n;
    total += r.n;
    if (PRESENT_LIKE.includes(r.status)) present += r.n;
  }
  return {
    working_days: total,
    present_days: present,
    percentage: total ? Math.round((present / total) * 10000) / 100 : null,
    counts,
  };
}

async function attendanceSummary(studentId, range) {
  const params = [studentId];
  let where = 'student_user_id = $1';
  if (range) {
    params.push(range.from, range.to);
    where += ' AND att_date >= $2 AND att_date < $3';
  }
  const r = await db.query(
    `SELECT status, COUNT(*)::int AS n FROM pp_attendance WHERE ${where} GROUP BY status`,
    params
  );
  return summarize(r.rows);
}

/** Calendar rows touching [from, to), ranges expanded into one row per day. */
async function calendarDays(from, to) {
  const r = await db.query(
    `SELECT to_char(d::date, 'YYYY-MM-DD') AS date, e.title, e.kind
       FROM pp_calendar_events e
       CROSS JOIN LATERAL generate_series(e.event_date, COALESCE(e.end_date, e.event_date), '1 day') AS d
      WHERE d::date >= $1 AND d::date < $2
      ORDER BY d::date, e.title`,
    [from, to]
  );
  return r.rows;
}

/** Class diary rows + this child's own rows. */
async function diaryFor(studentId, category, limit = 60) {
  const params = [studentId, limit];
  let cat = '';
  if (category) {
    params.push(category);
    cat = 'AND d.category = $3';
  }
  const r = await db.query(
    `SELECT d.id, d.category, d.subject, d.title, d.body,
            to_char(d.entry_date, 'YYYY-MM-DD') AS entry_date,
            (d.student_user_id IS NOT NULL) AS personal
       FROM pp_diary d
  LEFT JOIN student_profiles sp ON sp.user_id = $1
      WHERE (d.student_user_id = $1
             OR (d.student_user_id IS NULL
                 AND d.class_level = sp.class_level
                 AND (d.section IS NULL OR d.section = sp.section)))
        ${cat}
      ORDER BY d.entry_date DESC, d.id DESC
      LIMIT $2`,
    params
  );
  return r.rows;
}

// ── Home overview ─────────────────────────────────────────────
// GET /api/parent-plus/children/:id/overview
router.get('/children/:id/overview', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);

  const child = await db.query(
    `SELECT u.id, u.full_name, sp.class_level, sp.section, sp.school_name, sp.roll_number
       FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id
      WHERE u.id = $1`,
    [id]
  );
  const overall = await attendanceSummary(id, null);
  const today = await db.query(
    `SELECT status FROM pp_attendance WHERE student_user_id = $1 AND att_date = CURRENT_DATE`,
    [id]
  );
  // Streak: how many of the latest marked school days in a row were present.
  const recent = await db.query(
    `SELECT status FROM pp_attendance
      WHERE student_user_id = $1 AND att_date <= CURRENT_DATE
      ORDER BY att_date DESC LIMIT 90`,
    [id]
  );
  let streak = 0;
  for (const r of recent.rows) {
    if (!PRESENT_LIKE.includes(r.status)) break;
    streak += 1;
  }
  const diary = await diaryFor(id, null, 3);
  const upcoming = await db.query(
    `SELECT to_char(event_date, 'YYYY-MM-DD') AS date, title, kind
       FROM pp_calendar_events
      WHERE COALESCE(end_date, event_date) >= CURRENT_DATE
        AND NOT (kind = 'holiday' AND title IN ('Sunday', 'Second Saturday'))
      ORDER BY event_date LIMIT 4`
  );
  const open = await db.query(
    `SELECT COUNT(*)::int AS n FROM pp_requests WHERE parent_user_id = $1 AND status = 'active'`,
    [req.user.id]
  );
  const leaves = await db.query(
    `SELECT COUNT(*)::int AS n FROM pp_leaves
      WHERE parent_user_id = $1 AND student_user_id = $2 AND status = 'pending'`,
    [req.user.id, id]
  );
  const exam = await db.query(
    `SELECT exam_name, SUM(marks_obtained)::float AS got, SUM(max_marks)::float AS max
       FROM pp_marks WHERE student_user_id = $1
      GROUP BY class_level, exam_name, exam_date
      ORDER BY class_level DESC, exam_date DESC NULLS LAST LIMIT 1`,
    [id]
  );

  return ApiResponse.success(res, {
    child: child.rows[0],
    attendance: { overall, today: today.rows[0]?.status || null, streak },
    diary,
    upcoming: upcoming.rows,
    open_requests: open.rows[0].n,
    pending_leaves: leaves.rows[0].n,
    latest_exam: exam.rows[0]
      ? {
          name: exam.rows[0].exam_name,
          percentage: Math.round((exam.rows[0].got / exam.rows[0].max) * 10000) / 100,
        }
      : null,
  }, 'Overview fetched');
}));

// ── Attendance ────────────────────────────────────────────────
// GET /api/parent-plus/children/:id/attendance?month=2026-12
router.get('/children/:id/attendance', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const range = monthRange(req.query.month);

  const days = await db.query(
    `SELECT to_char(att_date, 'YYYY-MM-DD') AS date, status, remark
       FROM pp_attendance
      WHERE student_user_id = $1 AND att_date >= $2 AND att_date < $3
      ORDER BY att_date`,
    [id, range.from, range.to]
  );
  const first = await db.query(
    `SELECT to_char(MIN(att_date), 'YYYY-MM') AS first FROM pp_attendance WHERE student_user_id = $1`,
    [id]
  );

  return ApiResponse.success(res, {
    month: range.label,
    first_month: first.rows[0].first,
    overall: await attendanceSummary(id, null),
    summary: await attendanceSummary(id, range),
    days: days.rows,
    holidays: (await calendarDays(range.from, range.to)).filter((d) => d.kind === 'holiday'),
  }, 'Attendance fetched');
}));

// ── School calendar ───────────────────────────────────────────
// GET /api/parent-plus/calendar?month=2026-12
router.get('/calendar', wrap(async (req, res) => {
  const range = monthRange(req.query.month);
  return ApiResponse.success(res, {
    month: range.label,
    events: await calendarDays(range.from, range.to),
  }, 'Calendar fetched');
}));

// ── Diary ─────────────────────────────────────────────────────
// GET /api/parent-plus/children/:id/diary?category=homework
router.get('/children/:id/diary', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const category = req.query.category ? String(req.query.category) : null;
  if (category && !['homework', 'indiscipline', 'low_attendance', 'notice', 'activity'].includes(category)) {
    throw fail('Unknown category');
  }
  return ApiResponse.success(res, { entries: await diaryFor(id, category) }, 'Diary fetched');
}));

// ── Marks & grades ────────────────────────────────────────────
// GET /api/parent-plus/children/:id/marks
router.get('/children/:id/marks', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `SELECT class_level, exam_name, to_char(exam_date, 'YYYY-MM-DD') AS exam_date, subject,
            marks_obtained::float AS marks_obtained, max_marks::float AS max_marks, grade
       FROM pp_marks WHERE student_user_id = $1
      ORDER BY class_level DESC, exam_date DESC NULLS LAST, exam_name, subject`,
    [id]
  );
  const exams = new Map();
  for (const row of r.rows) {
    const key = `${row.class_level}|${row.exam_name}`;
    if (!exams.has(key)) {
      exams.set(key, {
        class_level: row.class_level, exam_name: row.exam_name, exam_date: row.exam_date,
        got: 0, max: 0, subjects: [],
      });
    }
    const e = exams.get(key);
    e.got += row.marks_obtained;
    e.max += row.max_marks;
    e.subjects.push({
      subject: row.subject,
      marks_obtained: row.marks_obtained,
      max_marks: row.max_marks,
      grade: row.grade,
    });
  }
  return ApiResponse.success(res, {
    exams: [...exams.values()].map((e) => ({
      class_level: e.class_level,
      exam_name: e.exam_name,
      exam_date: e.exam_date,
      total_obtained: e.got,
      total_max: e.max,
      percentage: Math.round((e.got / e.max) * 10000) / 100,
      subjects: e.subjects,
    })),
  }, 'Marks fetched');
}));

// ── Child profile + school ────────────────────────────────────
// GET /api/parent-plus/children/:id/profile
router.get('/children/:id/profile', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `SELECT u.id, u.full_name, sp.class_level, sp.section, sp.roll_number, sp.school_name, sp.board,
            d.admission_no, to_char(d.dob, 'YYYY-MM-DD') AS dob, d.gender, d.blood_group,
            d.mother_tongue, d.permanent_address, d.correspondence_address,
            d.class_teacher_name, d.class_teacher_phone
       FROM users u
  LEFT JOIN student_profiles   sp ON sp.user_id = u.id
  LEFT JOIN pp_student_details d  ON d.student_user_id = u.id
      WHERE u.id = $1`,
    [id]
  );
  const school = await db.query('SELECT * FROM pp_school WHERE id = 1');
  return ApiResponse.success(res, { student: r.rows[0], school: school.rows[0] || null }, 'Profile fetched');
}));

// ── Achievements ──────────────────────────────────────────────
// GET /api/parent-plus/children/:id/achievements
router.get('/children/:id/achievements', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `SELECT id, title, description, category, to_char(awarded_on, 'YYYY-MM-DD') AS awarded_on
       FROM pp_achievements WHERE student_user_id = $1 ORDER BY awarded_on DESC`,
    [id]
  );
  return ApiResponse.success(res, { achievements: r.rows }, 'Achievements fetched');
}));

// ── Authorised pick-up persons ────────────────────────────────
// GET /api/parent-plus/children/:id/authorized-persons
router.get('/children/:id/authorized-persons', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `SELECT id, name, relation, phone, address FROM pp_authorized_persons
      WHERE student_user_id = $1 AND is_active = TRUE ORDER BY id`,
    [id]
  );
  return ApiResponse.success(res, { persons: r.rows }, 'Authorised persons fetched');
}));

// POST /api/parent-plus/children/:id/authorized-persons { name, relation, phone?, address? }
router.post('/children/:id/authorized-persons', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const name = text(req.body.name, 120);
  const relation = text(req.body.relation, 40);
  const phone = text(req.body.phone, 20);
  if (!name || !relation) throw fail('Name and relation are required');
  if (phone && !/^[0-9+\-\s]{7,20}$/.test(phone)) throw fail('Enter a valid phone number');
  const count = await db.query(
    'SELECT COUNT(*)::int AS n FROM pp_authorized_persons WHERE student_user_id = $1 AND is_active = TRUE',
    [id]
  );
  if (count.rows[0].n >= 6) throw fail('You can add up to 6 authorised persons');
  const r = await db.query(
    `INSERT INTO pp_authorized_persons (student_user_id, name, relation, phone, address)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, name, relation, phone, address`,
    [id, name, relation, phone || null, text(req.body.address, 300) || null]
  );
  return ApiResponse.created(res, r.rows[0], 'Person added');
}));

// DELETE /api/parent-plus/children/:id/authorized-persons/:personId
router.delete('/children/:id/authorized-persons/:personId', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `UPDATE pp_authorized_persons SET is_active = FALSE
      WHERE id = $1 AND student_user_id = $2 AND is_active = TRUE`,
    [parseInt(req.params.personId, 10) || 0, id]
  );
  if (!r.rowCount) return ApiResponse.notFound(res, 'Person not found');
  return ApiResponse.success(res, null, 'Person removed');
}));


// ── Syllabus ──────────────────────────────────────────────────
// GET /api/parent-plus/children/:id/syllabus
router.get('/children/:id/syllabus', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `SELECT s.subject, s.unit_no, s.unit_title, s.topics, s.term
       FROM pp_syllabus s
       JOIN student_profiles sp ON sp.class_level = s.class_level
      WHERE sp.user_id = $1
      ORDER BY s.subject, s.unit_no`,
    [id]
  );
  const subjects = new Map();
  for (const row of r.rows) {
    if (!subjects.has(row.subject)) subjects.set(row.subject, { subject: row.subject, units: [] });
    subjects.get(row.subject).units.push({
      unit_no: row.unit_no, title: row.unit_title, topics: row.topics, term: row.term,
    });
  }
  const cls = await db.query('SELECT class_level FROM student_profiles WHERE user_id = $1', [id]);
  return ApiResponse.success(res, {
    class_level: cls.rows[0]?.class_level ?? null,
    subjects: [...subjects.values()],
  }, 'Syllabus fetched');
}));

// ── Learning feedback ─────────────────────────────────────────
// GET /api/parent-plus/children/:id/feedback
router.get('/children/:id/feedback', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `SELECT id, subject, teacher_name, rating, strengths, next_steps, term,
            to_char(feedback_date, 'YYYY-MM-DD') AS feedback_date
       FROM pp_feedback WHERE student_user_id = $1
      ORDER BY feedback_date DESC, subject`,
    [id]
  );
  return ApiResponse.success(res, { feedback: r.rows }, 'Feedback fetched');
}));

// ── Co-curricular activities ──────────────────────────────────
// GET /api/parent-plus/children/:id/co-curricular
router.get('/children/:id/co-curricular', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `SELECT id, name, category, role_or_level, description,
            to_char(activity_date, 'YYYY-MM-DD') AS activity_date
       FROM pp_activities WHERE student_user_id = $1
      ORDER BY activity_date DESC`,
    [id]
  );
  return ApiResponse.success(res, { activities: r.rows }, 'Activities fetched');
}));

// ── Gallery ───────────────────────────────────────────────────
// GET /api/parent-plus/children/:id/gallery — whole-school and the child's class photos
router.get('/children/:id/gallery', wrap(async (req, res) => {
  const id = await assertLinked(req.user.id, req.params.id);
  const r = await db.query(
    `SELECT g.id, g.title, g.caption, g.image_url,
            to_char(g.event_date, 'YYYY-MM-DD') AS event_date
       FROM pp_gallery g
  LEFT JOIN student_profiles sp ON sp.user_id = $1
      WHERE g.class_level IS NULL OR g.class_level = sp.class_level
      ORDER BY g.event_date DESC, g.id DESC LIMIT 60`,
    [id]
  );
  return ApiResponse.success(res, { photos: r.rows }, 'Gallery fetched');
}));

// ── Add another child ─────────────────────────────────────────
const linkLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 10 : 100,
  message: { success: false, message: 'Too many attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/parent-plus/children/link { admission_no, dob: 'YYYY-MM-DD' }
router.post('/children/link', linkLimiter, wrap(async (req, res) => {
  const admissionNo = text(req.body.admission_no, 30);
  const dob = text(req.body.dob, 10);
  if (!admissionNo || !ISO_DATE.test(dob)) throw fail('Enter the student ID and date of birth');

  const found = await db.query(
    `SELECT u.id, u.full_name FROM pp_student_details d
       JOIN users u ON u.id = d.student_user_id AND u.role = 'student' AND u.is_active
      WHERE LOWER(d.admission_no) = LOWER($1) AND d.dob = $2`,
    [admissionNo, dob]
  );
  // One message for "no such student" and "wrong date", so IDs cannot be guessed.
  if (!found.rowCount) throw fail('These details do not match the school record', 404);

  const ins = await db.query(
    `INSERT INTO parent_student_links (parent_user_id, student_user_id, relation)
     VALUES ($1, $2, 'guardian') ON CONFLICT DO NOTHING`,
    [req.user.id, found.rows[0].id]
  );
  if (!ins.rowCount) throw fail('This child is already added to your account', 409);
  return ApiResponse.created(res, { id: found.rows[0].id, full_name: found.rows[0].full_name }, 'Child added');
}));

// ── School communication (requests) ───────────────────────────
// GET /api/parent-plus/requests?status=active
router.get('/requests', wrap(async (req, res) => {
  const status = req.query.status ? String(req.query.status) : null;
  if (status && !['active', 'resolved', 'closed'].includes(status)) throw fail('Unknown status');
  const params = [req.user.id];
  let st = '';
  if (status) {
    params.push(status);
    st = 'AND r.status = $2';
  }
  const r = await db.query(
    `SELECT r.id, r.category, r.subject, r.status, r.student_user_id,
            u.full_name AS student_name,
            r.created_at, r.updated_at,
            (SELECT message FROM pp_request_messages m WHERE m.request_id = r.id
              ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_message,
            (SELECT sender FROM pp_request_messages m WHERE m.request_id = r.id
              ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_sender
       FROM pp_requests r JOIN users u ON u.id = r.student_user_id
      WHERE r.parent_user_id = $1 ${st}
      ORDER BY r.updated_at DESC LIMIT 100`,
    params
  );
  return ApiResponse.success(res, { requests: r.rows }, 'Requests fetched');
}));

// POST /api/parent-plus/requests { student_id, category, subject, message }
router.post('/requests', wrap(async (req, res) => {
  const studentId = await assertLinked(req.user.id, req.body.student_id);
  const category = CATEGORIES.includes(req.body.category) ? req.body.category : 'general';
  const subject = text(req.body.subject, 200);
  const message = text(req.body.message, 2000);
  if (!subject) throw fail('Please add a subject');
  if (!message) throw fail('Please write your message');

  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const r = await client.query(
      `INSERT INTO pp_requests (parent_user_id, student_user_id, category, subject)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [req.user.id, studentId, category, subject]
    );
    await client.query(
      `INSERT INTO pp_request_messages (request_id, sender, message) VALUES ($1, 'parent', $2)`,
      [r.rows[0].id, message]
    );
    await client.query('COMMIT');
    return ApiResponse.created(res, { id: r.rows[0].id }, 'Your request was sent to the school');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

async function ownRequest(parentId, requestId) {
  const r = await db.query(
    `SELECT r.id, r.category, r.subject, r.status, r.created_at, r.updated_at,
            r.student_user_id, u.full_name AS student_name
       FROM pp_requests r JOIN users u ON u.id = r.student_user_id
      WHERE r.id = $1 AND r.parent_user_id = $2`,
    [parseInt(requestId, 10) || 0, parentId]
  );
  return r.rows[0] || null;
}

// GET /api/parent-plus/requests/:id — the request with its messages
router.get('/requests/:id', wrap(async (req, res) => {
  const request = await ownRequest(req.user.id, req.params.id);
  if (!request) return ApiResponse.notFound(res, 'Request not found');
  const m = await db.query(
    `SELECT id, sender, message, created_at FROM pp_request_messages
      WHERE request_id = $1 ORDER BY created_at, id`,
    [request.id]
  );
  return ApiResponse.success(res, { request, messages: m.rows }, 'Request fetched');
}));

// POST /api/parent-plus/requests/:id/messages { message }
router.post('/requests/:id/messages', wrap(async (req, res) => {
  const request = await ownRequest(req.user.id, req.params.id);
  if (!request) return ApiResponse.notFound(res, 'Request not found');
  if (request.status === 'closed') throw fail('This request is closed');
  const message = text(req.body.message, 2000);
  if (!message) throw fail('Please write your message');
  await db.query(
    `INSERT INTO pp_request_messages (request_id, sender, message) VALUES ($1, 'parent', $2)`,
    [request.id, message]
  );
  // A reply on a resolved request opens it again.
  await db.query(`UPDATE pp_requests SET status = 'active', updated_at = NOW() WHERE id = $1`, [request.id]);
  return ApiResponse.created(res, null, 'Message sent');
}));

// POST /api/parent-plus/requests/:id/close
router.post('/requests/:id/close', wrap(async (req, res) => {
  const request = await ownRequest(req.user.id, req.params.id);
  if (!request) return ApiResponse.notFound(res, 'Request not found');
  await db.query(`UPDATE pp_requests SET status = 'closed', updated_at = NOW() WHERE id = $1`, [request.id]);
  return ApiResponse.success(res, null, 'Request closed');
}));

// ── Leave applications ────────────────────────────────────────
// GET /api/parent-plus/leaves
router.get('/leaves', wrap(async (req, res) => {
  const r = await db.query(
    `SELECT l.id, l.student_user_id, u.full_name AS student_name,
            to_char(l.from_date, 'YYYY-MM-DD') AS from_date,
            to_char(l.to_date, 'YYYY-MM-DD')   AS to_date,
            l.reason, l.status, l.school_note, l.created_at
       FROM pp_leaves l JOIN users u ON u.id = l.student_user_id
      WHERE l.parent_user_id = $1 ORDER BY l.created_at DESC LIMIT 100`,
    [req.user.id]
  );
  return ApiResponse.success(res, { leaves: r.rows }, 'Leaves fetched');
}));

// POST /api/parent-plus/leaves { student_id, from_date, to_date, reason }
router.post('/leaves', wrap(async (req, res) => {
  const studentId = await assertLinked(req.user.id, req.body.student_id);
  const from = text(req.body.from_date, 10);
  const to = text(req.body.to_date, 10);
  const reason = text(req.body.reason, 1000);
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) throw fail('Choose the leave dates');
  if (to < from) throw fail('The last day cannot be before the first day');
  if (!reason) throw fail('Please give a reason');
  const span = (new Date(to) - new Date(from)) / 86400000;
  if (span > 60) throw fail('A leave can be at most 60 days');
  const overlap = await db.query(
    `SELECT 1 FROM pp_leaves
      WHERE student_user_id = $1 AND status <> 'rejected' AND from_date <= $3 AND to_date >= $2`,
    [studentId, from, to]
  );
  if (overlap.rowCount) throw fail('A leave is already applied for some of these dates');
  const r = await db.query(
    `INSERT INTO pp_leaves (parent_user_id, student_user_id, from_date, to_date, reason)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [req.user.id, studentId, from, to, reason]
  );
  return ApiResponse.created(res, { id: r.rows[0].id }, 'Leave application sent');
}));

module.exports = router;
