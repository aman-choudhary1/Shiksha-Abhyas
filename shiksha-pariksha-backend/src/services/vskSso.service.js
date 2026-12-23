/**
 * Sign in with a VSK (attendance) account.
 *
 * The attendance API is the identity provider for every VSK portal (attendance repo,
 * docs/sso-login-guide.md). Shiksha Abhyas is registered there as the web client
 * `shiksha_abhyas`. Two ways in:
 *
 *   1. Password: the login form's teacher code and password are forwarded to
 *      POST <att>/auth/login when no local account matches.
 *   2. Browser sign-in: the frontend picks up a one-time `code` from
 *      <att>/auth/sso/authorize and this backend redeems it at POST <att>/auth/sso/exchange.
 *
 * Who gets in, and as what:
 *   - Every staff login (Teacher, headMaster, nonTeaching; any staff group: regular, SAGES, guest,
 *     Nagar Nigam, other) -> role `teacher`: they take the tests.
 *   - Developer, stateAdmin -> `admin`; districtAdmin, districtProgrammer, DEO -> `district`
 *     (test reports of their own district only). See OFFICER_ROLE.
 *   - Any other VSK role (block, DDO, DMC ...) is refused.
 * Each VSK person is kept as one users row keyed by sso_sub, so every existing table keeps
 * working on users.id.
 */
const db = require('../config/db');

const BASE = (process.env.ATTENDANCE_SSO_URL || '').trim().replace(/\/+$/, '');
const CLIENT_ID = (process.env.ATTENDANCE_SSO_CLIENT_ID || 'shiksha_abhyas').trim();
const TIMEOUT_MS = 15000;

class SsoError extends Error {
  constructor(statusCode, message, code) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const configured = () => Boolean(BASE);

const DEVICE_CODES = new Set(['DEVICE_UUID_MISSING', 'DEVICE_NOT_REGISTERED', 'DEVICE_ASSIGNED_TO_ANOTHER_USER']);

async function post(path, body, ip) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const headers = { 'Content-Type': 'application/json' };
    // Without this every user shares this server's IP and the IdP's rate limit.
    if (ip) headers['X-Forwarded-For'] = ip;
    const res = await fetch(`${BASE}${path}`, { method: 'POST', headers, body: JSON.stringify(body), signal: ctrl.signal });
    let data = {};
    try { data = await res.json(); } catch { /* non-JSON error page */ }
    return { status: res.status, data };
  } catch (err) {
    console.error(`[VSK-SSO] ${path} unreachable:`, err.message);
    throw new SsoError(502, 'VSK sign-in is not reachable right now. Please try again in a few minutes.', 'VSK_UNREACHABLE');
  } finally {
    clearTimeout(timer);
  }
}

function upstreamError(status, data) {
  const code = data?.error_code;
  if (status === 400 && /client_id/i.test(data?.error || '')) {
    return new SsoError(503, 'VSK sign-in is not enabled for Shiksha Abhyas yet.', 'VSK_CLIENT_NOT_REGISTERED');
  }
  if (status === 401) return new SsoError(401, 'Invalid credentials', code || 'AUTH_INVALID');
  if (status === 403 && DEVICE_CODES.has(code)) {
    return new SsoError(403,
      'This account is locked to its registered phone, so it cannot sign in here with a password. Sign in to the VSK attendance dashboard in this browser first, then open Shiksha Abhyas.',
      code);
  }
  if (status === 403 || status === 429) return new SsoError(status, data?.error || 'Sign-in was refused', code);
  console.error('[VSK-SSO] unexpected response', status, data?.error);
  return new SsoError(502, 'VSK sign-in failed. Please try again.', 'VSK_ERROR');
}

// The token's claims, for an exchange that returns only { token }. Not verified: it came
// straight from the IdP over our own server-to-server call.
function claimsOf(token) {
  try {
    return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8')) || {};
  } catch {
    return {};
  }
}

// VSK role -> Shiksha Abhyas role for dashboard accounts. Change the list here to widen it.
const OFFICER_ROLE = {
  Developer: 'admin', stateAdmin: 'admin',
  districtAdmin: 'district', districtProgrammer: 'district', DEO: 'district',
};

