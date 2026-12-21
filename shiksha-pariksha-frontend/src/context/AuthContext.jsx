import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { createVskSso } from '../services/vskSso';

// Sign in with VSK: a browser already signed in to another VSK portal (attendance dashboard,
// Shiksha Drishti, ...) opens Shiksha Abhyas without a password. Started at module load, before
// the router can drop ?code= from the URL, and only when there is no session here.
// Off unless VITE_VSK_SSO_URL is set at build time.
const sso = createVskSso('shiksha_abhyas');
sso.watch(() => ['sp_token', 'sp_user'].forEach((k) => localStorage.removeItem(k))); // signed out or switched on another portal
const ssoStart = localStorage.getItem('sp_token')
  ? null
  : sso.start((code) => api.post('/auth/sso', { code }).then((res) => res.data.data));

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [ssoError, setSsoError] = useState('');

  const saveSession = useCallback((accessToken, u) => {
    localStorage.setItem('sp_token', accessToken);
    localStorage.setItem('sp_user',  JSON.stringify(u));
    api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
    setUser(u);
  }, []);

  // On mount — restore session from localStorage, or finish a VSK browser sign-in
  useEffect(() => {
    const stored = localStorage.getItem('sp_user');
    const token  = localStorage.getItem('sp_token');
    if (stored && token) {
      setUser(JSON.parse(stored));
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }
    if (!ssoStart) {
      setLoading(false);
      return undefined;
    }
    // Pending (spinner) while the browser is away at the IdP; null = show the login form
    let live = true;
    ssoStart
      .then((data) => { if (live && data?.accessToken) saveSession(data.accessToken, data.user); })
      .catch((err) => { if (live) setSsoError(err.response?.data?.message || 'VSK sign-in failed. Please sign in with your password.'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [saveSession]);

  // allowRoles: when given, an account with another role is signed out again
  // before it is stored, and the call throws an error with code ROLE_NOT_ALLOWED.
  const login = useCallback(async (identifier, password, { allowRoles } = {}) => {
    const { data } = await api.post('/auth/login', { identifier, password });
    const { accessToken, user: u, sso_bind_code: bindCode } = data.data;

    if (allowRoles && !allowRoles.includes(u.role)) {
      try {
        await api.post('/auth/logout', null, { headers: { Authorization: `Bearer ${accessToken}` } });
      } catch {}
      const err = new Error('Role not allowed');
      err.code = 'ROLE_NOT_ALLOWED';
      err.role = u.role;
      throw err;
    }

    saveSession(accessToken, u);
    // A VSK account: remember the sign-in in this browser so the other VSK portals open
    // without a password. On another host this reloads the page (session is already saved).
    await sso.bind(bindCode);
    return u;
  }, [saveSession]);

  const clearSession = useCallback(() => {
    localStorage.removeItem('sp_token');
    localStorage.removeItem('sp_user');
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch {}
    clearSession();
    // End the VSK browser sign-in too, so the next portal asks for a password again
    await sso.logout();
  }, [clearSession]);

  const refreshToken = useCallback(async () => {
    try {
      const { data } = await api.post('/auth/refresh');
      const { accessToken } = data.data;
      localStorage.setItem('sp_token', accessToken);
      api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
      return accessToken;
    } catch {
      // The session ran out: sign out here only, the VSK browser sign-in stays
      clearSession();
      return null;
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider value={{ user, loading, ssoError, login, logout, refreshToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
