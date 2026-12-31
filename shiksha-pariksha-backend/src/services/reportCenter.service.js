const ExcelJS = require('exceljs');
const db = require('../config/db');
const Insights = require('./insights.service');

/*
 * Download centre: every report the project can give, in one list.
 *
 * A report is { id, section, title, about, filters, columns, build }. `build(c)` returns the SQL;
 * c.p(value) adds a parameter and gives its $n, c.period(column) limits a date to the chosen period.
 * To add a report, add an entry to REPORTS: the page, the preview and the downloads follow from it.
 *
 * Reports with personal: true hold names and contact details. summary: true ones also make up the
 * full project workbook.
 */

const MAX_ROWS = 200000;
const PREVIEW_MAX = 5000;
const { LEARNERS, attempts, PRACTICE, PEOPLE, ACTIVE, LOCAL } = Insights.SQL;
const run = (sql, params) => (db.reportQuery || db.query)(sql, params).then((r) => r.rows);
const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

const ROLES = { teacher: 'Teacher', student: 'Student', parent: 'Parent', student_plus: 'Student Plus' };
const STAFF_GROUPS = { REGULAR: 'Regular', SAGES: 'SAGES', GUEST: 'Guest', NAGAR_NIGAM: 'Nagar Nigam', OTHER: 'Other' };
const VSK_ROLES = { Teacher: 'Teaching', headMaster: 'Head master', nonTeaching: 'Non-teaching' };
const GROUPS = {
  test_only: 'Tests only', both: 'Tests and practice', practice_only: 'Practice only',
  started_only: 'Started a test, did not submit', signed_in_only: 'Signed in, nothing yet', never_signed_in: 'Never signed in',
};
// For choosing people: the six groups, and everyone who started anything
const GROUP_CHOICES = { active: 'Started a test or practice (all)', ...GROUPS };
const ISSUES = { wrong_answer: 'Wrong answer', question_error: 'Mistake in the question', option_error: 'Mistake in the options', translation: 'Translation', other: 'Other' };
const STATUS = { open: 'Open', fixed: 'Fixed', rejected: 'Not a mistake' };
const APPROVAL = { pending: 'Waiting for approval', approved: 'Approved', rejected: 'Rejected' };
const yes = { true: 'Yes', false: 'No' };

// [key, heading, width, type, labels]; type: text (default) | long | int | dec | pct | datetime
const PERSON = [
  ['full_name', 'Name', 28], ['login_id', 'Login ID', 16], ['role', 'Role', 13, 'text', ROLES],
  ['vsk_role', 'Staff type', 14, 'text', VSK_ROLES], ['staff_group', 'Staff group', 14, 'text', STAFF_GROUPS],
  ['school_name', 'School', 38], ['udise_code', 'UDISE', 14], ['district_cd', 'District code', 13],
];
const PERSON_SQL = `u.full_name, COALESCE(u.sso_login, u.phone, u.email) AS login_id, u.role, u.vsk_role, u.staff_group,
  u.school_name, u.udise_code, u.district_cd`;
const WHO = ['role', 'district', 'staff_group'];

/** Conditions on the person (u) shared by the reports that list people */
function who(c) {
  const w = [`u.role NOT IN ('admin', 'district')`];
  if (c.f.role) w.push(`u.role = ${c.p(c.f.role)}`);
  if (c.f.district) w.push(`u.district_cd = ${c.p(c.f.district)}`);
  if (c.staffGroup) w.push(`u.staff_group = ${c.p(c.staffGroup)}`);
  return w.join(' AND ');
}
/** The per-person numbers of the insights page. Its six parameters come first, so call it before c.p(). */
function people(c) {
  if (c.params.length) throw new Error('people() must be the first to add parameters');
  c.params.push(...Insights.paramsOf(c.f));
  return `WITH ${LEARNERS}, ${attempts(c.f)}, ${PRACTICE}, ${PEOPLE}`;
}
const GROUP_COLUMNS = [
  ['accounts', 'Accounts', 11, 'int'], ['signed_in', 'Signed in', 11, 'int'],
  ['learners', 'Started a test or practice', 25, 'int'], ['learner_share', '% of accounts', 13, 'pct'],
  ['testers', 'Submitted a test', 16, 'int'], ['practisers', 'Practised', 11, 'int'],
  ['started_only', 'Started, never submitted', 23, 'int'],
  ['submitted', 'Tests submitted', 15, 'int'], ['avg_score', 'Average score', 14, 'pct'],
  ['test_q', 'Test questions answered', 23, 'int'], ['practice_q', 'Practice questions answered', 26, 'int'],
];
const GROUP_SQL = `COUNT(*)::int AS accounts, COUNT(ppl.last_login_at)::int AS signed_in,
  COUNT(*) FILTER (WHERE ${ACTIVE})::int AS learners,
  ROUND(100.0 * COUNT(*) FILTER (WHERE ${ACTIVE}) / COUNT(*), 1) AS learner_share,
  COUNT(*) FILTER (WHERE submitted > 0)::int AS testers, COUNT(*) FILTER (WHERE practice_q > 0)::int AS practisers,
  COUNT(*) FILTER (WHERE grp = 'started_only')::int AS started_only,
  SUM(submitted)::int AS submitted, ROUND((SUM(avg_score * submitted) / NULLIF(SUM(submitted), 0))::numeric, 1) AS avg_score,
  SUM(test_q)::int AS test_q, SUM(practice_q)::int AS practice_q`;

const RESULT_COLUMNS = [
  ...PERSON, ['test', 'Test', 34], ['subject', 'Subject', 20], ['score', 'Score', 8, 'int'], ['out_of', 'Out of', 8, 'int'],
  ['percentage', 'Percentage', 11, 'pct'], ['minutes', 'Minutes taken', 13, 'dec'], ['timed_out', 'Time ran out', 12, 'text', yes],
  ['submitted_at', 'Submitted', 20, 'datetime'],
];
const RESULT_SQL = `${PERSON_SQL}, pt.title AS test, s.name AS subject, ta.score, COALESCE(ta.counted_marks, ta.total_marks) AS out_of,
  ta.percentage, ROUND(ta.time_taken_sec / 60.0, 1) AS minutes, ta.status = 'timed_out' AS timed_out, ta.submitted_at`;
