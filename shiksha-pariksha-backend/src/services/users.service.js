const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { normalizePhone, PHONE_DIGITS_SQL } = require('../utils/phone');

const ROLES = ['teacher', 'student', 'parent', 'student_plus', 'district', 'admin'];
// 'district' comes from VSK with the officer's district; an admin cannot hand it out here
const ASSIGNABLE = ['teacher', 'student', 'parent', 'student_plus', 'admin'];
const STATUSES = ['pending', 'active', 'inactive', 'rejected'];
const SOURCES = ['vsk', 'self', 'admin'];
const SORTS = {
  newest: 'u.created_at DESC, u.id DESC',
  oldest: 'u.created_at ASC, u.id ASC',
  name: 'LOWER(u.full_name) ASC, u.id',
  last_login: 'u.last_login_at DESC NULLS LAST, u.id DESC',
  tests: 'tests DESC, u.id DESC',
};
const ACTIONS = ['approve', 'reject', 'activate', 'deactivate'];

const fail = (statusCode, message, code) => Object.assign(new Error(message), { statusCode, code });

/* What the admin sees as one status, and where an account came from */
const STATUS_SQL = `CASE WHEN u.approval_status = 'pending'  THEN 'pending'
                         WHEN u.approval_status = 'rejected' THEN 'rejected'
                         WHEN NOT u.is_active                THEN 'inactive'
                         ELSE 'active' END`;
const SOURCE_SQL = `CASE WHEN u.sso_sub IS NOT NULL THEN 'vsk'
                         WHEN u.self_registered     THEN 'self'
                         ELSE 'admin' END`;

const USER_COLUMNS = `u.id, u.full_name, u.email, u.phone, u.role, u.udise_code, u.sso_login,
  u.created_at, u.last_login_at, u.reviewed_at, u.review_note,
  ${STATUS_SQL} AS status, ${SOURCE_SQL} AS source`;

function oneOf(value, allowed, label) {
  if (value === undefined || value === null || value === '' || value === 'all') return null;
  if (!allowed.includes(value)) throw fail(400, `Invalid ${label}`);
  return value;
}

function cleanName(v) {
  const name = String(v || '').replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > 150) throw fail(400, 'Enter a name of 2 to 150 characters');
  return name;
}

function cleanEmail(v) {
  const email = String(v || '').trim().toLowerCase();
  if (!email) return null;
  if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, 'Enter a valid email address');
  return email;
}

function cleanPhone(v) {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const phone = normalizePhone(v);
  if (!phone) throw fail(400, 'Enter a valid 10-digit mobile number');
  return phone;
}

function cleanUdise(v) {
  const code = String(v || '').trim();
  if (!code) return null;
  if (!/^\d{6,20}$/.test(code)) throw fail(400, 'UDISE code should be digits only');
  return code;
}

/* A password that is easy to read out on the phone: no 0/O, 1/l/I */
function readablePassword() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const pick = (set, n) => Array.from({ length: n }, () => set[crypto.randomInt(set.length)]).join('');
  return pick(letters, 1).toUpperCase() + pick(letters, 4).toLowerCase() + '@' + pick(digits, 4);
}

async function assertUnique({ phone, email }, exceptId = null) {
  if (phone) {
    const r = await db.query(
      `SELECT 1 FROM users WHERE ${PHONE_DIGITS_SQL} = $1 AND ($2::bigint IS NULL OR id <> $2) LIMIT 1`,
      [phone, exceptId]
    );
    if (r.rowCount) throw fail(409, 'Another account already uses this mobile number');
  }
  if (email) {
    const r = await db.query(
      'SELECT 1 FROM users WHERE LOWER(email) = $1 AND ($2::bigint IS NULL OR id <> $2) LIMIT 1',
      [email, exceptId]
    );
    if (r.rowCount) throw fail(409, 'Another account already uses this email');
  }
}

const revokeSessions = (ids) => db.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::bigint[])', [ids]);

