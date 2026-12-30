import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AppWindow, ArrowLeft, BadgeCheck, Ban, Check, Clock, Copy, Expand, FileCheck2, HelpCircle,
  Monitor, PhoneOff, RotateCcw, ShieldAlert, ShieldCheck, Target, TimerReset, Wifi, WifiOff,
} from 'lucide-react';
import { useAuth } from '../../../../context/AuthContext';
import { enterFullscreen, fullscreenSupported } from './useStrictExam';
import './strict.css';

const ease = [0.16, 1, 0.3, 1];

function rulesFor(limit) {
  return [
    {
      icon: Expand,
      title: 'The exam opens in full screen',
      text: 'Stay in full screen until you submit. Pressing Esc or leaving full screen gives a warning.',
      hi: 'परीक्षा पूरी स्क्रीन पर खुलेगी। जमा करने तक पूरी स्क्रीन से बाहर न निकलें।',
    },
    {
      icon: AppWindow,
      title: 'Stay on this window',
      text: 'Opening another tab or app, minimising the browser or clicking outside it gives a warning.',
      hi: 'दूसरा टैब या ऐप खोलना, ब्राउज़र छोटा करना या बाहर क्लिक करना चेतावनी माना जाएगा।',
    },
    {
      icon: ShieldAlert,
      title: `${limit} warnings submit your paper`,
      text: `You get ${limit - 1} warning${limit - 1 > 1 ? 's' : ''}. On warning ${limit} the paper is submitted by itself with the answers you have marked.`,
      hi: `${limit}वीं चेतावनी पर आपका पेपर अपने आप जमा हो जाएगा।`,
      strong: true,
    },
    {
      icon: Copy,
      title: 'Copying and shortcuts are turned off',
      text: 'Copy, paste, right-click, screenshots, printing and browser tools do not work during the exam.',
      hi: 'कॉपी, पेस्ट, राइट-क्लिक, स्क्रीनशॉट और ब्राउज़र के शॉर्टकट बंद रहेंगे।',
    },
    {
      icon: Clock,
      title: 'The clock does not stop',
      text: 'The timer runs from the moment you enter. Every answer saves itself, and the paper submits when time is over.',
      hi: 'समय रुकता नहीं है। हर उत्तर अपने आप सेव होगा और समय पूरा होने पर पेपर जमा हो जाएगा।',
    },
    {
      icon: RotateCcw,
      title: 'One attempt only',
      text: 'You can take this exam once. Closing or reloading the page also counts as a warning.',
      hi: 'यह परीक्षा केवल एक बार दी जा सकती है। पेज बंद करना या रीलोड करना भी चेतावनी है।',
    },
    {
      icon: PhoneOff,
      title: 'Take it on your own',
      text: 'Keep your phone, books and notes away, and do not take help from anyone.',
      hi: 'फ़ोन, किताबें और नोट्स दूर रखें। किसी की मदद न लें।',
    },
  ];
}

function useChecks() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [wide, setWide] = useState(() => window.innerWidth >= 900);
  const [extended, setExtended] = useState(() => Boolean(window.screen?.isExtended));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    const size = () => { setWide(window.innerWidth >= 900); setExtended(Boolean(window.screen?.isExtended)); };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('resize', size);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('resize', size); };
  }, []);
  const fs = fullscreenSupported();
  return [
    { id: 'net', ok: online, block: !online, icon: online ? Wifi : WifiOff, label: online ? 'Internet connected' : 'No internet', hint: online ? '' : 'Connect to the internet to start.' },
    { id: 'fs', ok: fs, block: false, icon: Expand, label: fs ? 'Full screen available' : 'Full screen not available', hint: fs ? '' : 'This browser cannot go full screen. Leaving the page still gives a warning. A computer is better.' },
    { id: 'screen', ok: wide && !extended, block: false, icon: Monitor, label: extended ? 'Second screen found' : wide ? 'Screen size is good' : 'Small screen', hint: extended ? 'Disconnect the second screen before you start.' : wide ? '' : 'It works on a phone, but a computer or laptop is better.' },
  ];
}