const testWhere = (c) => [
  c.f.testId && `pt.id = ${c.p(c.f.testId)}`, c.f.subjectId && `pt.subject_id = ${c.p(c.f.subjectId)}`,
].filter(Boolean).map((x) => ` AND ${x}`).join('');
const bankWhere = (c) => [
  'TRUE', c.examId && `q.exam_id = ${c.p(c.examId)}`, c.f.subjectId && `q.subject_id = ${c.p(c.f.subjectId)}`,
].filter(Boolean).join(' AND ');
const PAPER = `CONCAT_WS(' · ', e.name, e.year, e.shift)`;

const SECTIONS = [
  { id: 'people', title: 'People' },
  { id: 'tests', title: 'Tests and exams' },
  { id: 'activity', title: 'Activity over time' },
  { id: 'questions', title: 'Questions' },
  { id: 'content', title: 'Content and notices' },
];

const REPORTS = [
  // ── People ────────────────────────────────────────────────
  {
    id: 'accounts', section: 'people', personal: true, title: 'All accounts',
    about: 'Every account with contact details, school, district and last sign-in. The period is the day the account was made.',
    filters: ['period', ...WHO],
    columns: [...PERSON, ['phone', 'Mobile', 15], ['email', 'Email', 28], ['is_active', 'Can sign in', 11, 'text', yes],
      ['approval_status', 'Approval', 18, 'text', APPROVAL], ['created_at', 'Account made', 20, 'datetime'], ['last_login_at', 'Last sign-in', 20, 'datetime']],
    build: (c) => `SELECT ${PERSON_SQL}, u.phone, u.email, u.is_active, u.approval_status, u.created_at, u.last_login_at
      FROM users u WHERE ${who(c)} AND ${c.period('u.created_at')} ORDER BY u.created_at DESC, u.id DESC`,
  },
  {
    id: 'learning', section: 'people', personal: true, title: 'What each person did',
    about: 'One row per account: tests, scores, practice, questions answered in all, days active. Choose a group to list everyone who started a test or practice, only those who practise, or those who have not started.',
    filters: ['period', ...WHO, 'group', 'subject', 'test'],
    columns: [...PERSON, ['grp', 'Group', 28, 'text', GROUPS], ['started', 'Tests started', 13, 'int'], ['submitted', 'Tests submitted', 15, 'int'],
      ['unfinished', 'Left unfinished', 15, 'int'], ['avg_score', 'Average score', 14, 'pct'], ['best_score', 'Best score', 11, 'pct'],
      ['test_q', 'Test questions answered', 23, 'int'], ['practice_q', 'Practice questions answered', 26, 'int'], ['practice_acc', 'Practice correct', 16, 'pct'],
      ['total_q', 'Questions answered in all', 24, 'int'], ['days', 'Days active', 12, 'int'], ['last_login_at', 'Last sign-in', 20, 'datetime']],
    build: (c) => `${people(c)}
      SELECT ${PERSON_SQL}, ppl.grp, ppl.started, ppl.submitted, ppl.unfinished, ROUND(ppl.avg_score::numeric, 1) AS avg_score, ppl.best_score,
             ppl.test_q, ppl.practice_q, ROUND(100.0 * ppl.practice_ok / NULLIF(ppl.practice_q, 0), 1) AS practice_acc,
             ppl.test_q + ppl.practice_q + ppl.left_q AS total_q, ppl.days, u.last_login_at
        FROM ppl JOIN users u ON u.id = ppl.id
       WHERE ${[c.staffGroup && `u.staff_group = ${c.p(c.staffGroup)}`, c.group && (c.group === 'active' ? ACTIVE : `ppl.grp = ${c.p(c.group)}`)].filter(Boolean).join(' AND ') || 'TRUE'}
       ORDER BY total_q DESC, u.full_name, u.id`,
  },
  {
    id: 'districts', section: 'people', summary: true, title: 'District by district',
    about: 'Accounts, sign-ins, people who started a test or practice, and average score for each district.',
    filters: ['period', 'role', 'subject', 'test'],
    columns: [['district', 'District code', 14], ...GROUP_COLUMNS],
    build: (c) => `${people(c)} SELECT COALESCE(ppl.district_cd, 'Not known') AS district, ${GROUP_SQL} FROM ppl GROUP BY 1 ORDER BY learners DESC, accounts DESC, 1`,
  },
  {
    id: 'schools', section: 'people', summary: true, title: 'School by school',
    about: 'The same numbers for each school, by UDISE code.',
    filters: ['period', 'role', 'district', 'subject', 'test'],
    columns: [['udise_code', 'UDISE', 14], ['school_name', 'School', 40], ['district_cd', 'District code', 13], ...GROUP_COLUMNS],
    build: (c) => `${people(c)} SELECT u.udise_code, MAX(u.school_name) AS school_name, MAX(u.district_cd) AS district_cd, ${GROUP_SQL}
      FROM ppl JOIN users u ON u.id = ppl.id WHERE u.udise_code IS NOT NULL GROUP BY u.udise_code ORDER BY learners DESC, accounts DESC, u.udise_code`,
  },
  {
    id: 'staff', section: 'people', summary: true, title: 'By role and staff group',
    about: 'Teachers, students and parents side by side, with regular, SAGES, guest and Nagar Nigam staff apart.',
    filters: ['period', 'district', 'subject', 'test'],
    columns: [['role', 'Role', 14, 'text', ROLES], ['staff_group', 'Staff group', 16, 'text', STAFF_GROUPS], ...GROUP_COLUMNS],
    build: (c) => `${people(c)} SELECT u.role, u.staff_group, ${GROUP_SQL} FROM ppl JOIN users u ON u.id = ppl.id GROUP BY u.role, u.staff_group ORDER BY accounts DESC, 1, 2`,
  },

  // ── Tests ─────────────────────────────────────────────────
  {
    id: 'results', section: 'tests', personal: true, title: 'Test results',
    about: 'Every submitted test: who took it, their school, score and time taken.',
    filters: ['period', ...WHO, 'subject', 'test'],
    columns: RESULT_COLUMNS,
    build: (c) => `SELECT ${RESULT_SQL}
      FROM test_attempts ta JOIN users u ON u.id = ta.user_id JOIN practice_tests pt ON pt.id = ta.test_id LEFT JOIN subjects s ON s.id = pt.subject_id
      WHERE ta.status <> 'in_progress' AND ${who(c)} AND ${c.period('ta.submitted_at')}${testWhere(c)} ORDER BY ta.submitted_at DESC, ta.id DESC`,
  },
  {
    id: 'tests', section: 'tests', summary: true, title: 'Test by test',
    about: 'How many people started, submitted and passed each test, with the average, best and lowest score.',
    filters: ['period', 'role', 'district', 'subject', 'test'],
    columns: [['test', 'Test', 38], ['subject', 'Subject', 20], ['published', 'Published', 10, 'text', yes], ['questions', 'Questions', 10, 'int'], ['duration', 'Minutes allowed', 15, 'int'],
      ['started', 'Started', 10, 'int'], ['submitted', 'Submitted', 11, 'int'], ['finished', '% submitted', 12, 'pct'], ['takers', 'People', 9, 'int'],
      ['avg_score', 'Average score', 14, 'pct'], ['best', 'Best', 9, 'pct'], ['lowest', 'Lowest', 9, 'pct'], ['passed', 'Scored 40% or more', 18, 'pct'], ['minutes', 'Average minutes', 15, 'dec']],
    build: (c) => `WITH a AS (
        SELECT ta.* FROM test_attempts ta JOIN users u ON u.id = ta.user_id WHERE ${who(c)} AND ${c.period('ta.started_at')})
      SELECT pt.title AS test, s.name AS subject, pt.is_published AS published, (SELECT COUNT(*) FROM test_questions tq WHERE tq.test_id = pt.id)::int AS questions,
             pt.duration_mins AS duration, COUNT(a.id)::int AS started, COUNT(a.id) FILTER (WHERE a.status <> 'in_progress')::int AS submitted,
             ROUND(100.0 * COUNT(a.id) FILTER (WHERE a.status <> 'in_progress') / NULLIF(COUNT(a.id), 0), 1) AS finished,
             COUNT(DISTINCT a.user_id) FILTER (WHERE a.status <> 'in_progress')::int AS takers,
             ROUND(AVG(a.percentage) FILTER (WHERE a.status <> 'in_progress'), 1) AS avg_score,
             MAX(a.percentage) FILTER (WHERE a.status <> 'in_progress') AS best, MIN(a.percentage) FILTER (WHERE a.status <> 'in_progress') AS lowest,
             ROUND(100.0 * COUNT(*) FILTER (WHERE a.status <> 'in_progress' AND a.percentage >= 40) / NULLIF(COUNT(a.id) FILTER (WHERE a.status <> 'in_progress'), 0), 1) AS passed,
             ROUND(AVG(a.time_taken_sec) FILTER (WHERE a.status <> 'in_progress') / 60.0, 1) AS minutes
        FROM practice_tests pt LEFT JOIN subjects s ON s.id = pt.subject_id LEFT JOIN a ON a.test_id = pt.id
       WHERE TRUE${testWhere(c)} GROUP BY pt.id, s.name ORDER BY submitted DESC, started DESC, pt.id DESC`,
  },
  {
    id: 'unfinished', section: 'tests', personal: true, title: 'Tests left unfinished',
    about: 'Tests that were started and never submitted, and how many questions had been answered. Tests still in their time are left out.',
    filters: ['period', ...WHO, 'subject', 'test'],
    columns: [...PERSON, ['test', 'Test', 34], ['answered', 'Questions answered', 18, 'int'], ['questions', 'Questions in the test', 20, 'int'],
      ['share', '% answered', 11, 'pct'], ['started_at', 'Started', 20, 'datetime']],
    build: (c) => `SELECT ${PERSON_SQL}, pt.title AS test, COALESCE(n.answered, 0)::int AS answered, tq.n::int AS questions,
             ROUND(100.0 * COALESCE(n.answered, 0) / NULLIF(tq.n, 0), 1) AS share, ta.started_at
        FROM test_attempts ta JOIN users u ON u.id = ta.user_id JOIN practice_tests pt ON pt.id = ta.test_id
        LEFT JOIN (SELECT test_id, COUNT(*) AS n FROM test_questions GROUP BY test_id) tq ON tq.test_id = ta.test_id
        LEFT JOIN (SELECT aa.attempt_id, COUNT(*) AS answered FROM attempt_answers aa JOIN test_attempts x ON x.id = aa.attempt_id
                    WHERE x.status = 'in_progress' AND aa.selected_key IS NOT NULL GROUP BY aa.attempt_id) n ON n.attempt_id = ta.id
       WHERE ta.status = 'in_progress' AND ta.started_at <= NOW() - make_interval(mins => COALESCE(pt.duration_mins, 30) + 5)
         AND ${who(c)} AND ${c.period('ta.started_at')}${testWhere(c)} ORDER BY answered DESC, ta.started_at DESC, ta.id DESC`,
  },
  {
    id: 'exam', section: 'tests', personal: true, needsExam: true, title: 'Exam Centre results',
    about: 'Only tests taken in the Exam Centre, with the number of warnings and how each one was submitted.',
    filters: ['period', ...WHO, 'subject', 'test'],
    columns: [...RESULT_COLUMNS, ['violations', 'Warnings', 10, 'int'],
      ['submit_reason', 'How it was submitted', 22, 'text', { manual: 'By the teacher', time: 'Time over', violations: 'Too many warnings' }]],
    build: (c) => `SELECT ${RESULT_SQL}, ta.violations, ta.submit_reason
      FROM test_attempts ta JOIN users u ON u.id = ta.user_id JOIN practice_tests pt ON pt.id = ta.test_id LEFT JOIN subjects s ON s.id = pt.subject_id
      WHERE ta.is_exam AND ta.status <> 'in_progress' AND ${who(c)} AND ${c.period('ta.submitted_at')}${testWhere(c)} ORDER BY ta.submitted_at DESC, ta.id DESC`,
  },

  // ── Activity ──────────────────────────────────────────────
  {
    id: 'daily', section: 'activity', summary: true, title: 'Day by day',
    about: 'New accounts, sign-ins, tests and practice for every day of the period, India time.',
    filters: ['period', 'role', 'district'],
    columns: [['day', 'Date', 13], ['new_accounts', 'New accounts', 13, 'int'], ['logins', 'Sign-ins', 10, 'int'], ['login_people', 'People signed in', 16, 'int'],
      ['started', 'Tests started', 13, 'int'], ['submitted', 'Tests submitted', 15, 'int'], ['takers', 'People who submitted', 20, 'int'], ['avg_score', 'Average score', 14, 'pct'],
      ['practice_q', 'Practice questions answered', 26, 'int'], ['practisers', 'People who practised', 20, 'int']],
    build: (c) => {
      const lu = `(SELECT u.id FROM users u WHERE ${who(c)})`;
      const day = (col) => `to_char(${LOCAL(col)}, 'YYYY-MM-DD')`;
      return `WITH lu AS ${lu}, ev AS (
        SELECT ${day('created_at')} AS day, 'new' AS k, id AS user_id, 1::bigint AS n, NULL::numeric AS pct FROM users WHERE id IN (SELECT id FROM lu) AND ${c.period('created_at')}
        UNION ALL SELECT ${day('created_at')}, 'login', user_id, COUNT(*), NULL FROM login_events WHERE user_id IN (SELECT id FROM lu) AND ${c.period('created_at')} GROUP BY 1, 3
        UNION ALL SELECT ${day('started_at')}, 'start', user_id, 1, NULL FROM test_attempts WHERE user_id IN (SELECT id FROM lu) AND ${c.period('started_at')}
        UNION ALL SELECT ${day('submitted_at')}, 'submit', user_id, 1, percentage FROM test_attempts WHERE status <> 'in_progress' AND user_id IN (SELECT id FROM lu) AND ${c.period('submitted_at')}
        UNION ALL SELECT ${day('answered_at')}, 'practice', user_id, COUNT(*), NULL FROM practice_answers WHERE user_id IN (SELECT id FROM lu) AND ${c.period('answered_at')} GROUP BY 1, 3)
      SELECT day, COUNT(*) FILTER (WHERE k = 'new')::int AS new_accounts, COALESCE(SUM(n) FILTER (WHERE k = 'login'), 0)::int AS logins,
             COUNT(*) FILTER (WHERE k = 'login')::int AS login_people, COUNT(*) FILTER (WHERE k = 'start')::int AS started,
             COUNT(*) FILTER (WHERE k = 'submit')::int AS submitted, COUNT(DISTINCT user_id) FILTER (WHERE k = 'submit')::int AS takers,
             ROUND(AVG(pct) FILTER (WHERE k = 'submit'), 1) AS avg_score, COALESCE(SUM(n) FILTER (WHERE k = 'practice'), 0)::int AS practice_q,
             COUNT(*) FILTER (WHERE k = 'practice')::int AS practisers
        FROM ev WHERE day IS NOT NULL GROUP BY day ORDER BY day DESC`;
    },
  },

  // ── Questions ─────────────────────────────────────────────
  {
    id: 'topics', section: 'questions', summary: true, title: 'Subjects and topics',
    about: 'Questions answered and how many were right, in tests and in practice, for each topic.',
    filters: ['period', 'role', 'district', 'subject'],
    columns: [['subject', 'Subject', 26], ['topic', 'Topic', 34], ['questions', 'Questions in the bank', 20, 'int'], ['test_q', 'Answered in tests', 17, 'int'], ['test_acc', 'Correct in tests', 16, 'pct'],
      ['practice_q', 'Answered in practice', 19, 'int'], ['practice_acc', 'Correct in practice', 18, 'pct']],
    build: (c) => `WITH lu AS (SELECT u.id FROM users u WHERE ${who(c)}),
      tq AS (SELECT aa.question_id, COUNT(*) AS n, COUNT(*) FILTER (WHERE aa.is_correct) AS ok FROM attempt_answers aa JOIN test_attempts ta ON ta.id = aa.attempt_id
              WHERE ta.status <> 'in_progress' AND aa.selected_key IS NOT NULL AND ta.user_id IN (SELECT id FROM lu) AND ${c.period('ta.submitted_at')} GROUP BY 1),
      pq AS (SELECT question_id, COUNT(*) AS n, COUNT(*) FILTER (WHERE is_correct) AS ok FROM practice_answers WHERE user_id IN (SELECT id FROM lu) AND ${c.period('answered_at')} GROUP BY 1)
      SELECT s.name AS subject, COALESCE(q.topic, 'No topic') AS topic, COUNT(*)::int AS questions,
             COALESCE(SUM(tq.n), 0)::int AS test_q, ROUND(100.0 * SUM(tq.ok) / NULLIF(SUM(tq.n), 0), 1) AS test_acc,
             COALESCE(SUM(pq.n), 0)::int AS practice_q, ROUND(100.0 * SUM(pq.ok) / NULLIF(SUM(pq.n), 0), 1) AS practice_acc
        FROM questions q JOIN subjects s ON s.id = q.subject_id LEFT JOIN tq ON tq.question_id = q.id LEFT JOIN pq ON pq.question_id = q.id
       WHERE ${c.f.subjectId ? `q.subject_id = ${c.p(c.f.subjectId)}` : 'TRUE'} GROUP BY s.name, q.topic ORDER BY s.name, COALESCE(SUM(tq.n), 0) + COALESCE(SUM(pq.n), 0) DESC, 2`,
  },
  {
    id: 'performance', section: 'questions', title: 'How each question was answered',
    about: 'Answers, share correct, and the wrong option chosen most, question by question. Hardest first.',
    filters: ['period', 'subject', 'paper'],
    columns: [['id', 'Question ID', 12, 'int'], ['paper', 'Paper', 34], ['number', 'No.', 7, 'int'], ['subject', 'Subject', 22], ['topic', 'Topic', 24], ['question', 'Question', 60, 'long'],
      ['correct_key', 'Correct', 9], ['test_q', 'Answered in tests', 17, 'int'], ['test_acc', 'Correct in tests', 16, 'pct'],
      ['practice_q', 'Answered in practice', 19, 'int'], ['practice_acc', 'Correct in practice', 18, 'pct'], ['common_wrong', 'Wrong option chosen most', 24]],
    build: (c) => `WITH ans AS (
        SELECT aa.question_id, aa.selected_key, aa.is_correct, 1 AS test, COUNT(*) AS n FROM attempt_answers aa JOIN test_attempts ta ON ta.id = aa.attempt_id
         WHERE ta.status <> 'in_progress' AND aa.selected_key IS NOT NULL AND ${c.period('ta.submitted_at')} GROUP BY 1, 2, 3
        UNION ALL SELECT question_id, selected_key, is_correct, 0, COUNT(*) FROM practice_answers WHERE ${c.period('answered_at')} GROUP BY 1, 2, 3),
      g AS (SELECT question_id, SUM(n) FILTER (WHERE test = 1) AS tn, SUM(n) FILTER (WHERE test = 1 AND is_correct) AS tok,
                   SUM(n) FILTER (WHERE test = 0) AS pn, SUM(n) FILTER (WHERE test = 0 AND is_correct) AS pok, SUM(n) FILTER (WHERE is_correct) AS ok, SUM(n) AS n
              FROM ans GROUP BY question_id),
      w AS (SELECT DISTINCT ON (question_id) question_id, selected_key FROM ans WHERE NOT is_correct GROUP BY 1, 2 ORDER BY 1, SUM(n) DESC, 2)
      SELECT q.id::int AS id, ${PAPER} AS paper, q.question_number AS number, s.name AS subject, q.topic, COALESCE(NULLIF(q.question_text_en, ''), q.question_text_hi) AS question,
             (SELECT string_agg(option_key, ', ' ORDER BY option_key) FROM question_options o WHERE o.question_id = q.id AND o.is_correct) AS correct_key,
             COALESCE(g.tn, 0)::int AS test_q, ROUND(100.0 * COALESCE(g.tok, 0) / NULLIF(g.tn, 0), 1) AS test_acc,
             COALESCE(g.pn, 0)::int AS practice_q, ROUND(100.0 * COALESCE(g.pok, 0) / NULLIF(g.pn, 0), 1) AS practice_acc, w.selected_key AS common_wrong
        FROM g JOIN questions q ON q.id = g.question_id LEFT JOIN subjects s ON s.id = q.subject_id LEFT JOIN exams e ON e.id = q.exam_id LEFT JOIN w ON w.question_id = q.id
       WHERE ${bankWhere(c)} ORDER BY COALESCE(g.ok, 0) / g.n, g.n DESC, q.id`,
  },
  {
    id: 'bank', section: 'questions', title: 'Question bank with answers',
    about: 'Every question in both languages with its options, correct answer and explanation.',
    filters: ['paper', 'subject'],
    columns: [['id', 'Question ID', 12, 'int'], ['paper', 'Paper', 34], ['number', 'No.', 7, 'int'], ['subject', 'Subject', 22], ['topic', 'Topic', 24],
      ['en', 'Question (English)', 60, 'long'], ['hi', 'Question (Hindi)', 60, 'long'],
      ...['a', 'b', 'c', 'd'].flatMap((k) => [[`${k}_en`, `${k.toUpperCase()} (English)`, 26, 'long'], [`${k}_hi`, `${k.toUpperCase()} (Hindi)`, 26, 'long']]),
      ['correct_key', 'Correct', 9], ['explanation_en', 'Explanation (English)', 50, 'long'], ['explanation_hi', 'Explanation (Hindi)', 50, 'long']],
    build: (c) => `SELECT q.id::int AS id, ${PAPER} AS paper, q.question_number AS number, s.name AS subject, q.topic, q.question_text_en AS en, q.question_text_hi AS hi,
             ${['A', 'B', 'C', 'D'].map((k) => `MAX(o.option_text_en) FILTER (WHERE o.option_key = '${k}') AS ${k.toLowerCase()}_en, MAX(o.option_text_hi) FILTER (WHERE o.option_key = '${k}') AS ${k.toLowerCase()}_hi`).join(', ')},
             string_agg(o.option_key, ', ' ORDER BY o.option_key) FILTER (WHERE o.is_correct) AS correct_key, q.explanation_en, q.explanation_hi
        FROM questions q LEFT JOIN question_options o ON o.question_id = q.id LEFT JOIN subjects s ON s.id = q.subject_id LEFT JOIN exams e ON e.id = q.exam_id
       WHERE ${bankWhere(c)} GROUP BY q.id, e.id, s.name ORDER BY e.year DESC NULLS LAST, e.name, e.shift NULLS FIRST, e.id, q.question_number NULLS LAST, q.id`,
  },
  {
    id: 'papers', section: 'questions', summary: true, title: 'Papers and what is missing',
    about: 'Questions in each paper, and how many have no correct answer, topic, explanation or one of the two languages.',
    filters: ['subject'],
    columns: [['paper', 'Paper', 40], ['questions', 'Questions', 11, 'int'], ['subjects', 'Subjects', 10, 'int'], ['no_answer', 'No correct answer', 17, 'int'], ['no_topic', 'No topic', 10, 'int'],
      ['no_explanation', 'No explanation', 15, 'int'], ['no_hindi', 'No Hindi', 10, 'int'], ['no_english', 'No English', 11, 'int']],
    build: (c) => `SELECT COALESCE(NULLIF(${PAPER}, ''), 'No paper') AS paper, COUNT(*)::int AS questions, COUNT(DISTINCT q.subject_id)::int AS subjects,
             COUNT(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM question_options o WHERE o.question_id = q.id AND o.is_correct))::int AS no_answer,
             COUNT(*) FILTER (WHERE q.topic IS NULL)::int AS no_topic,
             COUNT(*) FILTER (WHERE COALESCE(q.explanation_en, '') = '' AND COALESCE(q.explanation_hi, '') = '')::int AS no_explanation,
             COUNT(*) FILTER (WHERE COALESCE(q.question_text_hi, '') = '')::int AS no_hindi, COUNT(*) FILTER (WHERE COALESCE(q.question_text_en, '') = '')::int AS no_english
        FROM questions q LEFT JOIN exams e ON e.id = q.exam_id WHERE ${bankWhere(c)} GROUP BY e.id ORDER BY e.year DESC NULLS LAST, 1`,
  },
  {
    id: 'reported', section: 'questions', personal: true, title: 'Questions people reported',
    about: 'Mistakes that learners reported, their comment, and what was done.',
    filters: ['period', 'subject', 'paper'],
    columns: [['question_id', 'Question ID', 12, 'int'], ['paper', 'Paper', 34], ['number', 'No.', 7, 'int'], ['subject', 'Subject', 22], ['question', 'Question', 60, 'long'],
      ['issue_type', 'Problem', 24, 'text', ISSUES], ['suggested_key', 'Suggested answer', 16], ['comment', 'Comment', 40, 'long'], ['reporter', 'Reported by', 26],
      ['status', 'Status', 14, 'text', STATUS], ['admin_note', 'Admin note', 34, 'long'], ['created_at', 'Reported', 20, 'datetime'], ['resolved_at', 'Closed', 20, 'datetime']],
    build: (c) => `SELECT q.id::int AS question_id, ${PAPER} AS paper, q.question_number AS number, s.name AS subject, COALESCE(NULLIF(q.question_text_en, ''), q.question_text_hi) AS question,
             r.issue_type, r.suggested_key, r.comment, u.full_name AS reporter, r.status, r.admin_note, r.created_at, r.resolved_at
        FROM question_reports r JOIN questions q ON q.id = r.question_id LEFT JOIN users u ON u.id = r.user_id LEFT JOIN subjects s ON s.id = q.subject_id LEFT JOIN exams e ON e.id = q.exam_id
       WHERE ${bankWhere(c)} AND ${c.period('r.created_at')} ORDER BY r.created_at DESC, r.id DESC`,
  },

  // ── Content ───────────────────────────────────────────────
  {
    id: 'materials', section: 'content', title: 'Study materials',
    about: 'Every file uploaded, with its subject and number of downloads.',
    filters: ['period', 'subject'],
    columns: [['title', 'Title', 38], ['subject', 'Subject', 22], ['file_name', 'File', 34], ['file_type', 'Type', 10], ['size_mb', 'Size (MB)', 10, 'dec'], ['downloads', 'Downloads', 11, 'int'],
      ['is_active', 'Shown', 8, 'text', yes], ['uploaded_by', 'Uploaded by', 24], ['created_at', 'Uploaded', 20, 'datetime']],
    build: (c) => `SELECT m.title, s.name AS subject, m.file_name, m.file_type, ROUND(m.file_size_bytes / 1048576.0, 1) AS size_mb, m.download_count AS downloads, m.is_active, u.full_name AS uploaded_by, m.created_at
        FROM study_materials m LEFT JOIN subjects s ON s.id = m.subject_id LEFT JOIN users u ON u.id = m.uploaded_by
       WHERE ${c.period('m.created_at')} AND ${c.f.subjectId ? `m.subject_id = ${c.p(c.f.subjectId)}` : 'TRUE'} ORDER BY m.created_at DESC, m.id DESC`,
  },
  {
    id: 'notices', section: 'content', title: 'Notices',
    about: 'Every notice sent, and who it was for.',
    filters: ['period'],
    columns: [['title', 'Title', 38], ['body', 'Notice', 70, 'long'], ['target_role', 'For', 12, 'text', { ...ROLES, all: 'Everyone' }], ['is_important', 'Important', 10, 'text', yes], ['sent_by', 'Sent by', 24], ['created_at', 'Sent', 20, 'datetime']],
    build: (c) => `SELECT n.title, n.body, n.target_role, n.is_important, u.full_name AS sent_by, n.created_at FROM notifications n LEFT JOIN users u ON u.id = n.created_by
       WHERE ${c.period('n.created_at')} ORDER BY n.created_at DESC, n.id DESC`,
  },
  {
    id: 'imports', section: 'content', title: 'Question imports',
    about: 'Every Excel file imported, with the rows that went in and the rows that failed.',
    filters: ['period'],
    columns: [['file_name', 'File', 40], ['paper', 'Paper', 34], ['status', 'Status', 22, 'text', { completed: 'Done', completed_with_errors: 'Done, some rows failed', failed: 'Failed', processing: 'Running' }],
      ['total_rows', 'Rows', 8, 'int'], ['imported_rows', 'Imported', 10, 'int'], ['failed_rows', 'Failed', 8, 'int'], ['created_at', 'Imported on', 20, 'datetime']],
    build: (c) => `SELECT j.file_name, ${PAPER} AS paper, j.status, j.total_rows, j.imported_rows, j.failed_rows, j.created_at FROM import_jobs j LEFT JOIN exams e ON e.id = j.exam_id
       WHERE ${c.period('j.created_at')} ORDER BY j.created_at DESC, j.id DESC`,
  },
];

