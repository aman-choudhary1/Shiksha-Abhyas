/**
 * End-to-end check of Sign in with VSK for every staff type + officers, and the district-scoped
 * test reports. Runs the real app against a stub attendance API (same response shapes).
 *
 *   createdb shiksha_test && DB_NAME=shiksha_test DB_PASSWORD=... node migrations/run_migrations.js
 *   DB_NAME=shiksha_test DB_PASSWORD=... node scripts/verify_vsk_staff_reports.js
 *
 * Wipes users, tests and attempts in the database it runs on, so it only runs on a DB whose name has "test".
 */
const assert = require('assert');
const http = require('http');

if (!/test/i.test(process.env.DB_NAME || '')) throw new Error('Set DB_NAME to a scratch database with "test" in its name');
process.env.ATTENDANCE_SSO_URL = 'http://127.0.0.1:3999';
process.env.NODE_ENV = 'development';

const db = require('../src/config/db');
const app = require('../src/app');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const staff = (code, role, group, district, extra = {}) => ({
  teacher: { teacher_code: code, teacher_name: `Staff ${code}`, role, staff_group: group, udise_cd: '22010100101', school_name: `School ${code}`, district_cd: district, ...extra },
});
const officer = (id, username, role, scope_type, scope_value) => ({ user: { id, username, full_name: `Officer ${username}`, role, scope_type, scope_value } });

// login id -> what the attendance API answers
const IDENTITIES = {
  T1: staff('T1', 'Teacher', 'REGULAR', '5'),
  HM1: staff('HM1', 'headMaster', 'REGULAR', '5'),
  NT1: staff('NT1', 'nonTeaching', 'REGULAR', '5'),
  SG1: staff('SG1', 'Teacher', 'SAGES', '7'),
  GT1: staff('GT1', 'Teacher', 'GUEST', '7'),
  NN1: staff('NN1', 'nonTeaching', 'NAGAR_NIGAM', '5'),
  OS1: staff('OS1', 'Teacher', 'OTHER', '7'),
  dev: officer(1, 'dev', 'Developer', 'state', null),
  state: officer(2, 'state', 'stateAdmin', 'state', null),
  deo5: officer(3, 'deo5', 'DEO', 'district', '5'),
  dp7: officer(4, 'dp7', 'districtProgrammer', 'district', '7'),
  block: officer(5, 'block', 'blockAdmin', 'block', '12'),
  noscope: officer(6, 'noscope', 'districtAdmin', 'district', null),
};
const CODES = { 'code-deo5': 'deo5', 'code-T1': 'T1' };

function stubIdp() {
  const answer = (id) => ({ token: `h.${b64({ sub: id })}.s`, idp_session_id: 'x', sso_bind_code: `bind-${id}`, ...IDENTITIES[id] });
  return http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const body = JSON.parse(raw || '{}');
      const send = (status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      assert.strictEqual(body.client_id, 'shiksha_abhyas');
      if (req.url === '/auth/login') {
        const id = body.teacher_code;
        if (!IDENTITIES[id] || body.password !== 'pw') return send(401, { error: 'bad', error_code: 'AUTH_INVALID_PASSWORD' });
        return send(200, answer(id));
      }
      if (req.url === '/auth/sso/exchange') {
        return CODES[body.code] ? send(200, answer(CODES[body.code])) : send(401, { error: 'x', error_code: 'SSO_CODE_INVALID' });
      }
      return send(404, {});
    });
  });
}

const BASE = 'http://127.0.0.1:4100';
async function call(method, path, { token, body, raw } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, json: raw ? null : await res.json().catch(() => null), res };
}
const login = (id) => call('POST', '/api/auth/login', { body: { identifier: id, password: 'pw' } });

