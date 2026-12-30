import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../../../services/api';

/*
 * Strict exam rules while the paper is open.
 *
 * A web page cannot lock the whole computer: it cannot stop Alt+Tab, the Windows key or another
 * app. What it can do is notice when the person leaves, block copying and browser shortcuts inside
 * the page, and report each time they leave. The server counts the warnings and submits the paper
 * itself at the limit, so reloading the page does not reset them.
 */

export const fullscreenSupported = () =>
  typeof document !== 'undefined' && Boolean(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);

export const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);

export async function enterFullscreen() {
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    return true;
  } catch {
    return false;
  }
}

export function exitFullscreen() {
  if (!isFullscreen()) return;
  try {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  } catch { /* already out */ }
}

// Alt+Tab fires blur, visibilitychange and fullscreenchange together: they count once
const MERGE_MS = 2500;

// Keys that open browser tools, save, print, reload, or copy the paper
function blockedKey(e) {
  const k = e.key?.toLowerCase();
  const mod = e.ctrlKey || e.metaKey;
  if (k === 'f12' || k === 'f5' || k === 'printscreen' || k === 'contextmenu') return true;
  if (mod && e.shiftKey && ['i', 'j', 'c', 'k', 'e', 'm'].includes(k)) return true;
  if (mod && ['u', 'p', 's', 'r', 'c', 'x', 'v', 'a', 'f', 'g', 'h', 'j', 'o', 'n', 't', 'w', '+', '-', '=', '0'].includes(k)) return true;
  if (e.altKey && ['arrowleft', 'arrowright', 'home', 'f4'].includes(k)) return true;
  return false;
}

/**
 * @param active        the paper is on screen
 * @param attemptId     attempt being taken
 * @param limit         warnings allowed before the server submits
 * @param initial       warnings already given (resumed attempt)
 * @param resumed       the attempt was resumed: this counts as a warning
 * @param onSubmitted   (result|null) => void, when the server submitted the paper
 * @param onBlocked     (what) => void, a short notice when a key or copy was blocked
 */