let examReady = null; // the Exam Centre columns come with migration 022
async function available() {
  if (!examReady) {
    const r = await run(`SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'test_attempts' AND column_name = 'submit_reason'`, []);
    examReady = r.length > 0;
  }
  return REPORTS.filter((x) => !x.needsExam || examReady);
}

async function find(id) {
  const rep = (await available()).find((x) => x.id === id);
  if (!rep) throw fail('There is no such report', 404);
  return rep;
}

/** Only the filters a report uses are read, so a leftover filter never narrows it silently */
async function context(rep, query) {
  const has = (k) => rep.filters.includes(k);
  const f = await Insights.resolve({
    ...(has('period') && !query.all ? { from: query.from, to: query.to } : { all: '1' }),
    ...(has('role') && { role: query.role }), ...(has('district') && { district: query.district }),
    ...(has('subject') && { subject_id: query.subject_id }), ...(has('test') && { test_id: query.test_id }),
  });
  if (has('paper') && query.exam_id && !/^\d{1,18}$/.test(query.exam_id)) throw fail('Choose a paper from the list');
  const params = [];
  const p = (v) => { params.push(v); return `$${params.length}`; };
  return {
    f, params, p,
    staffGroup: has('staff_group') && STAFF_GROUPS[query.staff_group] ? query.staff_group : null,
    group: has('group') && GROUP_CHOICES[query.group] ? query.group : null,
    examId: has('paper') && query.exam_id ? query.exam_id : null,
    period: (col) => (f.all ? 'TRUE' : `${col} >= ${p(f.params[0])}::timestamptz AND ${col} < ${p(f.params[1])}::timestamptz`),
  };
}

const niceDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** The filters in words, printed on top of every file */
async function describe(rep, c) {
  const out = [];
  if (rep.filters.includes('period')) out.push(['Period', c.f.all ? `All time, until ${niceDate(c.f.to)}` : `${niceDate(c.f.from)} to ${niceDate(c.f.to)}`]);
  if (c.f.role) out.push(['Role', ROLES[c.f.role]]);
  if (c.f.district) out.push(['District', c.f.district]);
  if (c.staffGroup) out.push(['Staff group', STAFF_GROUPS[c.staffGroup]]);
  if (c.group) out.push(['Group', GROUP_CHOICES[c.group]]);
  const [n] = c.f.subjectId || c.f.testId || c.examId ? await run(`SELECT (SELECT name FROM subjects WHERE id = $1::bigint) AS subject,
    (SELECT title FROM practice_tests WHERE id = $2::bigint) AS test, (SELECT ${PAPER} FROM exams e WHERE id = $3::bigint) AS paper`, [c.f.subjectId, c.f.testId, c.examId]) : [{}];
  if (n.subject) out.push(['Subject', n.subject]);
  if (n.test) out.push(['Test', n.test]);
  if (n.paper) out.push(['Paper', n.paper]);
  return out.map(([label, value]) => ({ label, value }));
}