(async () => {
  await db.query('TRUNCATE users, practice_tests RESTART IDENTITY CASCADE');
  const idp = stubIdp().listen(3999);
  const server = app.listen(4100);
  const ok = (msg) => console.log('  ok  ', msg);

  try {
    // 1. Every staff type signs in as `teacher`, and its group / school / district are kept
    const tokens = {};
    for (const id of ['T1', 'HM1', 'NT1', 'SG1', 'GT1', 'NN1', 'OS1']) {
      const r = await login(id);
      assert.strictEqual(r.status, 200, `${id} login: ${JSON.stringify(r.json)}`);
      assert.strictEqual(r.json.data.user.role, 'teacher', id);
      tokens[id] = r.json.data.accessToken;
    }
    const row = (await db.query(`SELECT staff_group, vsk_role, district_cd, school_name FROM users WHERE sso_login = 'NN1'`)).rows[0];
    assert.deepStrictEqual(row, { staff_group: 'NAGAR_NIGAM', vsk_role: 'nonTeaching', district_cd: '5', school_name: 'School NN1' });
    ok('teaching, HM, non-teaching, SAGES, guest, Nagar Nigam and other staff all sign in as teacher');

    // 2. Officers
    const dev = await login('dev');
    const state = await login('state');
    const deo5 = await login('deo5');
    const dp7 = await login('dp7');
    assert.deepStrictEqual([dev, state, deo5, dp7].map((r) => r.json.data.user.role), ['admin', 'admin', 'district', 'district']);
    assert.strictEqual((await login('block')).status, 403);
    assert.strictEqual((await login('noscope')).status, 403);
    ok('Developer + State -> admin, District roles -> district, block role and district without a district refused');

    // 3. Browser sign-in (one-time code) as a district officer
    const viaCode = await call('POST', '/api/auth/sso', { body: { code: 'code-deo5' } });
    assert.strictEqual(viaCode.json.data.user.role, 'district');
    assert.strictEqual((await call('POST', '/api/auth/sso', { body: { code: 'nope' } })).status, 401);
    ok('browser sign-in code works; a bad code is refused');

    // 4. Self-registered teacher accounts are closed while VSK sign-in is on
    const reg = await call('POST', '/api/auth/register', { body: { full_name: 'X', email: 'x@y.z', password: 'secret1', role: 'teacher' } });
    assert.strictEqual(reg.status, 400);
    ok('anyone registering a teacher account themselves is refused');

    // 5. Staff see and may start published teacher tests; officers cannot take them
    const test = (await db.query(`INSERT INTO practice_tests (title, is_published, target_role, total_marks) VALUES ('Mock 1', true, 'teacher', 10), ('Mock 2', true, 'both', 10) RETURNING id`)).rows;
    for (const id of ['T1', 'NN1', 'GT1']) {
      const list = await call('GET', '/api/teacher/tests', { token: tokens[id] });
      assert.strictEqual(list.json.data.tests.length, 2, `${id} sees the tests`);
    }
    assert.strictEqual((await call('GET', '/api/teacher/tests', { token: deo5.json.data.accessToken })).status, 403);
    ok('every staff type sees the published tests; officers are not test takers');

    // 6. Results: district 5 staff (T1, HM1, NT1, NN1) and district 7 staff (SG1, GT1, OS1)
    const uid = async (login_id) => (await db.query('SELECT id FROM users WHERE sso_login = $1', [login_id])).rows[0].id;
    const give = async (login_id, testId, pct, status = 'submitted') => db.query(
      `INSERT INTO test_attempts (test_id, user_id, status, score, total_marks, percentage, submitted_at, time_taken_sec)
       VALUES ($1, $2, $3, $4, 10, $5, NOW(), 600)`, [testId, await uid(login_id), status, pct / 10, pct]);
    for (const [who, pct] of [['T1', 80], ['HM1', 60], ['NT1', 40], ['NN1', 100], ['SG1', 50], ['GT1', 70], ['OS1', 90]]) await give(who, test[0].id, pct);
    await give('T1', test[1].id, 20, 'timed_out');
    await call('POST', '/api/auth/login', { body: { identifier: 'T1', password: 'pw' } }); // no in-progress rows leak into reports
    await db.query(`INSERT INTO test_attempts (test_id, user_id, status) VALUES ($1, $2, 'in_progress')`, [test[0].id, await uid('HM1')]);

    const sum = async (r, q = '') => (await call('GET', `/api/reports/summary${q}`, { token: r.json.data.accessToken })).json.data;
    const att = async (r, q = '') => (await call('GET', `/api/reports/attempts${q}`, { token: r.json.data.accessToken })).json.data;

    const all = await sum(dev);
    assert.strictEqual(all.totals.attempts, 8);
    assert.strictEqual(all.totals.people, 7);
    assert.deepStrictEqual(all.districts, ['5', '7']);
    assert.deepStrictEqual(all.byStaffGroup.map((g) => g.staff_group).sort(), ['GUEST', 'NAGAR_NIGAM', 'OTHER', 'REGULAR', 'SAGES']);
    ok('admin sees all 8 submitted attempts of 7 staff (in-progress ignored), grouped by staff group');

    const d5 = await att(deo5);
    assert.strictEqual(d5.total, 5);
    assert.ok(d5.rows.every((r) => r.district_cd === '5'));
    // a district officer cannot widen the scope through the query string
    assert.strictEqual((await att(deo5, '?district=7')).total, 5);
    assert.strictEqual((await sum(deo5, '?district=7')).totals.attempts, 5);
    assert.strictEqual((await att(dp7)).total, 3);
    assert.deepStrictEqual((await sum(deo5)).districts, []);
    ok('district officers see only their own district, even when asking for another');

    assert.strictEqual((await att(dev, '?district=7')).total, 3);
    assert.strictEqual((await att(dev, '?staff_group=NAGAR_NIGAM')).total, 1);
    assert.strictEqual((await att(dev, '?vsk_role=nonTeaching')).total, 2);
    assert.strictEqual((await att(dev, `?test_id=${test[1].id}`)).total, 1);
    assert.strictEqual((await att(dev, '?search=School%20SG1')).total, 1);
    assert.strictEqual((await att(dev, '?search=%25')).total, 0); // LIKE wildcards are literal
    ok('filters: district, staff group, staff type, test, search');

    // 7. Who may open the reports, and what else a district officer cannot do
    assert.strictEqual((await call('GET', '/api/reports/summary', { token: tokens.T1 })).status, 403);
    assert.strictEqual((await call('GET', '/api/reports/summary')).status, 401);
    assert.strictEqual((await call('GET', '/api/admin/stats', { token: deo5.json.data.accessToken })).status, 403);
    assert.strictEqual((await call('GET', '/api/admin/stats', { token: dev.json.data.accessToken })).status, 200);
    ok('teachers and anonymous users cannot read reports; district officers cannot use admin tools');

    // 8. Excel export is scoped too
    const x = await call('GET', '/api/reports/attempts/export', { token: deo5.json.data.accessToken, raw: true });
    assert.strictEqual(x.status, 200);
    assert.match(x.res.headers.get('content-type'), /spreadsheetml/);
    const buf = Buffer.from(await x.res.arrayBuffer());
    assert.strictEqual(buf.slice(0, 2).toString(), 'PK');
    const ExcelJS = require('exceljs');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    assert.strictEqual(wb.worksheets[0].rowCount, 1 + 5);
    ok('Excel export has the same 5 rows a district officer sees');

    // 9. A district account that lost its district is locked out
    await db.query(`UPDATE users SET district_cd = NULL WHERE sso_login = 'deo5'`);
    assert.strictEqual((await call('GET', '/api/reports/summary', { token: deo5.json.data.accessToken })).status, 403);
    ok('district account without a district gets nothing');

    console.log('\nAll checks passed.');
  } finally {
    server.close();
    idp.close();
    await db.pool?.end?.();
  }
})().catch((err) => { console.error('\nFAILED:', err); process.exit(1); });