export default function useStrictExam({ active, attemptId, limit = 3, initial = 0, resumed = false, onSubmitted, onBlocked }) {
  // Warnings = the server's last count (or `initial` until it answers) + ones not confirmed yet
  const [known, setKnown] = useState({ base: null, added: 0 });
  const warnings = (known.base ?? initial) + known.added;
  const [left, setLeft] = useState(null); // null | { type, warn: true }
  const [fs, setFs] = useState(isFullscreen);
  const [online, setOnline] = useState(() => navigator.onLine);
  const last = useRef(0);
  const queue = useRef([]);
  const sending = useRef(false);
  const done = useRef(false);
  const cb = useRef({ onSubmitted, onBlocked });
  useEffect(() => { cb.current = { onSubmitted, onBlocked }; }, [onSubmitted, onBlocked]);

  // Send queued warnings; a failed one stays queued and is sent with the next or on reconnect
  const flush = useCallback(async () => {
    if (sending.current || done.current || !attemptId) return;
    sending.current = true;
    try {
      while (queue.current.length && !done.current) {
        const type = queue.current[0];
        try {
          const res = await api.post(`/teacher/attempts/${attemptId}/violation`, { type });
          queue.current.shift();
          const d = res.data.data;
          setKnown({ base: d.violations, added: Math.max(0, queue.current.length) });
          if (d.submitted) {
            done.current = true;
            cb.current.onSubmitted?.(d.result);
          }
        } catch (err) {
          const status = err.response?.status;
          // Already submitted, or time is over: nothing more to count
          if (status === 409 || status === 403 || status === 400 || status === 404) { queue.current = []; break; }
          break;
        }
      }
    } finally {
      sending.current = false;
    }
  }, [attemptId]);

  const report = useCallback((type) => {
    if (done.current) return;
    const now = Date.now();
    if (now - last.current < MERGE_MS) return;
    last.current = now;
    // Show the warning straight away; the server sets the final count
    setKnown((k) => ({ ...k, added: k.added + 1 }));
    setLeft({ type, warn: true });
    queue.current.push(type);
    flush();
  }, [flush]);

  // A resumed paper means the page was closed or reloaded
  const resumedReported = useRef(false);
  useEffect(() => {
    if (active && resumed && attemptId && !resumedReported.current) {
      resumedReported.current = true;
      last.current = 0;
      report('reload');
    }
  }, [active, resumed, attemptId, report]);

  useEffect(() => {
    if (!active) return undefined;

    const onFullscreen = () => {
      if (!isFullscreen() && fullscreenSupported()) report('left_fullscreen');
    };
    const onVisibility = () => { if (document.hidden) report('left_window'); };
    const onBlur = () => {
      // Focus moving into a frame inside the page is not leaving
      setTimeout(() => {
        if (!document.hasFocus() && !(document.activeElement instanceof HTMLIFrameElement)) report('left_window');
      }, 150);
    };
    const onKey = (e) => {
      if (!blockedKey(e)) return;
      e.preventDefault();
      e.stopPropagation();
      cb.current.onBlocked?.(e.key === 'PrintScreen' ? 'Screenshots are not allowed' : 'This key is turned off during the exam');
    };
    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        navigator.clipboard?.writeText?.('').catch(() => {});
        cb.current.onBlocked?.('Screenshots are not allowed');
      }
    };
    const block = (what) => (e) => {
      const t = e.target;
      if (t instanceof Element && t.closest('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
      if (what) cb.current.onBlocked?.(what);
    };
    const onCopy = block('Copying is turned off during the exam');
    const onPaste = block('Pasting is turned off during the exam');
    const onMenu = block('Right-click is turned off during the exam');
    const onSelect = block(null);
    const onDrag = block(null);
    const onUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    // The browser Back button stays on the paper
    const here = window.location.href;
    window.history.pushState({ exam: true }, '', here);
    const onPop = () => {
      window.history.pushState({ exam: true }, '', here);
      cb.current.onBlocked?.('You cannot go back during the exam');
    };
    const onOnline = () => { setOnline(true); flush(); };
    const onOffline = () => setOnline(false);

    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('webkitfullscreenchange', onFullscreen);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    document.addEventListener('copy', onCopy, true);
    document.addEventListener('cut', onCopy, true);
    document.addEventListener('paste', onPaste, true);
    document.addEventListener('contextmenu', onMenu, true);
    document.addEventListener('selectstart', onSelect, true);
    document.addEventListener('dragstart', onDrag, true);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('popstate', onPop);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const retry = setInterval(flush, 10000);

    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('webkitfullscreenchange', onFullscreen);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
      document.removeEventListener('copy', onCopy, true);
      document.removeEventListener('cut', onCopy, true);
      document.removeEventListener('paste', onPaste, true);
      document.removeEventListener('contextmenu', onMenu, true);
      document.removeEventListener('selectstart', onSelect, true);
      document.removeEventListener('dragstart', onDrag, true);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(retry);
    };
  }, [active, report, flush]);

  // Back to the paper: full screen again (needs the click that calls this)
  const resume = useCallback(async () => {
    if (fullscreenSupported() && !isFullscreen()) {
      const ok = await enterFullscreen();
      if (!ok) return false;
    }
    last.current = Date.now(); // re-entering is not a new warning
    setLeft(null);
    return true;
  }, []);

  // Knows whether the page is in full screen, also before the paper opens
  useEffect(() => {
    const on = () => setFs(isFullscreen());
    document.addEventListener('fullscreenchange', on);
    document.addEventListener('webkitfullscreenchange', on);
    return () => {
      document.removeEventListener('fullscreenchange', on);
      document.removeEventListener('webkitfullscreenchange', on);
    };
  }, []);

  const [stopped, setStopped] = useState(false);
  const stop = useCallback(() => { done.current = true; setStopped(true); setLeft(null); }, []);

  // A warning covers the paper; so does being out of full screen (for example after a reload)
  const lock = !active || stopped ? null
    : left || (fullscreenSupported() && !fs ? { type: 'not_fullscreen', warn: false } : null);

  return { warnings, limit, lock, online, resume, stop };
}
