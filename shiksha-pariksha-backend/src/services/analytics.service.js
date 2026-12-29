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
 *               only for what it shows, so it does not wait for the heavy answer-by-answer parts.
 * The same filters within CACHE_MS share one result: several dashboards and TVs open at
 * once cost the database one run, not one each.
 * Admin and district officer accounts are never counted as learners.
 *
 * Every query starts with the same CTE `p`, so the nine parameters always have a type
 * and each query can use only the ones it needs. Filters use the parameters themselves
 * ($1::timestamptz ...), never p.s: through the CTE row Postgres cannot use an index for
 * a date range, and every query read all the answers of all time.
 */

const TZ = 'Asia/Kolkata';
const ROLES = ['teacher', 'student', 'parent', 'student_plus'];
const DAY = 86400000;
const MAX_DAYS = 3 * 366;
const CACHE_MS = 30 * 1000;
// Parts of the answer, in the order the queries run
const PARTS = ['summary', 'series', 'roles', 'heatmap', 'devices', 'methods', 'scoreBands', 'tests',
  'subjects', 'weakTopics', 'hardest', 'learners', 'schools', 'recent', 'options'];

const P = `p AS (
  SELECT $1::timestamptz AS s, $2::timestamptz AS e, $3::text AS role, $4::bigint AS subj,
         $5::bigint AS test, $6::timestamptz AS ps, $7::timestamptz AS pe, $8::text AS bk, $9::text AS dist
)`;
// Learner accounts that match the role filter
const LU = `lu AS (
  SELECT u.* FROM users u, p WHERE u.role NOT IN ('admin', 'district') AND ($3::text IS NULL OR u.role = $3::text)
     AND ($9::text IS NULL OR u.district_cd = $9::text)
)`;
// Attempts (tx) of those learners that match the subject and test filters
const AT = `tx AS (
  SELECT ta.*, pt.subject_id, pt.title, pt.duration_mins
    FROM test_attempts ta
    JOIN practice_tests pt ON pt.id = ta.test_id
    JOIN lu ON lu.id = ta.user_id, p
   WHERE ($4::bigint IS NULL OR pt.subject_id = $4::bigint) AND ($5::bigint IS NULL OR ta.test_id = $5::bigint)
)`;
const DONE = `tx.status <> 'in_progress'`;
// Open attempts still inside the test's time (+5 min grace). Anything older was left
// unfinished: the tab was closed and nobody submitted it, so it is not "live".
const LIVE = `tx.status = 'in_progress' AND tx.started_at > NOW() - interval '1 day'
  AND tx.started_at > NOW() - make_interval(mins => COALESCE(tx.duration_mins, 30) + 5)`;
