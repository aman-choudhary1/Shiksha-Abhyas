const db = require('../config/db');
const { parseFilters } = require('./analytics.service');

/*
 * Learning insights: who takes tests, who practises, who does both, who does neither,
 * and how many questions people answered in all.
 *
 * Filters are the same as the dashboard's (from, to, role, subject_id, test_id, district), plus
 *   all=1   from the first activity on the portal until today (at most three years)
 *
 * What counts
 *   took a test   submitted at least one test in the period (time ran out also counts as submitted)
 *   practised     answered at least one practice question in the period
 *   unfinished    started a test in the period, never submitted it, and its time is over.
 *                 The answers given in it were saved, so they are counted, but always apart.
 * Admin and district officer accounts are never counted.
 *
 * It reads every answer of the period, so one result is shared for CACHE_MS. For an hour after
 * that the old result is still given at once, while a fresh one is worked out.
 */

const TZ = 'Asia/Kolkata';
const CACHE_MS = 10 * 60 * 1000;
const STALE_MS = 60 * 60 * 1000;
const MAX_DAYS = 1095;
const DAY = 86400000;

// Dashboard queries have their own connections where the database module offers them
const run = (sql, params) => (db.reportQuery || db.query)(sql, params).then((r) => r.rows);

const LOCAL = (col) => `(${col} AT TIME ZONE '${TZ}')`;
const IN = (col) => `${col} >= $1::timestamptz AND ${col} < $2::timestamptz`;

/** $1 from, $2 to, $3 role, $4 subject, $5 test, $6 district */
const LEARNERS = `lu AS (
  SELECT * FROM users
   WHERE role NOT IN ('admin', 'district')
     AND ($3::text IS NULL OR role = $3::text)
     AND ($6::text IS NULL OR district_cd = $6::text)
)`;

/**
 * One row per attempt of the period (att), with the answers saved in it.
 * Over a long period nearly every answer is needed: adding them all up without the join lets
 * Postgres use several workers. Over a short one the join reads only the answers it needs.
 */
const attempts = (f) => `a0 AS MATERIALIZED (
  SELECT ta.id, ta.user_id, ta.test_id, ta.started_at, ta.submitted_at, ta.percentage::float AS pct,
         ta.status <> 'in_progress' AS done,
         ta.status = 'in_progress'
           AND ta.started_at > NOW() - make_interval(mins => COALESCE(pt.duration_mins, 30) + 5) AS live
    FROM test_attempts ta
    JOIN practice_tests pt ON pt.id = ta.test_id
   WHERE ta.user_id IN (SELECT id FROM lu)
     AND ($4::bigint IS NULL OR pt.subject_id = $4::bigint)
     AND ($5::bigint IS NULL OR ta.test_id = $5::bigint)
     AND ((ta.status <> 'in_progress' AND ${IN('ta.submitted_at')})
       OR (ta.status = 'in_progress' AND ${IN('ta.started_at')}))
),
an AS (
  SELECT aa.attempt_id, COUNT(*) AS answered, COUNT(*) FILTER (WHERE aa.is_correct) AS correct
    FROM attempt_answers aa ${f.all || f.days > 45 ? '' : 'JOIN a0 ON a0.id = aa.attempt_id'}
   WHERE aa.selected_key IS NOT NULL
   GROUP BY aa.attempt_id
),
att AS MATERIALIZED (
  SELECT a0.*, NOT a0.done AND NOT a0.live AS unfinished,
         COALESCE(an.answered, 0)::int AS answered, COALESCE(an.correct, 0)::int AS correct,
         ${LOCAL('COALESCE(a0.submitted_at, a0.started_at)')} AS t
    FROM a0 LEFT JOIN an ON an.attempt_id = a0.id
)`;

/** Practice per person and hour. A single test has no practice, so the test filter empties it. */
const PRACTICE = `pr AS MATERIALIZED (
  SELECT pa.user_id, date_trunc('hour', ${LOCAL('pa.answered_at')}) AS t, COUNT(*) AS n, COUNT(*) FILTER (WHERE pa.is_correct) AS correct
    FROM practice_answers pa
   WHERE pa.user_id IN (SELECT id FROM lu) AND ${IN('pa.answered_at')} AND $5::bigint IS NULL
     AND ($4::bigint IS NULL OR EXISTS (SELECT 1 FROM questions q WHERE q.id = pa.question_id AND q.subject_id = $4::bigint))
   GROUP BY 1, 2
)`;