/* 3 · 2 · 1 after entering full screen; resolves when it is over */
function Countdown({ onDone }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(3);
  useEffect(() => {
    if (n === 0) { const t = setTimeout(onDone, reduce ? 100 : 650); return () => clearTimeout(t); }
    const t = setTimeout(() => setN((x) => x - 1), reduce ? 350 : 900);
    return () => clearTimeout(t);
  }, [n, onDone, reduce]);
  return (
    <motion.div className="sx-count" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="status" aria-live="assertive">
      <AnimatePresence mode="popLayout">
        <motion.div
          key={n}
          className="sx-count-num"
          initial={reduce ? false : { scale: 1.8, opacity: 0, filter: 'blur(8px)' }}
          animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
          exit={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
          transition={{ duration: 0.45, ease }}
        >
          {n > 0 ? n : <ShieldCheck size={86} strokeWidth={1.6} />}
        </motion.div>
      </AnimatePresence>
      <p>{n > 0 ? 'Your exam is about to begin' : 'Begin. All the best!'}</p>
      <small className="hindi">{n > 0 ? 'आपकी परीक्षा शुरू होने वाली है' : 'शुरू करें। शुभकामनाएँ!'}</small>
    </motion.div>
  );
}

/**
 * Admit card, rules and checks before a strict exam.
 * onStart(hold) starts the attempt; it should wait for `hold` (the countdown) before showing the paper.
 */
export default function StrictGate({ test, limit = 3, starting, onStart, onBack }) {
  const { user } = useAuth();
  const reduce = useReducedMotion();
  const rules = useMemo(() => rulesFor(limit), [limit]);
  const checks = useChecks();
  const [read, setRead] = useState({});
  const [agree, setAgree] = useState(false);
  const [counting, setCounting] = useState(null); // null | resolve function
  const resuming = test?.my_status === 'in_progress';
  const taken = test?.my_status && test.my_status !== 'in_progress';

  const readCount = rules.filter((_, i) => read[i]).length;
  const allRead = readCount === rules.length;
  const blocked = checks.some((c) => c.block);
  const canStart = allRead && agree && !blocked && !starting && !counting && !taken;

  const toggle = (i) => setRead((r) => ({ ...r, [i]: !r[i] }));

  const begin = async () => {
    if (!canStart) return;
    await enterFullscreen(); // needs this click; if refused, the paper asks again
    let resolve;
    const hold = new Promise((r) => { resolve = r; });
    setCounting(() => resolve);
    onStart(hold);
  };

  const [today] = useState(() => new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }));
  const candidate = user?.id ? `SA-${String(user.id).padStart(6, '0')}` : '—';

  return (
    <div className="sx-gate">
      <div className="sx-hall" aria-hidden="true" />

      <AnimatePresence>{counting && <Countdown onDone={counting} />}</AnimatePresence>

      <div className="sx-layout">
        {/* Admit card */}
        <motion.aside
          className="sx-admit"
          initial={reduce ? false : { opacity: 0, y: 30, rotate: -1.5 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 0.7, ease }}
          aria-label="Admit card"
        >
          <div className="sx-admit-top">
            <span className="sx-admit-kicker"><ShieldCheck size={15} /> Exam Centre · परीक्षा केंद्र</span>
            <h1>{test?.title || 'Exam'}</h1>
            <p>{test?.subject_name || 'All subjects'}</p>
          </div>
          <div className="sx-perf" aria-hidden="true" />
          <dl className="sx-admit-grid">
            <div><dt>Candidate</dt><dd>{user?.name || 'Teacher'}</dd></div>
            <div><dt>Candidate ID</dt><dd className="sx-mono">{candidate}</dd></div>
            <div><dt>Date</dt><dd>{today}</dd></div>
            <div><dt>Mode</dt><dd>Online · Proctored</dd></div>
          </dl>
          <div className="sx-admit-facts">
            <div><Clock size={17} /><strong>{test?.duration_mins ?? '—'}</strong><span>minutes</span></div>
            <div><HelpCircle size={17} /><strong>{test?.question_count ?? '—'}</strong><span>questions</span></div>
            <div><Target size={17} /><strong>{test?.total_marks ?? '—'}</strong><span>marks</span></div>
          </div>
          <motion.div
            className="sx-stamp"
            initial={reduce ? false : { scale: 2.4, opacity: 0, rotate: -28 }}
            animate={{ scale: 1, opacity: 1, rotate: -12 }}
            transition={{ delay: 0.9, type: 'spring', stiffness: 260, damping: 16 }}
            aria-hidden="true"
          >
            <span>{taken ? 'Taken' : resuming ? 'Resume' : 'Verified'}</span>
            <small>{taken ? 'परीक्षा दी जा चुकी' : resuming ? 'जारी रखें' : 'सत्यापित'}</small>
          </motion.div>
          <p className="sx-admit-foot">शुभकामनाएँ! Read every rule before you enter.</p>
        </motion.aside>

        {/* Rules */}
        <section className="sx-rules" aria-labelledby="sx-rules-title">
          <motion.header
            className="sx-rules-head"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease, delay: 0.15 }}
          >
            <div>
              <h2 id="sx-rules-title">Rules of the exam</h2>
              <p className="hindi">परीक्षा के नियम · हर नियम पढ़कर उस पर टिक करें</p>
            </div>
            <div className="sx-read" role="status">
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="15" className="sx-read-track" />
                <motion.circle
                  cx="18" cy="18" r="15" className="sx-read-fill"
                  strokeDasharray={2 * Math.PI * 15}
                  animate={{ strokeDashoffset: 2 * Math.PI * 15 * (1 - readCount / rules.length) }}
                  transition={{ duration: 0.4, ease }}
                />
              </svg>
              <span><b>{readCount}</b>/{rules.length} read</span>
            </div>
          </motion.header>

          {resuming && (
            <div className="sx-note is-warn" role="note">
              <TimerReset size={18} />
              <span>You left this exam before it was submitted. Going back in counts as <b>one warning</b>, and the time you were away is gone.</span>
            </div>
          )}
          {taken && (
            <div className="sx-note is-done" role="note">
              <FileCheck2 size={18} />
              <span>You have already taken this exam. Your result is in My Results.</span>
            </div>
          )}

          <ol className="sx-rule-list">
            {rules.map((r, i) => {
              const Icon = r.icon;
              const on = Boolean(read[i]);
              return (
                <motion.li
                  key={r.title}
                  initial={reduce ? false : { opacity: 0, x: 28 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + i * 0.09, duration: 0.5, ease }}
                >
                  <button
                    type="button"
                    className={`sx-rule ${on ? 'is-read' : ''} ${r.strong ? 'is-strong' : ''}`}
                    onClick={() => toggle(i)}
                    aria-pressed={on}
                  >
                    <span className="sx-rule-icon" aria-hidden="true"><Icon size={20} /></span>
                    <span className="sx-rule-body">
                      <strong>{r.title}</strong>
                      <span>{r.text}</span>
                      <small className="hindi">{r.hi}</small>
                    </span>
                    <span className="sx-tick" aria-hidden="true">
                      <AnimatePresence>
                        {on && (
                          <motion.span initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 22 }}>
                            <Check size={15} strokeWidth={3.2} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span className="sr-only">{on ? 'Read' : 'Not read yet'}</span>
                  </button>
                </motion.li>
              );
            })}
          </ol>

          <motion.div
            className="sx-checks"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + rules.length * 0.09, duration: 0.5, ease }}
          >
            <h3>System check</h3>
            <ul>
              {checks.map((c) => {
                const Icon = c.icon;
                return (
                  <li key={c.id} className={c.ok ? 'is-ok' : c.block ? 'is-bad' : 'is-warn'}>
                    <span className="sx-check-icon"><Icon size={16} /></span>
                    <span>
                      <b>{c.label}</b>
                      {c.hint && <small>{c.hint}</small>}
                    </span>
                    <span className="sx-check-state">{c.ok ? <BadgeCheck size={17} /> : c.block ? <Ban size={17} /> : <ShieldAlert size={17} />}</span>
                  </li>
                );
              })}
            </ul>
          </motion.div>

          <label className={`sx-declare ${agree ? 'is-on' : ''} ${!allRead ? 'is-locked' : ''}`}>
            <input type="checkbox" checked={agree} disabled={!allRead || taken} onChange={(e) => setAgree(e.target.checked)} />
            <span className="sx-declare-box" aria-hidden="true">{agree && <Check size={14} strokeWidth={3.2} />}</span>
            <span>
              I have read and accept these rules. I will take this exam on my own.
              <small className="hindi">मैंने सभी नियम पढ़ लिए हैं और मैं यह परीक्षा स्वयं दूँगा / दूँगी।</small>
            </span>
          </label>

          <div className="sx-actions">
            <button type="button" className="btn btn-secondary" onClick={onBack} disabled={Boolean(counting)}>
              <ArrowLeft size={15} /> Exam Centre
            </button>
            <motion.button
              type="button"
              className="sx-start"
              onClick={begin}
              disabled={!canStart}
              whileTap={canStart ? { scale: 0.97 } : undefined}
            >
              <ShieldCheck size={18} />
              {starting || counting ? 'Opening exam hall…' : resuming ? 'Resume exam in full screen' : 'Enter exam in full screen'}
            </motion.button>
          </div>
          {!canStart && !taken && !counting && (
            <p className="sx-why" role="status">
              {blocked ? 'Connect to the internet to start.' : !allRead ? `Tick all ${rules.length} rules to continue.` : !agree ? 'Tick the declaration to continue.' : ''}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