const NUMBERS = new Set(['int', 'dec', 'pct']);
function clean(rep, row) {
  return rep.columns.map(([key, , , type, labels]) => {
    const v = row[key];
    if (v === null || v === undefined || v === '') return null;
    if (labels) return labels[v] ?? String(v);
    return NUMBERS.has(type) ? Number(v) : v;
  });
}

async function load(rep, query, limit) {
  const c = await context(rep, query);
  const sql = rep.build(c);
  const rows = await run(`SELECT x.*, COUNT(*) OVER ()::int AS _total FROM (${sql}) x LIMIT ${limit}`, c.params);
  const out = [];
  for (let i = 0; i < rows.length; i += 1) {
    out.push(clean(rep, rows[i]));
    if (i % 2000 === 1999) await breathe();
  }
  return { rows: out, total: rows[0]?._total || 0, filters: await describe(rep, c) };
}

const IST = 5.5 * 3600000;
const istNow = () => new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const stamp = () => new Date(Date.now() + IST).toISOString().slice(0, 10);
const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const FORMATS = { int: '#,##0', dec: '0.0', pct: '0.0"%"', datetime: 'dd mmm yyyy, h:mm AM/PM' };

// A big file takes seconds of work. Learners may be sitting a test on the same server, so the work
// is cut into small pieces with their requests served in between, and files are made one at a time.
const breathe = () => new Promise((resolve) => { setImmediate(resolve); });
let queue = Promise.resolve();
function inTurn(res, work) {
  const turn = queue.then(() => {
    if (res.destroyed) return undefined;
    // A download cancelled halfway never finishes writing: its turn ends when the connection closes
    return Promise.race([work(), new Promise((resolve) => { res.once('close', resolve); })]);
  }).catch((err) => {
    if (!res.headersSent) throw err;
    console.error('[REPORT] Stopped halfway:', err.message);
    res.destroy(); // the browser then shows a failed download, not a broken file
  });
  queue = turn.catch(() => {});
  return turn;
}