/** One row per account with what it did in the period, and the one group it belongs to */
const PEOPLE = `ppl AS MATERIALIZED (
  SELECT lu.id, lu.role, lu.district_cd, lu.last_login_at,
         COALESCE(a.started, 0)::int AS started, COALESCE(a.submitted, 0)::int AS submitted,
         COALESCE(a.unfinished, 0)::int AS unfinished,
         a.avg_score, a.best_score,
         COALESCE(a.test_q, 0)::int AS test_q, COALESCE(a.test_ok, 0)::int AS test_ok,
         COALESCE(a.left_q, 0)::int AS left_q,
         COALESCE(p.n, 0)::int AS practice_q, COALESCE(p.correct, 0)::int AS practice_ok,
         COALESCE(d.days, 0)::int AS days, d.last_at,
         CASE WHEN a.submitted > 0 AND p.n > 0 THEN 'both'
              WHEN a.submitted > 0             THEN 'test_only'
              WHEN p.n > 0                     THEN 'practice_only'
              WHEN a.started > 0               THEN 'started_only'
              WHEN lu.last_login_at IS NOT NULL THEN 'signed_in_only'
              ELSE 'never_signed_in' END AS grp
    FROM lu
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS started, COUNT(*) FILTER (WHERE done) AS submitted, COUNT(*) FILTER (WHERE unfinished) AS unfinished,
             AVG(pct) FILTER (WHERE done) AS avg_score, MAX(pct) FILTER (WHERE done) AS best_score,
             SUM(answered) FILTER (WHERE done) AS test_q, SUM(correct) FILTER (WHERE done) AS test_ok,
             SUM(answered) FILTER (WHERE NOT done) AS left_q
        FROM att GROUP BY user_id
    ) a ON a.user_id = lu.id
    LEFT JOIN (SELECT user_id, SUM(n) AS n, SUM(correct) AS correct FROM pr GROUP BY user_id) p ON p.user_id = lu.id
    LEFT JOIN (
      SELECT user_id, COUNT(DISTINCT t::date) AS days, MAX(t) AS last_at
        FROM (SELECT user_id, t FROM att UNION ALL SELECT user_id, t FROM pr) x GROUP BY user_id
    ) d ON d.user_id = lu.id
)`;

// Did anything at all: started a test (submitted or not) or answered a practice question
const ACTIVE = '(started > 0 OR practice_q > 0)';
const GROUPS = ['test_only', 'both', 'practice_only', 'started_only', 'signed_in_only', 'never_signed_in'];

const pct = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);
const round1 = (v) => (v === null || v === undefined ? null : Math.round(Number(v) * 10) / 10);
const per = (total, people) => (people ? Math.round(total / people) : null);

let firstDay = null; // { at, day }: the first activity does not move, so an hour is fine
async function firstActivity() {
  if (firstDay && Date.now() - firstDay.at < 3600000) return firstDay.day;
  const [r] = await run(`SELECT to_char(${LOCAL(`LEAST(
      (SELECT MIN(started_at) FROM test_attempts), (SELECT MIN(answered_at) FROM practice_answers),
      (SELECT MIN(created_at) FROM login_events))`)}, 'YYYY-MM-DD') AS day`, []);
  firstDay = { at: Date.now(), day: r.day };
  return r.day;
}

/** Filters of the request, with all=1 turned into real dates. Also used by the report downloads. */
async function resolve(query = {}) {
  const all = query.all === '1' || query.all === 'true';
  if (!all) return { ...parseFilters(query), all };
  const today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const oldest = new Date(Date.parse(`${today}T00:00:00Z`) - MAX_DAYS * DAY).toISOString().slice(0, 10);
  const first = (await firstActivity()) || today;
  return { ...parseFilters({ ...query, from: first > oldest ? first : oldest, to: today }), all };
}

const paramsOf = (f) => [f.params[0], f.params[1], f.role, f.subjectId, f.testId, f.district];

const cache = new Map();

