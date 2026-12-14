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
 * Only VSK teachers (head masters included) get in, always as role `teacher`. Officers and
 * other system users are refused; admins use their local Shiksha Abhyas account.
 * Each VSK teacher is kept as one users row keyed by sso_sub, so every existing table keeps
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

// VSK answer -> { sub, loginId, name, udise }. Teachers only.
function teacherFrom(data) {
  const claims = claimsOf(data.token);
  const t = data.teacher || (data.identity_type === 'teacher' || claims.teacher_code ? claims : null);
  if (!t || !t.teacher_code) {
    throw new SsoError(403, 'Shiksha Abhyas is open to teachers only. Officers can use their Shiksha Abhyas account.', 'SA_ROLE_NOT_SUPPORTED');
  }
  return {
    sub: `teacher:${t.teacher_code}`,
    loginId: String(t.teacher_code),
    name: t.teacher_name || null,
    udise: t.udise_cd ? String(t.udise_cd) : null,
  };
}

// Creates or refreshes the users row for this VSK teacher. is_active stays our own switch.
async function provision(teacher) {
  const res = await db.query(
    `INSERT INTO users (full_name, password_hash, role, sso_sub, sso_login, udise_code)
     VALUES ($1, '!vsk-sso', 'teacher', $2, $3, $4)
     ON CONFLICT (sso_sub) DO UPDATE SET
       full_name  = COALESCE($5, users.full_name),
       sso_login  = EXCLUDED.sso_login,
       udise_code = EXCLUDED.udise_code,
       updated_at = NOW()
     RETURNING id, full_name, email, phone, role, is_active`,
    [teacher.name || `Teacher ${teacher.loginId}`, teacher.sub, teacher.loginId, teacher.udise, teacher.name]
  );
  const user = res.rows[0];
  if (!user.is_active) throw new SsoError(403, 'Account is inactive. Contact administrator.', 'SA_ACCOUNT_INACTIVE');
  return user;
}

/** Password sign-in through VSK. Returns { user, bindCode }. */
async function loginWithPassword(loginId, password, ip) {
  const { status, data } = await post('/auth/login', { teacher_code: loginId, password, client_id: CLIENT_ID }, ip);
  if (status !== 200 || !data.token) throw upstreamError(status, data);
  const user = await provision(teacherFrom(data));
  return { user, bindCode: data.sso_bind_code || null };
}

/** Browser sign-in: redeem the one-time code. Returns { user }. */
async function loginWithCode(code, ip) {
  const { status, data } = await post('/auth/sso/exchange', { client_id: CLIENT_ID, code }, ip);
  if (status === 401) throw new SsoError(401, 'Your VSK sign-in has expired. Please sign in again.', 'SSO_CODE_INVALID');
  if (status !== 200 || !data.token) throw upstreamError(status, data);
  return { user: await provision(teacherFrom(data)) };
}

module.exports = { configured, loginWithPassword, loginWithCode, SsoError, CLIENT_ID };
