const db = require('../config/db');

/*
 * Admin analytics: sign-ins, activity, tests and scores for a date range.
 *
 * Filters
 *   from, to    dates (YYYY-MM-DD, India time, both included); default the last 30 days
 *   role        teacher | student | parent | student_plus; default every learner role
 *   subject_id  tests of one subject
 *   test_id     one test
 *   district    VSK district code: only learners of that district (a district login is pinned to its own)
 *   parts       comma list of the parts to work out (summary,series,...); default all. TV mode asks
 *               only for what it shows.
 * Admin and district officer accounts are never counted as learners.
 *
 * Every query starts with the same CTE `p`, so the nine parameters always have a type
 * and each query can use only the ones it needs. Compare with the parameters ($1, $2 ...), never
 * with columns of `p`: read through the CTE the planner cannot see the dates and scans everything.
 */

const TZ = 'Asia/Kolkata';
const ROLES = ['teacher', 'student', 'parent', 'student_plus'];
const DAY = 86400000;
const MAX_DAYS = 3 * 366;
const PARTS = ['summary', 'series', 'roles', 'heatmap', 'devices', 'methods', 'scoreBands', 'tests',
  'subjects', 'weakTopics', 'hardest', 'learners', 'schools', 'recent', 'options'];

const P = `p AS (
  SELECT $1::timestamptz, $2::timestamptz, $3::text, $4::bigint, $5::bigint, $6::timestamptz, $7::timestamptz, $8::text, $9::text
)`;
// Learner accounts that match the role and district filters
const LU = `lu AS (
  SELECT id, full_name, role, udise_code, created_at, last_login_at
    FROM users
   WHERE role NOT IN ('admin', 'district') AND ($3::text IS NULL OR role = $3) AND ($9::text IS NULL OR district_cd = $9)
)`;
// Attempts (tx) of those learners that match the subject and test filters
const AT = `tx AS (
  SELECT ta.id, ta.test_id, ta.user_id, ta.status, ta.started_at, ta.submitted_at, ta.percentage, ta.time_taken_sec, pt.title, pt.duration_mins
    FROM test_attempts ta
    JOIN practice_tests pt ON pt.id = ta.test_id
    JOIN lu ON lu.id = ta.user_id
   WHERE ($4::bigint IS NULL OR pt.subject_id = $4) AND ($5::bigint IS NULL OR ta.test_id = $5)
)`;
const DONE = `tx.status <> 'in_progress'`;
const IN = (col) => `${col} >= $1 AND ${col} < $2`;
const PREV = (col) => `${col} >= $6 AND ${col} < $7`;
// Running right now: started within the test's time (+5 min); older unfinished attempts were left
const LIVE = `status = 'in_progress' AND started_at > NOW() - interval '1 day'
  AND started_at > NOW() - make_interval(mins => COALESCE(duration_mins, 30) + 5)`;
const BOTH = (col) => `${col} >= $6 AND ${col} < $2`; // the range and the one before it
// Signed in during the range (accounts from before sign-ins were recorded only have last_login_at)
const ACTIVE = `(${IN('last_login_at')}) OR id IN (SELECT user_id FROM login_events WHERE ${IN('created_at')})`;
const LOCAL = (col) => `(${col} AT TIME ZONE '${TZ}')`;

function fail(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

/** Today's date in India */
function todayIst() {
  return new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
}

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const toId = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw fail('subject_id and test_id must be ids');
  return n;
};
const shift = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

