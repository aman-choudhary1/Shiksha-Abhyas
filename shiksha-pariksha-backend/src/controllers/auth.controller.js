const AuthService = require('../services/auth.service');
const ApiResponse = require('../utils/apiResponse');

const REFRESH_COOKIE = 'sp_refresh';
// Path as the browser sees it (differs when a proxy serves the API under a prefix)
const COOKIE_PATH = process.env.COOKIE_PATH || '/api/auth';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure:   process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge:   7 * 24 * 60 * 60 * 1000, // 7 days
  path:     COOKIE_PATH,
};

// Device class for the sign-in history; the browser string itself is not stored
function deviceOf(req) {
  const ua = String(req.get('user-agent') || '');
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android|Dart\//i.test(ua)) return 'mobile';
  return 'desktop';
}

class AuthController {
  static async login(req, res, next) {
    try {
      const { identifier, password } = req.body;
      if (!identifier || !password) {
        return ApiResponse.error(res, 'identifier (email/phone) and password are required', 400);
      }

      const result = await AuthService.login(String(identifier).trim(), String(password), req.ip, deviceOf(req));

      // Set refresh token as httpOnly cookie
      res.cookie(REFRESH_COOKIE, result.refreshToken, COOKIE_OPTIONS);

      return ApiResponse.success(res, {
        accessToken: result.accessToken,
        user: result.user,
        // A VSK sign-in: the browser stores it at the IdP so other VSK portals open signed in
        ...(result.ssoBindCode && { sso_bind_code: result.ssoBindCode }),
      }, 'Login successful');
    } catch (err) {
      next(err);
    }
  }

  /** POST /auth/sso { code } — browser sign-in with VSK (code from /sso/authorize) */
  static async sso(req, res, next) {
    try {
      const { code } = req.body || {};
      if (!code || typeof code !== 'string' || code.length > 512) {
        return ApiResponse.error(res, 'code is required', 400);
      }
      const result = await AuthService.loginWithVskCode(code, req.ip, deviceOf(req));
      res.cookie(REFRESH_COOKIE, result.refreshToken, COOKIE_OPTIONS);
      return ApiResponse.success(res, { accessToken: result.accessToken, user: result.user }, 'Login successful');
    } catch (err) {
      next(err);
    }
  }

  static async refresh(req, res, next) {
    try {
      const plainToken = req.cookies?.[REFRESH_COOKIE];
      if (!plainToken) return ApiResponse.unauthorized(res, 'No refresh token');

      const result = await AuthService.refresh(plainToken);
      return ApiResponse.success(res, { accessToken: result.accessToken }, 'Token refreshed');
    } catch (err) {
      next(err);
    }
  }

  static async logout(req, res, next) {
    try {
      const plainToken = req.cookies?.[REFRESH_COOKIE];
      await AuthService.logout(plainToken);
      res.clearCookie(REFRESH_COOKIE, { path: COOKIE_PATH });
      return ApiResponse.success(res, null, 'Logged out successfully');
    } catch (err) {
      next(err);
    }
  }

  static async register(req, res, next) {
    try {
      const { full_name, email, phone, password, role } = req.body;
      if (!full_name || !password || !role) {
        return ApiResponse.error(res, 'full_name, password, and role are required', 400);
      }
      if (!email && !phone) {
        return ApiResponse.error(res, 'At least one of email or phone is required', 400);
      }
      if (password.length < 6) {
        return ApiResponse.error(res, 'Password must be at least 6 characters', 400);
      }

      const user = await AuthService.register({ full_name, email, phone, password, role });
      return ApiResponse.created(res, user, 'Account created successfully');
    } catch (err) {
      next(err);
    }
  }

  static async adminCreateUser(req, res, next) {
    try {
      const { full_name, email, phone, password, role } = req.body;
      if (!full_name || !password || !role) {
        return ApiResponse.error(res, 'full_name, password, and role are required', 400);
      }

      const user = await AuthService.adminCreateUser(
        { full_name, email, phone, password, role },
        req.user.id
      );
      return ApiResponse.created(res, user, 'User created successfully');
    } catch (err) {
      next(err);
    }
  }

  static async me(req, res) {
    return ApiResponse.success(res, req.user, 'Current user');
  }
}

module.exports = AuthController;
