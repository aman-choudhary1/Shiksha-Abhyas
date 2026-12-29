// Sign in with VSK across the web portals: a browser already signed in to one
// portal opens the others without a password. Flow and rules:
// attendance/docs/sso-login-guide.md section 4. The same file is copied into
// each portal's frontend; only the client id passed in differs.
//
// Off unless VITE_VSK_SSO_URL is set (the attendance API's public base, e.g.
// https://staging.vskcg.in/att-api/api), and this portal's base URL
// (origin + BASE_URL) must be registered for the client in sso_clients.
const IDP = String(import.meta.env.VITE_VSK_SSO_URL || '').replace(/\/+$/, '');
const STATE_KEY = 'vsk_sso_state';
const TRIED_KEY = 'vsk_sso_tried_at';
const RETRY_MS = 30 * 1000; // a tab asks again at most this often, so a "not signed in" answer can't loop
// Portals on one origin share localStorage: this value changes on every VSK
// sign-in and sign-out, and a portal whose session came from an older one drops it.
const EPOCH_KEY = 'vsk_sso_epoch';

export function createVskSso(clientId) {
  const returnUrl = () => window.location.origin + import.meta.env.BASE_URL;
  const url = (path, params = {}) =>
    `${IDP}/auth/sso/${path}?${new URLSearchParams({ client_id: clientId, redirect_uri: returnUrl(), ...params })}`;
  // Sets or clears the HttpOnly cookie on the attendance host. A portal on that
  // same host does it with a background request. A portal on another host
  // (vskcg.in vs vsk.cg.gov.in) must send the whole page there and back: the
  // browser only sets or sends that cookie on a top-level visit. The returned
  // promise then never settles, so save the session before calling.
  const sameHost = () => {
    try { return new URL(IDP).hostname === window.location.hostname; } catch { return false; }
  };
  const ping = (path, params) => {
    if (sameHost()) return fetch(url(path, params), { credentials: 'include', mode: 'no-cors' }).then(() => {}, () => {});
    window.location.assign(url(path, params));
    return new Promise(() => {});
  };

  // Which sign-in this portal's session belongs to. Absent for local-only
  // accounts, which are never dropped.
  const ownKey = `${EPOCH_KEY}:${clientId}`;
  const newEpoch = () => `${Date.now()}-${Math.random()}`;
  const announce = () => {
    const v = newEpoch();
    localStorage.setItem(ownKey, v); // first: other tabs of this portal must not look stale
    localStorage.setItem(EPOCH_KEY, v);
  };
  const join = () => {
    if (!localStorage.getItem(EPOCH_KEY)) localStorage.setItem(EPOCH_KEY, newEpoch());
    localStorage.setItem(ownKey, localStorage.getItem(EPOCH_KEY));
  };
  const stale = () => {
    const mine = localStorage.getItem(ownKey);
    return Boolean(mine) && mine !== localStorage.getItem(EPOCH_KEY);
  };

  // The one-time code coming back from /authorize, 'redirecting' while the
  // browser goes to ask for one, or null: show the login form.
  function takeCode() {
    const q = new URLSearchParams(window.location.search);
    const expected = sessionStorage.getItem(STATE_KEY);
    if (expected && (q.has('code') || q.has('error'))) {
      const code = q.get('code');
      const ok = code && q.get('state') === expected;
      sessionStorage.removeItem(STATE_KEY);
      ['code', 'error', 'state'].forEach((k) => q.delete(k));
      const rest = q.toString();
      window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
      return ok ? code : null;
    }
    if (Date.now() - Number(sessionStorage.getItem(TRIED_KEY) || 0) < RETRY_MS) return null;
    sessionStorage.setItem(TRIED_KEY, String(Date.now()));
    const state = crypto.getRandomValues(new Uint32Array(4)).join('-');
    sessionStorage.setItem(STATE_KEY, state);
    window.location.assign(url('authorize', { state }));
    return 'redirecting';
  }

  let started = null;
  return {
    enabled: Boolean(IDP),

    // Call at module load (before the router can rewrite the URL) when this
    // portal has no session. `exchange(code)` posts the code to this portal's
    // backend. Resolves to its result, or null for "show the login form";
    // never resolves while the browser is leaving for the IdP. Runs once per
    // page load, so React StrictMode's second effect run can't spend the code twice.
    start(exchange) {
      if (!IDP) return null;
      if (!started) {
        const code = takeCode();
        started = code === 'redirecting' ? new Promise(() => {}) : code ? Promise.resolve(code).then(exchange).then((r) => { join(); return r; }) : Promise.resolve(null);
      }
      return started;
    },

    // After a password login, once the session is saved: `code` is the login's sso_bind_code.
    bind: async (code) => {
      if (!IDP) return;
      if (!code) { localStorage.removeItem(ownKey); return; }
      // Another host leaves the page inside ping, so announce before it there.
      if (!sameHost()) announce();
      await ping('bind', { code });
      announce();
    },

    // Call at module load, before start(). `clear` removes this portal's session.
    // Runs it when someone signed out, or signed in as someone else, in another
    // portal; the reload then signs in as the current user, or shows login.
    watch(clear) {
      if (!IDP) return;
      const drop = () => {
        localStorage.removeItem(ownKey);
        sessionStorage.removeItem(TRIED_KEY);
        clear();
      };
      if (stale()) drop();
      window.addEventListener('storage', (e) => {
        if (e.key !== EPOCH_KEY || !stale()) return;
        drop();
        window.location.assign(returnUrl());
      });
    },

    // On Sign out, after the local session is cleared: the next portal opened
    // asks for a password again. Also stops this tab asking straight back.
    // Other portals are told only after the IdP has ended the sign-in, or
    // they would sign straight back in.
    async logout() {
      if (!IDP) return;
      sessionStorage.setItem(TRIED_KEY, String(Date.now()));
      localStorage.removeItem(ownKey);
      if (!sameHost()) localStorage.setItem(EPOCH_KEY, newEpoch());
      await ping('logout');
      localStorage.setItem(EPOCH_KEY, newEpoch());
    },
  };
}
