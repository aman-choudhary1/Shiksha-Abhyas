const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { signAccessToken, generateRefreshToken, hashRefreshToken, refreshExpiryMs } = require('../utils/jwt.utils');
const vsk = require('./vskSso.service');
const SettingsService = require('./settings.service');
const { normalizePhone, PHONE_DIGITS_SQL } = require('../utils/phone');

const invalid = () => Object.assign(new Error('Invalid credentials'), { statusCode: 401 });
const fail = (statusCode, message, code) => Object.assign(new Error(message), { statusCode, code });

/* review_note of an account approved by the auto-approve setting */
const AUTO_NOTE = 'Auto-approved';

const PENDING_MSG = 'आपका पंजीकरण admin की स्वीकृति की प्रतीक्षा में है। स्वीकृति के बाद आप login कर सकेंगे। (Your registration is waiting for admin approval.)';
const REJECTED_MSG = 'आपका पंजीकरण स्वीकृत नहीं हुआ। कृपया admin से संपर्क करें। (Your registration was not approved.)';

/** Why an account may not sign in yet, or null when it may */
function blockedReason(user) {
  if (user.approval_status === 'pending') return fail(403, PENDING_MSG, 'APPROVAL_PENDING');
  if (user.approval_status === 'rejected') return fail(403, REJECTED_MSG, 'APPROVAL_REJECTED');
  return null;
}

class AuthService {
  /**
   * Login: a local account (email / phone) first; otherwise, or when its password does not
   * match, a VSK teacher code + password checked by the attendance API.
   */
  static async login(identifier, password, ip, device) {
    // A mobile number matches however it was stored ("+91 98…", "098…")
    const result = await db.query(
      `SELECT id, full_name, email, phone, password_hash, role, is_active, approval_status
         FROM users
        WHERE sso_sub IS NULL
          AND (LOWER(email) = LOWER($1) OR phone = $1
               OR ($2::text IS NOT NULL AND ${PHONE_DIGITS_SQL} = $2))
        ORDER BY (LOWER(email) = LOWER($1) OR phone = $1) DESC NULLS LAST
        LIMIT 1`,
      [identifier, normalizePhone(identifier)]
    );
    const local = result.rows[0];

    if (local) {
      if (!local.is_active) {
        const err = new Error('Account is inactive. Contact administrator.');
        err.statusCode = 403;
        throw err;
      }
      if (await bcrypt.compare(password, local.password_hash)) {
        const blocked = blockedReason(local);
        if (blocked) throw blocked;
        return AuthService.issueSession(local, { method: 'password', device });
      }
    }

    if (!vsk.configured() || identifier.includes('@')) throw invalid();
    try {
      const { user, bindCode } = await vsk.loginWithPassword(identifier, password, ip);
      return { ...(await AuthService.issueSession(user, { method: 'vsk_password', device })), ssoBindCode: bindCode };
    } catch (err) {
      // A local account exists and VSK does not know this login either: one plain answer.
      if (err.statusCode === 401) throw invalid();
      throw err;
    }
  }

  /** Browser sign-in with VSK: redeem the one-time code from /sso/authorize. */
  static async loginWithVskCode(code, ip, device) {
    if (!vsk.configured()) {
      throw Object.assign(new Error('VSK sign-in is not enabled on this server'), { statusCode: 503 });
    }
    const { user } = await vsk.loginWithCode(code, ip);
    return AuthService.issueSession(user, { method: 'vsk_sso', device });
  }

  /** Access token + stored refresh token for a users row. */
  static async issueSession(user, { method = 'password', device = 'desktop' } = {}) {
    const tokenPayload = { id: user.id, role: user.role, name: user.full_name };
    const accessToken = signAccessToken(tokenPayload);
    const { plain: refreshPlain, hash: refreshHash } = generateRefreshToken();

    const expiresAt = new Date(Date.now() + refreshExpiryMs());
    await db.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [user.id, refreshHash, expiresAt]
    );

    // Cleanup old expired tokens for this user
    await db.query(
      `DELETE FROM refresh_tokens WHERE user_id = $1 AND expires_at < NOW()`,
      [user.id]
    );
    await db.query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    // Sign-in history for the admin dashboard; a missing table must never block a login
    await db.query(
      'INSERT INTO login_events (user_id, role, method, device) VALUES ($1, $2, $3, $4)',
      [user.id, user.role, method, device]
    ).catch((err) => console.warn('login_events not recorded:', err.message));