/** One sheet: title, filters and time on top, then a filterable table */
async function writeSheet(wb, name, rep, data) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 4, showGridLines: false }] });
  ws.columns = rep.columns.map(([, , width, type]) => ({
    width, style: { numFmt: FORMATS[type], alignment: { vertical: 'top', wrapText: type === 'long' } },
  }));
  const top = (text, font, height) => { const r = ws.addRow([text]); r.getCell(1).font = font; r.getCell(1).alignment = { wrapText: false }; r.height = height; r.commit(); };
  top(`Shiksha Abhyas: ${rep.title}`, { bold: true, size: 15, color: { argb: 'FF312E81' } }, 24);
  top(data.filters.map((x) => `${x.label}: ${x.value}`).join('   |   ') || 'All records', { color: { argb: 'FF475569' } }, 17);
  const cut = data.total > data.rows.length ? `first ${data.rows.length.toLocaleString('en-IN')} of ${data.total.toLocaleString('en-IN')} rows; use the filters to get the rest` : `${data.total.toLocaleString('en-IN')} rows`;
  top(`${cut}. Made on ${istNow()}`, { italic: true, color: { argb: 'FF64748B' } }, 17);
  const head = ws.addRow(rep.columns.map(([, label]) => label));
  head.height = 22;
  head.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = fill('FF4F46E5');
    cell.alignment = { vertical: 'middle' };
  });
  head.commit();
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: rep.columns.length } };
  for (let i = 0; i < data.rows.length; i += 1) {
    // Excel has no time zones: move the clock so the cell reads India time
    ws.addRow(data.rows[i].map((v, j) => (rep.columns[j][3] === 'datetime' && v ? new Date(new Date(v).getTime() + IST) : v))).commit();
    if (i % 100 === 99) await breathe();
  }
  ws.commit();
}