function parseFilters(q = {}) {
  let to = q.to === undefined || q.to === '' ? todayIst() : q.to;
  let from = q.from === undefined || q.from === '' ? shift(to, -29) : q.from;
  if (!isDate(from) || !isDate(to)) throw fail('from and to must be dates like 2026-12-31');
  if (from > to) [from, to] = [to, from];
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY) + 1;
  if (days > MAX_DAYS) throw fail('Choose a range of three years or less');

  const district = q.district === undefined || q.district === null || q.district === '' ? null : String(q.district).trim();
  if (district !== null && !/^\d{1,10}$/.test(district)) throw fail('district must be a VSK district code');

  const asked = String(q.parts || '').split(',').map((x) => x.trim());
  const parts = PARTS.filter((x) => asked.includes(x));

  const role = q.role ? String(q.role) : null;
  if (role && !ROLES.includes(role)) throw fail(`role must be one of ${ROLES.join(', ')}`);

  const start = new Date(`${from}T00:00:00+05:30`);
  const end = new Date(`${to}T00:00:00+05:30`).getTime() + DAY;
  const span = end - start.getTime();
  const bucket = days === 1 ? 'hour' : days <= 92 ? 'day' : days <= 400 ? 'week' : 'month';
  return {
    from, to, days, role, bucket, district,
    parts: parts.length ? parts : PARTS,
    subjectId: toId(q.subject_id),
    testId: toId(q.test_id),
    params: [
      start.toISOString(), new Date(end).toISOString(), role, toId(q.subject_id), toId(q.test_id),
      new Date(start.getTime() - span).toISOString(), start.toISOString(), bucket, district,
    ],
  };
}

const num = (v) => (v === null || v === undefined ? null : Number(v));
const pct = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);

// Finished and running results by filter, so every open dashboard and TV screen shares one run.
// shortcut: kept per process, move to Redis if the API runs on several servers
const cache = new Map();
function cached(key, ttlMs, make) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  const value = make();
  cache.delete(key);
  if (cache.size >= 200) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), value });
  value.catch(() => { if (cache.get(key)?.value === value) cache.delete(key); });
  return value;
}
const MINUTE = 60000;

class AnalyticsService {
  static async overview(query) {
    const f = parseFilters(query);
    return cached(JSON.stringify([f.params, f.parts]), MINUTE, () => AnalyticsService.compute(f));
  }

  /** From the answers in submitted tests: accuracy by subject, weakest topics, and the questions most people get wrong */
  static async answers(run) {
    const FROM = `FROM attempt_answers aa JOIN tx ON tx.id = aa.attempt_id`;
    const WHERE = `WHERE ${DONE} AND ${IN('tx.submitted_at')} AND aa.selected_key IS NOT NULL`;
    const [[r], people] = await Promise.all([
      run(`WITH ${P}, ${LU}, ${AT},
        picks AS (
          SELECT aa.question_id, aa.selected_key, COUNT(*) AS n, COUNT(*) FILTER (WHERE aa.is_correct) AS ok
            ${FROM} ${WHERE} GROUP BY aa.question_id, aa.selected_key
        ),
        agg AS (
          SELECT p.question_id, q.subject_id, q.topic, s.name AS subject, SUM(p.n)::int AS answered, SUM(p.ok)::int AS correct
            FROM picks p JOIN questions q ON q.id = p.question_id LEFT JOIN subjects s ON s.id = q.subject_id
           GROUP BY p.question_id, q.id, s.id
        ),
        by_subject AS (
          SELECT subject_id, subject, SUM(answered)::int AS answered, SUM(correct)::int AS correct
            FROM agg WHERE subject IS NOT NULL GROUP BY subject_id, subject ORDER BY answered DESC
        ),
        by_topic AS (
          SELECT topic, subject, SUM(answered)::int AS answered, SUM(correct)::int AS correct
            FROM agg WHERE topic IS NOT NULL AND subject IS NOT NULL
           GROUP BY topic, subject HAVING SUM(answered) >= 5
           ORDER BY SUM(correct)::float / SUM(answered), SUM(answered) DESC, topic LIMIT 8
        ),
        hard AS (
          SELECT agg.question_id::text AS question_id, agg.answered, agg.correct,
                 LEFT(COALESCE(NULLIF(q.question_text_en, ''), q.question_text_hi), 160) AS text, agg.subject, agg.topic,
                 (SELECT option_key FROM question_options WHERE question_id = q.id AND is_correct LIMIT 1) AS correct_key,
                 (SELECT selected_key FROM picks WHERE picks.question_id = q.id AND picks.n > picks.ok
                   ORDER BY picks.n - picks.ok DESC, selected_key LIMIT 1) AS common_wrong
            FROM (SELECT * FROM agg WHERE answered >= 3
                   ORDER BY correct::float / answered, answered DESC, question_id LIMIT 8) agg
            JOIN questions q ON q.id = agg.question_id
           ORDER BY agg.correct::float / agg.answered, agg.answered DESC, agg.question_id
        )
        SELECT (SELECT COALESCE(json_agg(x), '[]') FROM by_subject x) AS subjects,
               (SELECT COALESCE(json_agg(x), '[]') FROM by_topic x)   AS topics,
               (SELECT COALESCE(json_agg(x), '[]') FROM hard x)       AS hardest`),
      run(`WITH ${P}, ${LU}, ${AT}
        SELECT subject_id, COUNT(*)::int AS learners
          FROM (SELECT DISTINCT q.subject_id, tx.user_id ${FROM} JOIN questions q ON q.id = aa.question_id ${WHERE}) x
         GROUP BY subject_id`),
    ]);
    const learners = new Map(people.map((x) => [Number(x.subject_id), x.learners]));
    return {
      subjects: r.subjects.map(({ subject_id: id, ...x }) => ({ ...x, learners: learners.get(id) || 0 })),
      topics: r.topics,
      hardest: r.hardest,
    };
  }