    return {
      accessToken,
      refreshToken: refreshPlain,
      user: { id: user.id, name: user.full_name, email: user.email, phone: user.phone, role: user.role },
    };
  }

  /**
   * Refresh: exchange valid refresh token for new access token
   */
  static async refresh(plainToken) {
    const tokenHash = hashRefreshToken(plainToken);
    const result = await db.query(
      `SELECT rt.user_id, rt.expires_at, u.full_name, u.role, u.is_active, u.approval_status
         FROM refresh_tokens rt
         JOIN users u ON u.id = rt.user_id
        WHERE rt.token_hash = $1`,
      [tokenHash]
    );

    const row = result.rows[0];
    if (!row) {
      const err = new Error('Invalid or expired refresh token');
      err.statusCode = 401;
      throw err;
    }

    if (new Date(row.expires_at) < new Date()) {
      await db.query(`DELETE FROM refresh_tokens WHERE token_hash = $1`, [tokenHash]);
      const err = new Error('Refresh token expired — please log in again');
      err.statusCode = 401;
      throw err;
    }

    if (!row.is_active) {
      const err = new Error('Account inactive');
      err.statusCode = 403;
      throw err;
    }
    const blocked = blockedReason(row);
    if (blocked) throw blocked;

    const accessToken = signAccessToken({ id: row.user_id, role: row.role, name: row.full_name });
    return { accessToken };
  }

  /**
   * Logout: revoke refresh token
   */
  static async logout(plainToken) {
    if (!plainToken) return;
    const tokenHash = hashRefreshToken(plainToken);
    await db.query(`DELETE FROM refresh_tokens WHERE token_hash = $1`, [tokenHash]);
  }

  /**
   * Before registering: is this mobile number already ours?
   * new | exists (sign in) | pending | rejected | inactive
   */
  static async registrationStatus(rawPhone) {
    const phone = normalizePhone(rawPhone);
    if (!phone) throw fail(400, 'सही 10 अंकों का मोबाइल नंबर लिखें। (Enter a valid 10-digit mobile number.)', 'BAD_PHONE');
    const r = await db.query(
      `SELECT is_active, approval_status FROM users
        WHERE ${PHONE_DIGITS_SQL} = $1 ORDER BY id LIMIT 1`,
      [phone]
    );
    const u = r.rows[0];
    let status = 'new';
    if (u) {
      if (u.approval_status === 'pending') status = 'pending';
      else if (u.approval_status === 'rejected') status = 'rejected';
      else if (!u.is_active) status = 'inactive';
      else status = 'exists';
    }
    return { phone, status };
  }

  /**
   * Self-registration: a teacher without a VSK login. Name, mobile and password only.
   * The account waits for an admin, unless the admin has turned on auto-approve.
   */
  static async register({ full_name, phone: rawPhone, password }) {
    const name = String(full_name || '').replace(/\s+/g, ' ').trim();
    if (name.length < 2 || name.length > 150) throw fail(400, 'अपना पूरा नाम लिखें। (Enter your full name.)', 'BAD_NAME');
    if (String(password || '').length < 6) throw fail(400, 'पासवर्ड कम से कम 6 अक्षर का हो। (Password must be at least 6 characters.)', 'BAD_PASSWORD');

    const { phone, status } = await AuthService.registrationStatus(rawPhone);
    if (status !== 'new') {
      throw fail(409, 'इस मोबाइल नंबर से खाता पहले से है। (An account with this mobile number already exists.)', 'ALREADY_REGISTERED');
    }

    const passwordHash = await bcrypt.hash(String(password), 12);
    const auto = await SettingsService.autoApprove();
    try {
      const ins = await db.query(
        `INSERT INTO users (full_name, phone, password_hash, role, approval_status, self_registered,
                            reviewed_at, review_note)
         VALUES ($1, $2, $3, 'teacher', $4, TRUE, $5, $6)
         RETURNING id, full_name, phone, role, approval_status`,
        [name, phone, passwordHash, auto ? 'approved' : 'pending', auto ? new Date() : null, auto ? AUTO_NOTE : null]
      );
      return ins.rows[0];
    } catch (err) {
      if (err.code === '23505') throw fail(409, 'इस मोबाइल नंबर से खाता पहले से है। (An account with this mobile number already exists.)', 'ALREADY_REGISTERED');
      throw err;
    }
  }

  /**
   * Admin-only: create an account (approved straight away)
   */
  static async adminCreateUser(fields, createdBy) {
    const UsersService = require('./users.service');
    return UsersService.create(fields, createdBy);
  }
}

module.exports = AuthService;