class InsightsService {
  static async overview(query) {
    const f = await resolve(query);
    const key = JSON.stringify([f.from, f.to, f.role, f.subjectId, f.testId, f.district]);
    const now = Date.now();
    const hit = cache.get(key);
    const refresh = () => {
      const promise = InsightsService.compute(f);
      if (cache.size >= 100) cache.delete(cache.keys().next().value);
      return promise;
    };
    if (hit && now - hit.at < CACHE_MS) return hit.promise;
    if (hit && now - hit.at < STALE_MS) {
      // Nobody waits for a refresh: the last result is shown while the new one is worked out
      if (!hit.busy) {
        hit.busy = true;
        const promise = refresh();
        promise.then(() => cache.set(key, { at: Date.now(), promise }), () => { hit.busy = false; });
      }
      return hit.promise;
    }
    const promise = refresh();
    cache.set(key, { at: now, promise });
    promise.catch(() => cache.delete(key));
    return promise;
  }

  static async compute(f) {
    const unit = f.bucket; // hour | day | week | month, one of our own words
    const params = paramsOf(f);
    const [[r], subjects] = await Promise.all([
      run(`WITH ${LEARNERS}, ${attempts(f)}, ${PRACTICE}, ${PEOPLE},
        size AS (SELECT test_id, COUNT(*) AS n FROM test_questions GROUP BY test_id),
        scored AS (
          SELECT user_id, pct, ROW_NUMBER() OVER w AS first, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY submitted_at DESC, id DESC) AS last,
                 COUNT(*) OVER (PARTITION BY user_id) AS n
            FROM att WHERE done AND pct IS NOT NULL WINDOW w AS (PARTITION BY user_id ORDER BY submitted_at, id)
        ),
        ev AS (
          SELECT date_trunc('${unit}', t) AS t, user_id, 1 AS test, 0 AS practice, answered AS test_q, 0::bigint AS practice_q FROM att WHERE done
          UNION ALL SELECT date_trunc('${unit}', t), user_id, 0, 0, 0, 0 FROM att WHERE NOT done
          UNION ALL SELECT date_trunc('${unit}', t), user_id, 0, 1, 0, n FROM pr
        ),
        evs AS (
          SELECT t, COUNT(DISTINCT user_id) AS learners, COUNT(DISTINCT user_id) FILTER (WHERE test = 1) AS testers,
                 COUNT(DISTINCT user_id) FILTER (WHERE practice = 1) AS practisers,
                 SUM(test_q) AS test_q, SUM(practice_q) AS practice_q
            FROM ev GROUP BY t
        ),
        recent AS (
          SELECT t, COUNT(DISTINCT user_id) FILTER (WHERE k = 1) AS testers, COUNT(DISTINCT user_id) FILTER (WHERE k = 2) AS practisers
            FROM (SELECT t::date AS t, user_id, 1 AS k FROM att WHERE done UNION ALL SELECT t::date, user_id, 2 FROM pr) x
           WHERE t >= (${LOCAL('$2::timestamptz')})::date - 30 GROUP BY t
        )
        SELECT
          (SELECT json_object_agg(grp, json_build_object('people', n, 'avg_score', avg)) FROM
             (SELECT grp, COUNT(*) AS n, SUM(avg_score * submitted) / NULLIF(SUM(submitted), 0) AS avg FROM ppl GROUP BY grp) x) AS groups,
          (SELECT row_to_json(x) FROM (
             SELECT COUNT(*) AS registered, COUNT(last_login_at) AS signed_in,
                    COUNT(*) FILTER (WHERE unfinished > 0) AS unfinished_people,
                    SUM(started) AS started, SUM(submitted) AS submitted, SUM(unfinished) AS unfinished,
                    SUM(test_q) AS test_q, SUM(test_ok) AS test_ok, SUM(left_q) AS left_q,
                    SUM(practice_q) AS practice_q, SUM(practice_ok) AS practice_ok,
                    COUNT(*) FILTER (WHERE ${ACTIVE}) AS learners,
                    COUNT(*) FILTER (WHERE ${ACTIVE} AND days >= 2) AS returned
               FROM ppl) x) AS totals,
          (SELECT row_to_json(x) FROM (
             SELECT COUNT(*) FILTER (WHERE days = 1) AS d1, COUNT(*) FILTER (WHERE days BETWEEN 2 AND 3) AS d2,
                    COUNT(*) FILTER (WHERE days BETWEEN 4 AND 7) AS d4, COUNT(*) FILTER (WHERE days > 7) AS d8,
                    COUNT(*) FILTER (WHERE submitted = 1) AS t1, COUNT(*) FILTER (WHERE submitted BETWEEN 2 AND 3) AS t2,
                    COUNT(*) FILTER (WHERE submitted BETWEEN 4 AND 9) AS t4, COUNT(*) FILTER (WHERE submitted > 9) AS t10
               FROM ppl WHERE ${ACTIVE}) x) AS habits,
          (SELECT row_to_json(x) FROM (
             SELECT COUNT(*) FILTER (WHERE answered = 0) AS none,
                    COUNT(*) FILTER (WHERE answered > 0 AND answered * 2 < COALESCE(size.n, 0)) AS under_half,
                    COUNT(*) FILTER (WHERE answered > 0 AND answered * 2 >= COALESCE(size.n, 0) AND answered < COALESCE(size.n, 0)) AS over_half,
                    COUNT(*) FILTER (WHERE answered > 0 AND answered >= COALESCE(size.n, 0)) AS every
               FROM att LEFT JOIN size ON size.test_id = att.test_id WHERE unfinished) x) AS unfinished,
          (SELECT row_to_json(x) FROM (
             SELECT COUNT(*) FILTER (WHERE first = 1) AS people, AVG(pct) FILTER (WHERE first = 1) AS first, AVG(pct) FILTER (WHERE last = 1) AS latest
               FROM scored WHERE n > 1) x) AS progress,
          (SELECT COALESCE(json_agg(x ORDER BY x.t), '[]') FROM (
             SELECT to_char(b.t, 'YYYY-MM-DD"T"HH24:MI') AS t, COALESCE(learners, 0)::int AS learners, COALESCE(testers, 0)::int AS testers,
                    COALESCE(practisers, 0)::int AS practisers, COALESCE(test_q, 0)::int AS test_q, COALESCE(practice_q, 0)::int AS practice_q
               FROM generate_series(date_trunc('${unit}', ${LOCAL('$1::timestamptz')}), ${LOCAL('$2::timestamptz')} - interval '1 second', interval '1 ${unit}') b(t)
               LEFT JOIN evs ON evs.t = b.t) x) AS series,
          (SELECT json_agg(x ORDER BY x.t) FROM (
             SELECT to_char(b.t, 'YYYY-MM-DD"T"HH24:MI') AS t, COALESCE(testers, 0)::int AS testers, COALESCE(practisers, 0)::int AS practisers
               FROM generate_series((${LOCAL('$2::timestamptz')})::date - 30, (${LOCAL('$2::timestamptz')})::date - 1, interval '1 day') b(t)
               LEFT JOIN recent ON recent.t = b.t::date) x) AS recent,
          (SELECT COALESCE(json_agg(x ORDER BY x.learners DESC, x.registered DESC), '[]') FROM (
             SELECT district_cd, COUNT(*)::int AS registered, COUNT(last_login_at)::int AS signed_in,
                    COUNT(*) FILTER (WHERE ${ACTIVE})::int AS learners,
                    COUNT(*) FILTER (WHERE submitted > 0)::int AS testers, COUNT(*) FILTER (WHERE practice_q > 0)::int AS practisers,
                    SUM(test_q + practice_q)::int AS questions,
                    ROUND((SUM(avg_score * submitted) / NULLIF(SUM(submitted), 0))::numeric, 1)::float AS avg_score
               FROM ppl WHERE district_cd IS NOT NULL GROUP BY district_cd) x) AS districts`, params),

      // Tests and practice subject by subject (answers are added up per question first)
      run(`WITH ${LEARNERS}, ${attempts(f)},
        tq AS (
          SELECT aa.question_id, COUNT(*) AS n, COUNT(*) FILTER (WHERE aa.is_correct) AS ok
            FROM attempt_answers aa JOIN a0 ON a0.id = aa.attempt_id
           WHERE a0.done AND aa.selected_key IS NOT NULL GROUP BY 1
        ),
        pq AS (
          SELECT question_id, COUNT(*) AS n, COUNT(*) FILTER (WHERE is_correct) AS ok
            FROM practice_answers
           WHERE user_id IN (SELECT id FROM lu) AND ${IN('answered_at')} AND $5::bigint IS NULL GROUP BY 1
        )
        SELECT s.name AS subject,
               COALESCE(SUM(tq.n), 0)::int AS test_q, COALESCE(SUM(tq.ok), 0)::int AS test_ok,
               COALESCE(SUM(pq.n), 0)::int AS practice_q, COALESCE(SUM(pq.ok), 0)::int AS practice_ok
          FROM questions q
          JOIN subjects s ON s.id = q.subject_id
          LEFT JOIN tq ON tq.question_id = q.id
          LEFT JOIN pq ON pq.question_id = q.id
         WHERE (tq.n > 0 OR pq.n > 0) AND ($4::bigint IS NULL OR q.subject_id = $4::bigint)
         GROUP BY s.name
         ORDER BY COALESCE(SUM(tq.n), 0) + COALESCE(SUM(pq.n), 0) DESC`, params),
    ]);

    const t = Object.fromEntries(Object.entries(r.totals).map(([k, v]) => [k, Number(v) || 0]));
    const group = (k) => r.groups?.[k]?.people || 0;
    const groups = GROUPS.map((key) => ({
      key, people: group(key), share: pct(group(key), t.registered), avgScore: round1(r.groups?.[key]?.avg_score),
    }));
    const testers = group('both') + group('test_only');
    const practisers = group('both') + group('practice_only');
    const total = t.test_q + t.left_q + t.practice_q;
    return {
      filters: { from: f.from, to: f.to, days: f.days, all: f.all, role: f.role, district: f.district, subject_id: f.subjectId, test_id: f.testId, bucket: unit },
      asOf: new Date().toISOString(),
      people: {
        registered: t.registered, signedIn: t.signed_in, learners: t.learners, testers, practisers,
        startedOnly: group('started_only'), unfinishedPeople: t.unfinished_people, returned: t.returned,
        learnerShare: pct(t.learners, t.registered), testerShare: pct(testers, t.registered),
        practiserShare: pct(practisers, t.registered), returnedShare: pct(t.returned, t.learners),
      },
      groups,
      questions: {
        total, test: t.test_q, unfinished: t.left_q, practice: t.practice_q,
        testAccuracy: pct(t.test_ok, t.test_q), practiceAccuracy: pct(t.practice_ok, t.practice_q),
        perTester: per(t.test_q, testers), perPractiser: per(t.practice_q, practisers),
        perLearner: per(total, t.learners),
      },
      tests: {
        started: t.started, submitted: t.submitted, unfinished: t.unfinished,
        running: t.started - t.submitted - t.unfinished,
        perTester: testers ? round1(t.submitted / testers) : null,
        progress: r.unfinished,
      },
      habits: {
        days: [['1 day', r.habits.d1], ['2–3 days', r.habits.d2], ['4–7 days', r.habits.d4], ['8+ days', r.habits.d8]].map(([label, value]) => ({ label, value })),
        tests: [['1 test', r.habits.t1], ['2–3 tests', r.habits.t2], ['4–9 tests', r.habits.t4], ['10+ tests', r.habits.t10]].map(([label, value]) => ({ label, value })),
      },
      progress: { people: r.progress.people, first: round1(r.progress.first), latest: round1(r.progress.latest) },
      series: r.series,
      recentDays: r.recent, // the last 30 days of the period, day by day
      districts: r.districts,
      subjects: subjects.map((s) => ({
        ...s, answered: s.test_q + s.practice_q,
        testAccuracy: pct(s.test_ok, s.test_q), practiceAccuracy: pct(s.practice_ok, s.practice_q),
      })),
    };
  }
}

module.exports = InsightsService;
module.exports.resolve = resolve;
module.exports.paramsOf = paramsOf;
module.exports.GROUPS = GROUPS;
module.exports.SQL = { LEARNERS, attempts, PRACTICE, PEOPLE, ACTIVE, IN, LOCAL };