  static async compute(f) {
    const want = (...names) => names.some((n) => f.parts.includes(n));
    const query = (sql) => db.reportQuery(sql, f.params).then((r) => r.rows);
    const run = (name, sql) => (want(name) ? query(sql) : []);
    const [
      [summary = {}], series, roles, heat, devices, methods, bands, tests, { subjects, topics, hardest },
      learners, schools, recent, options,
    ] = await Promise.all([
      // Headline numbers, with the previous period of the same length for comparison
      run('summary', `WITH ${P}, ${LU}, ${AT},
        act AS (
          SELECT user_id, created_at AS t FROM login_events WHERE ${BOTH('created_at')} AND user_id IN (SELECT id FROM lu)
          UNION ALL SELECT id, last_login_at FROM lu WHERE ${BOTH('last_login_at')}
          UNION ALL SELECT user_id, started_at FROM tx WHERE ${BOTH('started_at')}
          UNION ALL SELECT user_id, answered_at FROM practice_answers WHERE ${BOTH('answered_at')} AND user_id IN (SELECT id FROM lu)
        ),
        a AS (
          SELECT COUNT(*) FILTER (WHERE cur)::int AS active_users, COUNT(*) FILTER (WHERE prev)::int AS prev_active_users
            FROM (SELECT bool_or(${IN('t')}) AS cur, bool_or(${PREV('t')}) AS prev FROM act GROUP BY user_id) x
        ),
        u AS (
          SELECT COUNT(*)::int                                                              AS registered,
                 COUNT(*) FILTER (WHERE ${IN('created_at')})::int                           AS new_users,
                 COUNT(*) FILTER (WHERE ${PREV('created_at')})::int                         AS prev_new_users,
                 COUNT(last_login_at)::int                                                  AS ever_logged_in,
                 COUNT(*) FILTER (WHERE last_login_at IS NULL)::int                         AS never_logged_in,
                 COUNT(*) FILTER (WHERE last_login_at < NOW() - interval '30 days')::int    AS dormant
            FROM lu
        ),
        l AS (
          SELECT COUNT(*) FILTER (WHERE ${IN('created_at')})::int   AS logins,
                 COUNT(*) FILTER (WHERE ${PREV('created_at')})::int AS prev_logins
            FROM login_events WHERE ${BOTH('created_at')} AND user_id IN (SELECT id FROM lu)
        ),
        x AS (
          SELECT COUNT(*) FILTER (WHERE ${IN('started_at')})::int                                      AS started,
                 COUNT(*) FILTER (WHERE ${IN('started_at')} AND ${DONE})::int                          AS started_done,
                 COUNT(*) FILTER (WHERE ${DONE} AND ${IN('submitted_at')})::int                        AS submitted,
                 COUNT(*) FILTER (WHERE ${DONE} AND ${PREV('submitted_at')})::int                      AS prev_submitted,
                 COUNT(*) FILTER (WHERE status = 'timed_out' AND ${IN('submitted_at')})::int           AS timed_out,
                 COUNT(*) FILTER (WHERE ${LIVE})::int                                                  AS in_progress,
                 COUNT(*) FILTER (WHERE ${IN('started_at')} AND status = 'in_progress' AND NOT (${LIVE}))::int AS abandoned,
                 COUNT(DISTINCT user_id) FILTER (WHERE ${DONE} AND ${IN('submitted_at')})::int         AS takers,
                 COUNT(DISTINCT user_id) FILTER (WHERE ${DONE} AND ${PREV('submitted_at')})::int       AS prev_takers,
                 ROUND(AVG(percentage) FILTER (WHERE ${DONE} AND ${IN('submitted_at')}), 1)            AS avg_score,
                 ROUND(AVG(percentage) FILTER (WHERE ${DONE} AND ${PREV('submitted_at')}), 1)          AS prev_avg_score,
                 ROUND(AVG(time_taken_sec) FILTER (WHERE ${DONE} AND ${IN('submitted_at')}) / 60.0, 1) AS avg_minutes,
                 COUNT(*) FILTER (WHERE percentage >= 40 AND ${DONE} AND ${IN('submitted_at')})::int   AS passed
            FROM tx
        ),
        pa AS (
          SELECT COUNT(*) FILTER (WHERE ${IN('pa.answered_at')})::int                   AS practice,
                 COUNT(*) FILTER (WHERE ${PREV('pa.answered_at')})::int                 AS prev_practice,
                 COUNT(*) FILTER (WHERE is_correct AND ${IN('pa.answered_at')})::int    AS practice_correct,
                 COUNT(DISTINCT pa.user_id) FILTER (WHERE ${IN('pa.answered_at')})::int AS practisers
            FROM practice_answers pa
            JOIN questions q ON q.id = pa.question_id
           WHERE ${BOTH('pa.answered_at')} AND pa.user_id IN (SELECT id FROM lu)
             AND $5::bigint IS NULL AND ($4::bigint IS NULL OR q.subject_id = $4)
        )
        SELECT a.*, u.*, l.*, x.*, pa.*,
          (SELECT COUNT(*) FROM question_reports WHERE status = 'open')::int AS open_reports,
          (SELECT COUNT(*) FROM practice_tests WHERE is_published)::int      AS live_tests,
          (SELECT COUNT(*) FROM questions)::int                              AS questions,
          (SELECT MIN(created_at) FROM login_events)                         AS tracking_since
          FROM a, u, l, x, pa`),

      // One row per hour, day, week or month of the range
      run('series', `WITH ${P}, ${LU}, ${AT},
        b AS (
          SELECT gs AS t FROM
            generate_series(date_trunc($8, ${LOCAL('$1')}), ${LOCAL('$2')} - interval '1 second', ('1 ' || $8)::interval) gs
        ),
        li AS (SELECT date_trunc($8, ${LOCAL('le.created_at')}) AS t, COUNT(*) AS n, COUNT(DISTINCT le.user_id) AS u
                 FROM login_events le JOIN lu ON lu.id = le.user_id WHERE ${IN('le.created_at')} GROUP BY 1),
        su AS (SELECT date_trunc($8, ${LOCAL('tx.submitted_at')}) AS t, COUNT(*) AS n, COUNT(DISTINCT tx.user_id) AS u,
                      AVG(tx.percentage) AS avg
                 FROM tx WHERE ${DONE} AND ${IN('tx.submitted_at')} GROUP BY 1),
        nu AS (SELECT date_trunc($8, ${LOCAL('lu.created_at')}) AS t, COUNT(*) AS n
                 FROM lu WHERE ${IN('lu.created_at')} GROUP BY 1),
        pr AS (SELECT date_trunc($8, ${LOCAL('pa.answered_at')}) AS t, COUNT(*) AS n
                 FROM practice_answers pa JOIN lu ON lu.id = pa.user_id WHERE ${IN('pa.answered_at')} GROUP BY 1)
        SELECT to_char(b.t, 'YYYY-MM-DD"T"HH24:MI') AS t,
               COALESCE(li.n, 0)::int AS logins, COALESCE(li.u, 0)::int AS login_users,
               COALESCE(su.n, 0)::int AS submitted, COALESCE(su.u, 0)::int AS takers,
               ROUND(su.avg, 1)::float AS avg_score,
               COALESCE(nu.n, 0)::int AS new_users, COALESCE(pr.n, 0)::int AS practice
          FROM b
       LEFT JOIN li ON li.t = b.t LEFT JOIN su ON su.t = b.t
       LEFT JOIN nu ON nu.t = b.t LEFT JOIN pr ON pr.t = b.t
         ORDER BY b.t`),

      // Every learner role side by side
      run('roles', `WITH ${P}, ${LU}, ${AT},
        r AS (SELECT role, COUNT(*)::int AS registered,
                     COUNT(*) FILTER (WHERE ${IN('created_at')})::int AS new_users,
                     COUNT(*) FILTER (WHERE last_login_at IS NULL)::int AS never_logged_in,
                     COUNT(*) FILTER (WHERE ${ACTIVE})::int AS active_users
                FROM lu GROUP BY role),
        l AS (SELECT lu.role, COUNT(*)::int AS logins
                FROM login_events le JOIN lu ON lu.id = le.user_id WHERE ${IN('le.created_at')} GROUP BY lu.role),
        t AS (SELECT lu.role, COUNT(*)::int AS submitted, COUNT(DISTINCT tx.user_id)::int AS takers,
                     ROUND(AVG(tx.percentage), 1)::float AS avg_score
                FROM tx JOIN lu ON lu.id = tx.user_id WHERE ${DONE} AND ${IN('tx.submitted_at')} GROUP BY lu.role)
        SELECT r.*, COALESCE(l.logins, 0) AS logins, COALESCE(t.submitted, 0) AS submitted,
               COALESCE(t.takers, 0) AS takers, t.avg_score
          FROM r LEFT JOIN l USING (role) LEFT JOIN t USING (role)
         ORDER BY registered DESC`),

      // When people use the portal: weekday x hour, India time
      run('heatmap', `WITH ${P}, ${LU}, ${AT},
        ev AS (
          SELECT le.created_at AS t FROM login_events le JOIN lu ON lu.id = le.user_id
          UNION ALL SELECT started_at FROM tx
        )
        SELECT EXTRACT(ISODOW FROM ${LOCAL('t')})::int AS dow, EXTRACT(HOUR FROM ${LOCAL('t')})::int AS hour, COUNT(*)::int AS n
          FROM ev WHERE ${IN('t')}
         GROUP BY 1, 2`),

      run('devices', `WITH ${P}, ${LU}
        SELECT le.device AS key, COUNT(*)::int AS n FROM login_events le JOIN lu ON lu.id = le.user_id
         WHERE ${IN('le.created_at')} GROUP BY 1 ORDER BY n DESC`),
      run('methods', `WITH ${P}, ${LU}
        SELECT le.method AS key, COUNT(*)::int AS n FROM login_events le JOIN lu ON lu.id = le.user_id
         WHERE ${IN('le.created_at')} GROUP BY 1 ORDER BY n DESC`),

      run('scoreBands', `WITH ${P}, ${LU}, ${AT}
        SELECT LEAST(GREATEST(FLOOR(percentage / 10), 0), 9)::int AS band, COUNT(*)::int AS n
          FROM tx WHERE ${DONE} AND ${IN('tx.submitted_at')} AND percentage IS NOT NULL GROUP BY 1`),

      // Test by test
      run('tests', `WITH ${P}, ${LU}, ${AT}
        SELECT pt.id, pt.title, s.name AS subject, pt.is_published, pt.duration_mins, pt.target_role,
               (SELECT COUNT(*) FROM test_questions tq WHERE tq.test_id = pt.id)::int AS questions,
               COUNT(tx.id) FILTER (WHERE ${IN('tx.started_at')})::int AS started,
               COUNT(tx.id) FILTER (WHERE ${IN('tx.started_at')} AND ${DONE})::int AS started_done,
               COUNT(tx.id) FILTER (WHERE ${DONE} AND ${IN('tx.submitted_at')})::int AS submitted,
               COUNT(DISTINCT tx.user_id) FILTER (WHERE ${DONE} AND ${IN('tx.submitted_at')})::int AS takers,
               ROUND(AVG(tx.percentage) FILTER (WHERE ${DONE} AND ${IN('tx.submitted_at')}), 1)::float AS avg_score,
               MAX(tx.percentage) FILTER (WHERE ${DONE} AND ${IN('tx.submitted_at')})::float AS best,
               ROUND(AVG(tx.time_taken_sec) FILTER (WHERE ${DONE} AND ${IN('tx.submitted_at')}) / 60.0, 1)::float AS avg_minutes,
               MAX(tx.submitted_at) AS last_submitted
          FROM practice_tests pt
          LEFT JOIN subjects s ON s.id = pt.subject_id
          LEFT JOIN tx ON tx.test_id = pt.id
         WHERE ($4::bigint IS NULL OR pt.subject_id = $4) AND ($5::bigint IS NULL OR pt.id = $5)
         GROUP BY pt.id, s.name
         ORDER BY submitted DESC, started DESC, pt.created_at DESC
         LIMIT 60`),

      // Reads every answer in the range, by far the heaviest part, and moves slowly
      want('subjects', 'weakTopics', 'hardest')
        ? cached(`answers${JSON.stringify(f.params)}`, 10 * MINUTE, () => AnalyticsService.answers(query))
        : { subjects: [], topics: [], hardest: [] },

      // Learners with the most tests in the range
      run('learners', `WITH ${P}, ${LU}, ${AT}
        SELECT u.id, u.full_name, u.role, COUNT(*)::int AS submitted,
               ROUND(AVG(tx.percentage), 1)::float AS avg_score, MAX(tx.percentage)::float AS best,
               MAX(tx.submitted_at) AS last_submitted
          FROM tx JOIN users u ON u.id = tx.user_id
         WHERE ${DONE} AND ${IN('tx.submitted_at')}
         GROUP BY u.id
         ORDER BY submitted DESC, avg_score DESC
         LIMIT 10`),

      // Teachers by school (UDISE code from VSK)
      run('schools', `WITH ${P}, ${LU}, ${AT},
        t AS (SELECT lu.udise_code, COUNT(*)::int AS submitted, ROUND(AVG(tx.percentage), 1)::float AS avg_score
                FROM tx JOIN lu ON lu.id = tx.user_id WHERE ${DONE} AND ${IN('tx.submitted_at')} GROUP BY lu.udise_code),
        c AS (SELECT udise_code, COUNT(*)::int AS teachers, COUNT(*) FILTER (WHERE ${ACTIVE})::int AS active
                FROM lu WHERE udise_code IS NOT NULL GROUP BY udise_code)
        SELECT c.*, COALESCE(t.submitted, 0) AS submitted, t.avg_score, COUNT(*) OVER ()::int AS schools
          FROM c LEFT JOIN t USING (udise_code)
         ORDER BY submitted DESC, active DESC, teachers DESC, udise_code
         LIMIT 10`),

      // Latest sign-ins, submissions and new accounts
      run('recent', `WITH ${P}, ${LU}, ${AT}
        (SELECT 'login' AS kind, le.created_at AS ts, u.full_name, u.role, le.method AS detail, NULL::float AS score
           FROM login_events le JOIN lu u ON u.id = le.user_id WHERE ${IN('le.created_at')}
          ORDER BY le.created_at DESC LIMIT 12)
        UNION ALL
        (SELECT 'test', tx.submitted_at, u.full_name, u.role, tx.title, tx.percentage::float
           FROM tx JOIN users u ON u.id = tx.user_id WHERE ${DONE} AND ${IN('tx.submitted_at')}
          ORDER BY tx.submitted_at DESC LIMIT 12)
        UNION ALL
        (SELECT 'joined', lu.created_at, lu.full_name, lu.role, NULL, NULL
           FROM lu WHERE ${IN('lu.created_at')} ORDER BY lu.created_at DESC LIMIT 12)
        ORDER BY ts DESC LIMIT 14`),

      // Choices for the filter bar
      !want('options') ? { subjects: [], tests: [], roles: [] } : db.reportQuery(`SELECT
        (SELECT COALESCE(json_agg(x ORDER BY x.name), '[]') FROM (
           SELECT s.id, s.name FROM subjects s WHERE EXISTS (SELECT 1 FROM practice_tests pt WHERE pt.subject_id = s.id)) x) AS subjects,
        (SELECT COALESCE(json_agg(x ORDER BY x.title), '[]') FROM (
           SELECT id, title, subject_id FROM practice_tests) x) AS tests,
        (SELECT COALESCE(json_agg(DISTINCT role), '[]') FROM users WHERE role NOT IN ('admin', 'district')) AS roles`).then((r) => r.rows[0]),
    ]);

    const s = summary;
    const avg = num(s.avg_score);
    return {
      filters: { from: f.from, to: f.to, days: f.days, role: f.role, subject_id: f.subjectId, test_id: f.testId, bucket: f.bucket, district: f.district },
      summary: {
        registered: s.registered,
        newUsers: s.new_users, prevNewUsers: s.prev_new_users,
        everLoggedIn: s.ever_logged_in, neverLoggedIn: s.never_logged_in, dormant: s.dormant,
        activeUsers: s.active_users, prevActiveUsers: s.prev_active_users,
        logins: s.logins, prevLogins: s.prev_logins,
        started: s.started, startedDone: s.started_done,
        completionRate: pct(s.started_done, s.started),
        submitted: s.submitted, prevSubmitted: s.prev_submitted,
        timedOut: s.timed_out, inProgress: s.in_progress, abandoned: s.abandoned,
        takers: s.takers, prevTakers: s.prev_takers,
        avgScore: avg, prevAvgScore: num(s.prev_avg_score),
        avgMinutes: num(s.avg_minutes),
        passRate: pct(s.passed, s.submitted),
        practice: s.practice, prevPractice: s.prev_practice,
        practiceAccuracy: pct(s.practice_correct, s.practice), practisers: s.practisers,
        openReports: s.open_reports, liveTests: s.live_tests, questions: s.questions,
        trackingSince: s.tracking_since,
      },
      series,
      roles,
      heatmap: heat,
      devices,
      methods,
      scoreBands: Array.from({ length: 10 }, (_, i) => ({
        label: i === 9 ? '90–100' : `${i * 10}–${i * 10 + 9}`,
        count: bands.find((b) => b.band === i)?.n || 0,
      })),
      tests: tests.map((t) => ({ ...t, completion: pct(t.started_done, t.started) })),
      subjects: subjects.map((x) => ({ ...x, accuracy: pct(x.correct, x.answered) })),
      weakTopics: topics.map((x) => ({ ...x, accuracy: pct(x.correct, x.answered) })),
      hardest: hardest.map((x) => ({ ...x, accuracy: pct(x.correct, x.answered) })),
      learners,
      schools,
      recent,
      options,
    };
  }
}

module.exports = AnalyticsService;
module.exports.parseFilters = parseFilters;