function sendExcel(res, filename) {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return new ExcelJS.stream.xlsx.WorkbookWriter({ stream: res, useStyles: true });
}
const fileName = (title, ext) => `Shiksha-Abhyas_${title.replace(/[^A-Za-z0-9]+/g, '-')}_${stamp()}.${ext}`;

function csvCell(v, type) {
  if (v === null) return '';
  if (type === 'datetime') return new Date(new Date(v).getTime() + IST).toISOString().slice(0, 16).replace('T', ' ');
  let s = String(v);
  // A name that starts like a formula must stay text when the file is opened in Excel
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Going back and forth between reports should not ask the database again
const previews = new Map();
const PREVIEW_MS = 2 * 60 * 1000;
const QUERY_KEYS = { subject: 'subject_id', test: 'test_id', paper: 'exam_id' };

class ReportCenter {
  static async catalog() {
    const [reports, [o]] = await Promise.all([
      available(),
      run(`SELECT
        (SELECT COALESCE(json_agg(x.district_cd ORDER BY x.district_cd), '[]') FROM (SELECT DISTINCT district_cd FROM users WHERE district_cd IS NOT NULL AND role NOT IN ('admin', 'district')) x) AS districts,
        (SELECT COALESCE(json_agg(DISTINCT role), '[]') FROM users WHERE role NOT IN ('admin', 'district')) AS roles,
        (SELECT COALESCE(json_agg(json_build_object('id', id, 'name', name) ORDER BY name), '[]') FROM subjects) AS subjects,
        (SELECT COALESCE(json_agg(json_build_object('id', id, 'name', title, 'subject_id', subject_id) ORDER BY title), '[]') FROM practice_tests) AS tests,
        (SELECT COALESCE(json_agg(json_build_object('id', e.id, 'name', ${PAPER}) ORDER BY e.year DESC NULLS LAST, e.name, e.shift), '[]') FROM exams e) AS papers`, []),
    ]);
    const list = (labels, keep = () => true) => Object.entries(labels).filter(([id]) => keep(id)).map(([id, name]) => ({ id, name }));
    return {
      sections: SECTIONS,
      reports: reports.map(({ id, section, title, about, filters, personal, summary, columns }) => ({
        id, section, title, about, filters, personal: !!personal, summary: !!summary, columns: columns.map(([, label]) => label),
      })),
      options: {
        role: list(ROLES, (id) => o.roles.includes(id)), district: o.districts.map((d) => ({ id: d, name: `District ${d}` })),
        staff_group: list(STAFF_GROUPS), group: list(GROUP_CHOICES), subject: o.subjects, test: o.tests, paper: o.papers,
      },
    };
  }

  static async preview(id, query) {
    const rep = await find(id);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 8, 1), PREVIEW_MAX);
    const key = JSON.stringify([id, limit, ...rep.filters.map((k) => query[QUERY_KEYS[k] || k] || ''), query.all, query.from, query.to]);
    const hit = previews.get(key);
    let promise = hit && Date.now() - hit.at < PREVIEW_MS ? hit.promise : null;
    if (!promise) {
      promise = load(rep, query, limit);
      if (previews.size >= 100) previews.delete(previews.keys().next().value);
      previews.set(key, { at: Date.now(), promise });
      promise.catch(() => previews.delete(key));
    }
    const data = await promise;
    return { id, title: rep.title, columns: rep.columns.map(([key, label, , type = 'text']) => ({ key, label, type })), ...data };
  }

  static download(id, query, res) { return inTurn(res, () => ReportCenter.writeReport(id, query, res)); }

  static workbook(query, res) { return inTurn(res, () => ReportCenter.writeWorkbook(query, res)); }

  static async writeReport(id, query, res) {
    const rep = await find(id);
    const data = await load(rep, query, MAX_ROWS);
    if (query.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName(rep.title, 'csv')}"`);
      res.write(`\uFEFF${rep.columns.map(([, label]) => csvCell(label)).join(',')}\r\n`);
      for (let i = 0; i < data.rows.length; i += 2000) {
        await breathe();
        res.write(data.rows.slice(i, i + 2000).map((r) => `${r.map((v, j) => csvCell(v, rep.columns[j][3])).join(',')}\r\n`).join(''));
      }
      return res.end();
    }
    const wb = sendExcel(res, fileName(rep.title, 'xlsx'));
    await writeSheet(wb, rep.title.slice(0, 31), rep, data);
    return wb.commit();
  }

  /** Headline numbers on the first sheet, then every summary report. Read everything first, so an error is still a clean answer. */
  static async writeWorkbook(query, res) {
    const base = { all: query.all, from: query.from, to: query.to, role: query.role, district: query.district };
    const ins = await Insights.overview(base);
    const sheets = [];
    for (const rep of (await available()).filter((x) => x.summary)) sheets.push([rep, await load(rep, base, MAX_ROWS)]); // one at a time: easy on the database
    const { people: pe, questions: qu, tests: te, progress: pr } = ins;
    const rows = [
      ['Accounts', pe.registered, 'All learner accounts'], ['Signed in at least once', pe.signedIn, ''],
      ['Started a test or practice', pe.learners, 'Started a test, submitted or not, or answered a practice question'],
      ['Submitted a test', pe.testers, ''], ['Practised', pe.practisers, ''],
      ...ins.groups.map((g) => [GROUPS[g.key], g.people, `${g.share ?? 0}% of accounts; every account is in exactly one group`]),
      ['Came back on another day', pe.returned, 'Out of those who started a test or practice'],
      ['Questions answered in all', qu.total, 'Submitted tests + unfinished tests + practice'], ['Answered in submitted tests', qu.test, `${qu.testAccuracy ?? 0}% correct`],
      ['Answered in unfinished tests', qu.unfinished, 'Saved, but the test was not submitted'], ['Answered in practice', qu.practice, `${qu.practiceAccuracy ?? 0}% correct`],
      ['Tests started', te.started, ''], ['Tests submitted', te.submitted, ''], ['Tests left unfinished', te.unfinished, 'Time is over and the test was not submitted'],
      ['First test, average %', pr.first, `${pr.people} people with two or more tests`], ['Latest test, average %', pr.latest, 'The same people'],
    ];
    const summary = { title: 'Project summary', filters: ['period'], columns: [['k', 'Measure', 36], ['v', 'Number', 14, 'int'], ['n', 'What it means', 62]] };
    const wb = sendExcel(res, fileName('Full project report', 'xlsx'));
    await writeSheet(wb, 'Summary', summary, {
      rows: rows.map((r) => r.map((v) => (v === '' ? null : v))), total: rows.length, filters: await describe(summary, { f: ins.filters }),
    });
    for (const [rep, data] of sheets) await writeSheet(wb, rep.title.slice(0, 31), rep, data);
    return wb.commit();
  }
}

module.exports = ReportCenter;