// VSK answer -> { sub, role, loginId, name, udise, vskRole, staffGroup, school, district }.
function identityFrom(data) {
  const claims = claimsOf(data.token);

  const t = data.teacher || (data.identity_type === 'teacher' || claims.teacher_code ? claims : null);
  if (t && t.teacher_code) {
    return {
      sub: `teacher:${t.teacher_code}`,
      role: 'teacher',
      loginId: String(t.teacher_code),
      name: t.teacher_name || null,
      udise: t.udise_cd ? String(t.udise_cd) : null,
      vskRole: t.role || null,
      staffGroup: t.staff_group || null,
      school: t.school_name || null,
      district: t.district_cd != null ? String(t.district_cd) : null,
    };
  }

  const u = data.user || (data.identity_type === 'system_user' ? claims : null);
  const id = u && (u.id ?? u.system_user_id);
  if (!id) throw new SsoError(502, 'VSK sign-in failed. Please try again.', 'VSK_ERROR');
  const role = OFFICER_ROLE[u.role];
  if (!role) {
    throw new SsoError(403, 'This VSK account cannot use Shiksha Abhyas. Teachers, Developer, State and District logins can.', 'SA_ROLE_NOT_SUPPORTED');
  }
  let district = null;
  if (role === 'district') {
    district = String(u.scope_value ?? '');
    if (u.scope_type !== 'district' || !/^\d+$/.test(district)) {
      throw new SsoError(403, 'Your VSK account is not linked to a district.', 'SA_SCOPE_MISSING');
    }
  }
  return {
    sub: `sysuser:${id}`, role, loginId: String(u.username || id), name: u.full_name || null,
    udise: null, vskRole: u.role, staffGroup: null, school: null, district,
  };
}

// Creates or refreshes the users row for this VSK person. is_active stays our own switch.
async function provision(who) {
  const res = await db.query(
    `INSERT INTO users (full_name, password_hash, role, sso_sub, sso_login, udise_code, vsk_role, staff_group, school_name, district_cd)
     VALUES ($1, '!vsk-sso', $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (sso_sub) DO UPDATE SET
       full_name   = COALESCE($10, users.full_name),
       role        = EXCLUDED.role,
       sso_login   = EXCLUDED.sso_login,
       udise_code  = EXCLUDED.udise_code,
       vsk_role    = EXCLUDED.vsk_role,
       staff_group = EXCLUDED.staff_group,
       school_name = EXCLUDED.school_name,
       district_cd = EXCLUDED.district_cd,
       updated_at  = NOW()
     RETURNING id, full_name, email, phone, role, is_active`,
    [who.name || `VSK ${who.loginId}`, who.role, who.sub, who.loginId, who.udise, who.vskRole, who.staffGroup, who.school, who.district, who.name]
  );
  const user = res.rows[0];
  if (!user.is_active) throw new SsoError(403, 'Account is inactive. Contact administrator.', 'SA_ACCOUNT_INACTIVE');
  return user;
}

/** Password sign-in through VSK. Returns { user, bindCode }. */
async function loginWithPassword(loginId, password, ip) {
  const { status, data } = await post('/auth/login', { teacher_code: loginId, password, client_id: CLIENT_ID }, ip);
  if (status !== 200 || !data.token) throw upstreamError(status, data);
  const user = await provision(identityFrom(data));
  return { user, bindCode: data.sso_bind_code || null };
}

/** Browser sign-in: redeem the one-time code. Returns { user }. */
async function loginWithCode(code, ip) {
  const { status, data } = await post('/auth/sso/exchange', { client_id: CLIENT_ID, code }, ip);
  if (status === 401) throw new SsoError(401, 'Your VSK sign-in has expired. Please sign in again.', 'SSO_CODE_INVALID');
  if (status !== 200 || !data.token) throw upstreamError(status, data);
  return { user: await provision(identityFrom(data)) };
}

module.exports = { configured, loginWithPassword, loginWithCode, SsoError, CLIENT_ID };