const IN = (col) => `${col} >= $1::timestamptz AND ${col} < $2::timestamptz`;
const PREV = (col) => `${col} >= $6::timestamptz AND ${col} < $7::timestamptz`;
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

  const parts = q.parts ? new Set(String(q.parts).split(',').map((x) => x.trim()).filter((x) => PARTS.includes(x))) : null;

  const role = q.role ? String(q.role) : null;
  if (role && !ROLES.includes(role)) throw fail(`role must be one of ${ROLES.join(', ')}`);

  const start = new Date(`${from}T00:00:00+05:30`);
  const end = new Date(`${to}T00:00:00+05:30`).getTime() + DAY;
  const span = end - start.getTime();
  const bucket = days === 1 ? 'hour' : days <= 92 ? 'day' : days <= 400 ? 'week' : 'month';
  return {
    from, to, days, role, bucket, district,
    parts: parts && parts.size ? parts : null,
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

const cache = new Map(); // key -> { at, promise }

class AnalyticsService {
  static overview(query) {
    const f = parseFilters(query);
    const key = JSON.stringify([...f.params, f.parts ? [...f.parts].sort() : null]);
    const now = Date.now();
    const hit = cache.get(key);
    if (hit && now - hit.at < CACHE_MS) return hit.promise;
    for (const [k, v] of cache) if (now - v.at >= CACHE_MS) cache.delete(k);
    const promise = AnalyticsService.compute(f);
    cache.set(key, { at: now, promise });
    promise.catch(() => cache.delete(key));
    return promise;
  }

  static async compute(f) {
    const want = (name) => !f.parts || f.parts.has(name);
    const run = (name, sql) => (want(name)
      ? db.query(sql, f.params).then((r) => r.rows)
      : Promise.resolve(name === 'summary' ? [{}] : []));

    const [
      [summary], series, roles, heat, devices, methods, bands, tests, subjects, topics,
      hardest, learners, schools, recent, options,
    ] = await Promise.all([
      // Headline numbers, with the previous period of the same length for comparison
      run('summary', `WITH ${P}, ${LU}, ${AT},
        act AS (
          SELECT user_id, created_at AS t FROM login_events WHERE user_id IN (SELECT id FROM lu)
          UNION ALL SELECT id, last_login_at FROM lu WHERE last_login_at IS NOT NULL
          UNION ALL SELECT user_id, started_at FROM tx
          UNION ALL SELECT user_id, answered_at FROM practice_answers WHERE user_id IN (SELECT id FROM lu)
        ),
        pa AS (
          SELECT pa.* FROM practice_answers pa
            JOIN lu ON lu.id = pa.user_id
            JOIN questions q ON q.id = pa.question_id, p
           WHERE $5::bigint IS NULL AND ($4::bigint IS NULL OR q.subject_id = $4::bigint)
        )
        SELECT
          (SELECT COUNT(*) FROM lu)::int                                              AS registered,
          (SELECT COUNT(*) FROM lu, p WHERE ${IN('created_at')})::int                 AS new_users,
          (SELECT COUNT(*) FROM lu, p WHERE ${PREV('created_at')})::int               AS prev_new_users,
          (SELECT COUNT(*) FROM lu WHERE last_login_at IS NOT NULL)::int              AS ever_logged_in,
          (SELECT COUNT(*) FROM lu WHERE last_login_at IS NULL)::int                  AS never_logged_in,
          (SELECT COUNT(*) FROM lu WHERE last_login_at < NOW() - interval '30 days')::int AS dormant,
          (SELECT COUNT(DISTINCT user_id) FROM act, p WHERE ${IN('t')})::int          AS active_users,
          (SELECT COUNT(DISTINCT user_id) FROM act, p WHERE ${PREV('t')})::int        AS prev_active_users,
          (SELECT COUNT(*) FROM login_events le JOIN lu ON lu.id = le.user_id, p WHERE ${IN('le.created_at')})::int AS logins,
          (SELECT COUNT(*) FROM login_events le JOIN lu ON lu.id = le.user_id, p WHERE ${PREV('le.created_at')})::int AS prev_logins,
          (SELECT COUNT(*) FROM tx, p WHERE ${IN('tx.started_at')})::int              AS started,
          (SELECT COUNT(*) FROM tx, p WHERE ${IN('tx.started_at')} AND ${DONE})::int  AS started_done,
          (SELECT COUNT(*) FROM tx, p WHERE ${DONE} AND ${IN('tx.submitted_at')})::int AS submitted,
          (SELECT COUNT(*) FROM tx, p WHERE ${DONE} AND ${PREV('tx.submitted_at')})::int AS prev_submitted,
          (SELECT COUNT(*) FROM tx, p WHERE tx.status = 'timed_out' AND ${IN('tx.submitted_at')})::int AS timed_out,
          (SELECT COUNT(*) FROM tx WHERE ${LIVE})::int                                AS in_progress,
          (SELECT COUNT(*) FROM tx, p WHERE ${IN('tx.started_at')} AND tx.status = 'in_progress' AND NOT (${LIVE}))::int AS abandoned,
          (SELECT COUNT(DISTINCT user_id) FROM tx, p WHERE ${DONE} AND ${IN('tx.submitted_at')})::int AS takers,
          (SELECT COUNT(DISTINCT user_id) FROM tx, p WHERE ${DONE} AND ${PREV('tx.submitted_at')})::int AS prev_takers,
          (SELECT ROUND(AVG(percentage), 1) FROM tx, p WHERE ${DONE} AND ${IN('tx.submitted_at')}) AS avg_score,
          (SELECT ROUND(AVG(percentage), 1) FROM tx, p WHERE ${DONE} AND ${PREV('tx.submitted_at')}) AS prev_avg_score,
          (SELECT ROUND(AVG(time_taken_sec) / 60.0, 1) FROM tx, p WHERE ${DONE} AND ${IN('tx.submitted_at')}) AS avg_minutes,
          (SELECT COUNT(*) FILTER (WHERE percentage >= 40) FROM tx, p WHERE ${DONE} AND ${IN('tx.submitted_at')})::int AS passed,
          (SELECT COUNT(*) FROM pa, p WHERE ${IN('pa.answered_at')})::int             AS practice,
          (SELECT COUNT(*) FROM pa, p WHERE ${PREV('pa.answered_at')})::int           AS prev_practice,
          (SELECT COUNT(*) FILTER (WHERE is_correct) FROM pa, p WHERE ${IN('pa.answered_at')})::int AS practice_correct,
          (SELECT COUNT(DISTINCT user_id) FROM pa, p WHERE ${IN('pa.answered_at')})::int AS practisers,
          (SELECT COUNT(*) FROM question_reports WHERE status = 'open')::int         AS open_reports,
          (SELECT COUNT(*) FROM practice_tests WHERE is_published)::int              AS live_tests,
          (SELECT COUNT(*) FROM questions)::int                                      AS questions,
          (SELECT MIN(created_at) FROM login_events)                                 AS tracking_since`),

      // One row per hour, day, week or month of the range
      run('series', `WITH ${P}, ${LU}, ${AT},
        b AS (
          SELECT gs AS t FROM p,
            generate_series(date_trunc($8::text, ${LOCAL('$1::timestamptz')}), ${LOCAL('$2::timestamptz')} - interval '1 second', ('1 ' || $8::text)::interval) gs
        ),
        li AS (SELECT date_trunc($8::text, ${LOCAL('le.created_at')}) AS t, COUNT(*) AS n, COUNT(DISTINCT le.user_id) AS u
                 FROM login_events le JOIN lu ON lu.id = le.user_id, p WHERE ${IN('le.created_at')} GROUP BY 1),
        su AS (SELECT date_trunc($8::text, ${LOCAL('tx.submitted_at')}) AS t, COUNT(*) AS n, COUNT(DISTINCT tx.user_id) AS u,
                      AVG(tx.percentage) AS avg
                 FROM tx, p WHERE ${DONE} AND ${IN('tx.submitted_at')} GROUP BY 1),
        nu AS (SELECT date_trunc($8::text, ${LOCAL('lu.created_at')}) AS t, COUNT(*) AS n
                 FROM lu, p WHERE ${IN('lu.created_at')} GROUP BY 1),
        pr AS (SELECT date_trunc($8::text, ${LOCAL('pa.answered_at')}) AS t, COUNT(*) AS n
                 FROM practice_answers pa JOIN lu ON lu.id = pa.user_id, p WHERE ${IN('pa.answered_at')} GROUP BY 1)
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
      run('roles', `WITH ${P}, ${LU}, ${AT}
        SELECT lu.role,
               COUNT(*)::int AS registered,
               COUNT(*) FILTER (WHERE ${IN('lu.created_at')})::int AS new_users,
               COUNT(*) FILTER (WHERE lu.last_login_at IS NULL)::int AS never_logged_in,
               COUNT(*) FILTER (WHERE ${IN('lu.last_login_at')} OR EXISTS (
                 SELECT 1 FROM login_events le WHERE le.user_id = lu.id AND ${IN('le.created_at')}))::int AS active_users,
               (SELECT COUNT(*) FROM login_events le JOIN lu u ON u.id = le.user_id
                 WHERE u.role = lu.role AND ${IN('le.created_at')})::int AS logins,
               (SELECT COUNT(*) FROM tx JOIN lu u ON u.id = tx.user_id
                 WHERE u.role = lu.role AND ${DONE} AND ${IN('tx.submitted_at')})::int AS submitted,
               (SELECT COUNT(DISTINCT tx.user_id) FROM tx JOIN lu u ON u.id = tx.user_id
                 WHERE u.role = lu.role AND ${DONE} AND ${IN('tx.submitted_at')})::int AS takers,
               (SELECT ROUND(AVG(tx.percentage), 1)::float FROM tx JOIN lu u ON u.id = tx.user_id
                 WHERE u.role = lu.role AND ${DONE} AND ${IN('tx.submitted_at')}) AS avg_score
          FROM lu, p
         GROUP BY lu.role
         ORDER BY registered DESC`),

      // When people use the portal: weekday x hour, India time
      run('heatmap', `WITH ${P}, ${LU}, ${AT},
        ev AS (
          SELECT le.created_at AS t FROM login_events le JOIN lu ON lu.id = le.user_id
          UNION ALL SELECT started_at FROM tx
        )
        SELECT EXTRACT(ISODOW FROM ${LOCAL('t')})::int AS dow, EXTRACT(HOUR FROM ${LOCAL('t')})::int AS hour, COUNT(*)::int AS n
          FROM ev, p WHERE ${IN('t')}
         GROUP BY 1, 2`),

      run('devices', `WITH ${P}, ${LU}
        SELECT le.device AS key, COUNT(*)::int AS n FROM login_events le JOIN lu ON lu.id = le.user_id, p
         WHERE ${IN('le.created_at')} GROUP BY 1 ORDER BY n DESC`),
      run('methods', `WITH ${P}, ${LU}
        SELECT le.method AS key, COUNT(*)::int AS n FROM login_events le JOIN lu ON lu.id = le.user_id, p
         WHERE ${IN('le.created_at')} GROUP BY 1 ORDER BY n DESC`),

      run('scoreBands', `WITH ${P}, ${LU}, ${AT}
        SELECT LEAST(GREATEST(FLOOR(percentage / 10), 0), 9)::int AS band, COUNT(*)::int AS n
          FROM tx, p WHERE ${DONE} AND ${IN('tx.submitted_at')} AND percentage IS NOT NULL GROUP BY 1`),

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
          LEFT JOIN tx ON tx.test_id = pt.id, p
         WHERE ($4::bigint IS NULL OR pt.subject_id = $4::bigint) AND ($5::bigint IS NULL OR pt.id = $5::bigint)
         GROUP BY pt.id, s.name
         ORDER BY submitted DESC, started DESC, pt.created_at DESC
         LIMIT 60`),

      // Accuracy by subject and by topic, from answers in submitted tests
      // (per person first, so the people are counted without sorting every answer)
      run('subjects', `WITH ${P}, ${LU}, ${AT},
        per AS (
          SELECT s.name AS subject, tx.user_id, COUNT(*) AS answered, COUNT(*) FILTER (WHERE aa.is_correct) AS correct
            FROM attempt_answers aa
            JOIN tx ON tx.id = aa.attempt_id
            JOIN questions q ON q.id = aa.question_id
            JOIN subjects s ON s.id = q.subject_id
           WHERE ${DONE} AND ${IN('tx.submitted_at')} AND aa.selected_key IS NOT NULL
           GROUP BY s.name, tx.user_id
        )
        SELECT subject, SUM(answered)::int AS answered, SUM(correct)::int AS correct, COUNT(*)::int AS learners
          FROM per GROUP BY subject ORDER BY answered DESC`),
      run('weakTopics', `WITH ${P}, ${LU}, ${AT}
        SELECT q.topic, s.name AS subject, COUNT(*)::int AS answered, COUNT(*) FILTER (WHERE aa.is_correct)::int AS correct
          FROM attempt_answers aa
          JOIN tx ON tx.id = aa.attempt_id
          JOIN questions q ON q.id = aa.question_id
          JOIN subjects s ON s.id = q.subject_id, p
         WHERE ${DONE} AND ${IN('tx.submitted_at')} AND aa.selected_key IS NOT NULL AND q.topic IS NOT NULL
         GROUP BY q.topic, s.name HAVING COUNT(*) >= 5
         ORDER BY COUNT(*) FILTER (WHERE aa.is_correct)::float / COUNT(*), COUNT(*) DESC
         LIMIT 8`),

      // Questions most people get wrong, and the wrong option they pick most
      run('hardest', `WITH ${P}, ${LU}, ${AT},
        ans AS (
          SELECT aa.question_id, aa.selected_key, aa.is_correct
            FROM attempt_answers aa JOIN tx ON tx.id = aa.attempt_id, p
           WHERE ${DONE} AND ${IN('tx.submitted_at')} AND aa.selected_key IS NOT NULL
        ),
        agg AS (
          SELECT question_id, COUNT(*)::int AS answered, COUNT(*) FILTER (WHERE is_correct)::int AS correct
            FROM ans GROUP BY question_id HAVING COUNT(*) >= 3
        ),
        top AS (SELECT * FROM agg ORDER BY correct::float / answered, answered DESC LIMIT 8),
        -- the wrong option picked most, counted once for the eight questions shown
        wrong AS (
          SELECT DISTINCT ON (ans.question_id) ans.question_id, ans.selected_key
            FROM ans JOIN top ON top.question_id = ans.question_id
           WHERE NOT ans.is_correct
           GROUP BY ans.question_id, ans.selected_key
           ORDER BY ans.question_id, COUNT(*) DESC, ans.selected_key
        )
        SELECT top.*, LEFT(COALESCE(NULLIF(q.question_text_en, ''), q.question_text_hi), 160) AS text,
               s.name AS subject, q.topic,
               (SELECT option_key FROM question_options WHERE question_id = q.id AND is_correct LIMIT 1) AS correct_key,
               wrong.selected_key AS common_wrong
          FROM top
          JOIN questions q ON q.id = top.question_id
          LEFT JOIN subjects s ON s.id = q.subject_id
          LEFT JOIN wrong ON wrong.question_id = top.question_id
         ORDER BY top.correct::float / top.answered, top.answered DESC`),

      // Learners with the most tests in the range
      run('learners', `WITH ${P}, ${LU}, ${AT}
        SELECT u.id, u.full_name, u.role, COUNT(*)::int AS submitted,
               ROUND(AVG(tx.percentage), 1)::float AS avg_score, MAX(tx.percentage)::float AS best,
               MAX(tx.submitted_at) AS last_submitted
          FROM tx JOIN users u ON u.id = tx.user_id, p
         WHERE ${DONE} AND ${IN('tx.submitted_at')}
         GROUP BY u.id
         ORDER BY submitted DESC, avg_score DESC
         LIMIT 10`),

      // Teachers by school (UDISE code from VSK)
      // (tests are added up once per school, not looked up school by school)
      run('schools', `WITH ${P}, ${LU}, ${AT},
        sub AS (
          SELECT lu.udise_code, COUNT(*) AS n, ROUND(AVG(tx.percentage), 1)::float AS avg
            FROM tx JOIN lu ON lu.id = tx.user_id
           WHERE ${DONE} AND ${IN('tx.submitted_at')} AND lu.udise_code IS NOT NULL
           GROUP BY lu.udise_code
        ),
        seen AS (SELECT DISTINCT le.user_id FROM login_events le WHERE ${IN('le.created_at')})
        SELECT lu.udise_code, COUNT(*)::int AS teachers,
               COUNT(*) FILTER (WHERE ${IN('lu.last_login_at')} OR seen.user_id IS NOT NULL)::int AS active,
               COALESCE(MAX(sub.n), 0)::int AS submitted,
               MAX(sub.avg) AS avg_score,
               COUNT(*) OVER ()::int AS schools
          FROM lu
          LEFT JOIN seen ON seen.user_id = lu.id
          LEFT JOIN sub ON sub.udise_code = lu.udise_code
         WHERE lu.udise_code IS NOT NULL
         GROUP BY lu.udise_code
         ORDER BY submitted DESC, active DESC, teachers DESC, lu.udise_code
         LIMIT 10`),

      // Latest sign-ins, submissions and new accounts
      run('recent', `WITH ${P}, ${LU}, ${AT}
        (SELECT 'login' AS kind, le.created_at AS ts, u.full_name, u.role, le.method AS detail, NULL::float AS score
           FROM login_events le JOIN lu u ON u.id = le.user_id, p WHERE ${IN('le.created_at')}
          ORDER BY le.created_at DESC LIMIT 12)
        UNION ALL
        (SELECT 'test', tx.submitted_at, u.full_name, u.role, tx.title, tx.percentage::float
           FROM tx JOIN users u ON u.id = tx.user_id, p WHERE ${DONE} AND ${IN('tx.submitted_at')}
          ORDER BY tx.submitted_at DESC LIMIT 12)
        UNION ALL
        (SELECT 'joined', lu.created_at, lu.full_name, lu.role, NULL, NULL
           FROM lu, p WHERE ${IN('lu.created_at')} ORDER BY lu.created_at DESC LIMIT 12)
        ORDER BY ts DESC LIMIT 14`),

      // Choices for the filter bar
      !want('options') ? Promise.resolve({ subjects: [], tests: [], roles: [] }) : db.query(`SELECT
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
      parts: f.parts ? [...f.parts] : PARTS,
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