class UsersService {
  /** Users page: one page of accounts plus counts for the tabs */
  static async list(query = {}) {
    const role = oneOf(query.role, ROLES, 'role');
    const status = oneOf(query.status, STATUSES, 'status');
    const source = oneOf(query.source, SOURCES, 'source');
    const sort = SORTS[query.sort] ? query.sort : 'newest';
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 25, 5), 100);
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const q = String(query.q || '').trim().slice(0, 80);
    const like = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;

    const where = `
      WHERE ($1::text IS NULL OR u.role = $1)
        AND ($2::text IS NULL OR ${STATUS_SQL} = $2)
        AND ($3::text IS NULL OR ${SOURCE_SQL} = $3)
        AND ($4::text IS NULL OR u.full_name ILIKE $4 OR u.email ILIKE $4 OR u.phone ILIKE $4
             OR u.sso_login ILIKE $4 OR u.udise_code ILIKE $4)`;
    const params = [role, status, source, like];

    const [rows, total, counts] = await Promise.all([
      db.query(
        `SELECT ${USER_COLUMNS},
                COALESCE(t.tests, 0)::int AS tests,
                t.avg_score
           FROM users u
      LEFT JOIN (SELECT user_id,
                        COUNT(*) FILTER (WHERE status IN ('submitted', 'timed_out')) AS tests,
                        ROUND(AVG(percentage) FILTER (WHERE status IN ('submitted', 'timed_out')), 1)::float AS avg_score
                   FROM test_attempts GROUP BY user_id) t ON t.user_id = u.id
           ${where}
          ORDER BY ${SORTS[sort]}
          LIMIT $5 OFFSET $6`,
        [...params, limit, (page - 1) * limit]
      ),
      db.query(`SELECT COUNT(*)::int AS n FROM users u ${where}`, params),
      UsersService.counts(),
    ]);

    return {
      rows: rows.rows,
      total: total.rows[0].n,
      page,
      limit,
      counts,
      filters: { q, role, status, source, sort },
    };
  }

  /** Totals for the tabs and the menu badge, not affected by filters */
  static async counts() {
    const r = await db.query(
      `SELECT COUNT(*)::int AS all,
              COUNT(*) FILTER (WHERE ${STATUS_SQL} = 'pending')::int  AS pending,
              COUNT(*) FILTER (WHERE ${STATUS_SQL} = 'active')::int   AS active,
              COUNT(*) FILTER (WHERE ${STATUS_SQL} = 'inactive')::int AS inactive,
              COUNT(*) FILTER (WHERE ${STATUS_SQL} = 'rejected')::int AS rejected,
              COUNT(*) FILTER (WHERE ${SOURCE_SQL} = 'vsk')::int   AS vsk,
              COUNT(*) FILTER (WHERE ${SOURCE_SQL} = 'self')::int  AS self,
              COUNT(*) FILTER (WHERE ${SOURCE_SQL} = 'admin')::int AS admin_made,
              COUNT(*) FILTER (WHERE u.created_at >= NOW() - INTERVAL '7 days')::int AS new_week
         FROM users u`
    );
    return r.rows[0];
  }

  /** One account with its activity, for the side panel */
  static async get(id) {
    const r = await db.query(
      `SELECT ${USER_COLUMNS}, rv.full_name AS reviewed_by_name
         FROM users u
    LEFT JOIN users rv ON rv.id = u.reviewed_by
        WHERE u.id = $1`,
      [id]
    );
    const user = r.rows[0];
    if (!user) throw fail(404, 'User not found');

    const [tests, practice, logins, recent] = await Promise.all([
      db.query(
        `SELECT COUNT(*) FILTER (WHERE status IN ('submitted', 'timed_out'))::int AS submitted,
                COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress,
                ROUND(AVG(percentage) FILTER (WHERE status IN ('submitted', 'timed_out')), 1)::float AS avg_score,
                MAX(percentage)::float AS best_score,
                MAX(submitted_at) AS last_test_at
           FROM test_attempts WHERE user_id = $1`,
        [id]
      ),
      db.query(
        `SELECT COUNT(*)::int AS answers,
                ROUND(100.0 * AVG(is_correct::int), 1)::float AS accuracy
           FROM practice_answers WHERE user_id = $1`,
        [id]
      ),
      db.query(
        `SELECT method, device, created_at FROM login_events
          WHERE user_id = $1 ORDER BY created_at DESC LIMIT 8`,
        [id]
      ).catch(() => ({ rows: [] })),
      db.query(
        `SELECT ta.id, pt.title, ta.percentage::float AS percentage, ta.submitted_at, ta.status
           FROM test_attempts ta JOIN practice_tests pt ON pt.id = ta.test_id
          WHERE ta.user_id = $1 AND ta.status IN ('submitted', 'timed_out')
          ORDER BY ta.submitted_at DESC NULLS LAST LIMIT 5`,
        [id]
      ),
    ]);

    return {
      ...user,
      stats: { ...tests.rows[0], ...practice.rows[0] },
      logins: logins.rows,
      recent_tests: recent.rows,
    };
  }

  /** Admin adds an account; it can sign in at once */
  static async create(fields, adminId) {
    const full_name = cleanName(fields.full_name);
    const role = oneOf(fields.role, ASSIGNABLE, 'role') || 'teacher';
    const phone = cleanPhone(fields.phone);
    const email = cleanEmail(fields.email);
    const udise_code = cleanUdise(fields.udise_code);
    if (!phone && !email) throw fail(400, 'Give a mobile number or an email to sign in with');
    const password = fields.password ? String(fields.password) : readablePassword();
    if (password.length < 6) throw fail(400, 'Password must be at least 6 characters');
    await assertUnique({ phone, email });

    const hash = await bcrypt.hash(password, 12);
    const ins = await db.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, udise_code,
                          approval_status, reviewed_by, reviewed_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'approved', $7, NOW())
       RETURNING id`,
      [full_name, email, phone, hash, role, udise_code, adminId]
    );
    const user = await UsersService.get(ins.rows[0].id);
    // The password is shown once so the admin can pass it on
    return { ...user, password: fields.password ? undefined : password };
  }

  /** Edit name, contact, role or school */
  static async update(id, fields, adminId) {
    const current = await db.query('SELECT id, role, sso_sub FROM users WHERE id = $1', [id]);
    const row = current.rows[0];
    if (!row) throw fail(404, 'User not found');

    const set = [];
    const params = [];
    const put = (col, val) => { params.push(val); set.push(`${col} = $${params.length}`); };

    if (fields.full_name !== undefined) put('full_name', cleanName(fields.full_name));
    if (fields.udise_code !== undefined) put('udise_code', cleanUdise(fields.udise_code));
    if (fields.role !== undefined) {
      const role = oneOf(fields.role, ROLES, 'role');
      if (!role) throw fail(400, 'Invalid role');
      if (role !== row.role) {
        if (Number(id) === Number(adminId)) throw fail(400, 'You cannot change your own role');
        if (!ASSIGNABLE.includes(role)) throw fail(400, 'District officer accounts come from VSK sign-in');
        put('role', role);
      }
    }
    if (fields.phone !== undefined || fields.email !== undefined) {
      if (row.sso_sub) throw fail(400, 'A VSK account signs in with its teacher code; its contact details come from VSK');
      const phone = fields.phone !== undefined ? cleanPhone(fields.phone) : undefined;
      const email = fields.email !== undefined ? cleanEmail(fields.email) : undefined;
      await assertUnique({ phone, email }, id);
      if (phone !== undefined) put('phone', phone);
      if (email !== undefined) put('email', email);
    }
    if (!set.length) throw fail(400, 'Nothing to change');

    params.push(id);
    try {
      await db.query(`UPDATE users SET ${set.join(', ')}, updated_at = NOW() WHERE id = $${params.length}`, params);
    } catch (err) {
      if (err.constraint === 'chk_users_contact') throw fail(400, 'Keep a mobile number or an email to sign in with');
      if (err.code === '23505') throw fail(409, 'Another account already uses this mobile number or email');
      throw err;
    }
    return UsersService.get(id);
  }

  /** approve | reject | activate | deactivate, for one account or many */
  static async apply(ids, action, adminId, note) {
    if (!ACTIONS.includes(action)) throw fail(400, 'Invalid action');
    const list = [...new Set((Array.isArray(ids) ? ids : [ids]).map((v) => parseInt(v, 10)).filter((v) => v > 0))];
    if (!list.length) throw fail(400, 'Choose at least one user');
    if (list.length > 500) throw fail(400, 'Choose at most 500 users at a time');

    // An admin never locks themselves out
    const targets = ['reject', 'deactivate'].includes(action) ? list.filter((v) => v !== Number(adminId)) : list;
    if (!targets.length) throw fail(400, 'You cannot do this to your own account');

    const reviewNote = note ? String(note).trim().slice(0, 200) : null;
    const sql = {
      approve: `UPDATE users SET approval_status = 'approved', is_active = TRUE, reviewed_by = $2,
                       reviewed_at = NOW(), review_note = NULL, updated_at = NOW()
                 WHERE id = ANY($1::bigint[]) AND approval_status <> 'approved'`,
      reject: `UPDATE users SET approval_status = 'rejected', reviewed_by = $2, reviewed_at = NOW(),
                      review_note = $3, updated_at = NOW()
                WHERE id = ANY($1::bigint[]) AND approval_status <> 'rejected'`,
      activate: `UPDATE users SET is_active = TRUE, updated_at = NOW()
                  WHERE id = ANY($1::bigint[]) AND NOT is_active`,
      deactivate: `UPDATE users SET is_active = FALSE, updated_at = NOW()
                    WHERE id = ANY($1::bigint[]) AND is_active`,
    }[action];
    const params = action === 'reject' ? [targets, adminId, reviewNote]
      : action === 'approve' ? [targets, adminId] : [targets];
    const r = await db.query(sql, params);
    if (['reject', 'deactivate'].includes(action)) await revokeSessions(targets);
    return { action, changed: r.rowCount, skipped: list.length - targets.length };
  }

  /** Approve every registration that is still waiting */
  static async approveAllPending(adminId) {
    const r = await db.query(
      `UPDATE users SET approval_status = 'approved', is_active = TRUE, reviewed_by = $1,
              reviewed_at = NOW(), review_note = NULL, updated_at = NOW()
        WHERE approval_status = 'pending'`,
      [adminId]
    );
    return { action: 'approve', changed: r.rowCount, skipped: 0 };
  }

  /** Set a new password (or make one up) and sign the user out everywhere */
  static async resetPassword(id, password) {
    const r = await db.query('SELECT id, sso_sub FROM users WHERE id = $1', [id]);
    if (!r.rows[0]) throw fail(404, 'User not found');
    if (r.rows[0].sso_sub) throw fail(400, 'A VSK account uses its VSK password; change it in VSK attendance');
    const plain = password ? String(password) : readablePassword();
    if (plain.length < 6) throw fail(400, 'Password must be at least 6 characters');
    await db.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [await bcrypt.hash(plain, 12), id]);
    await revokeSessions([Number(id)]);
    return { password: password ? undefined : plain };
  }

  /** Delete an account with everything it did; refuses when other records still point to it */
  static async remove(id, adminId) {
    if (Number(id) === Number(adminId)) throw fail(400, 'You cannot delete your own account');
    try {
      const r = await db.query('DELETE FROM users WHERE id = $1 RETURNING id, full_name', [id]);
      if (!r.rowCount) throw fail(404, 'User not found');
      return r.rows[0];
    } catch (err) {
      if (err.code === '23503') {
        throw fail(409, 'This account created tests, imports or notices, so it cannot be deleted. Deactivate it instead.');
      }
      throw err;
    }
  }
}

module.exports = UsersService;
