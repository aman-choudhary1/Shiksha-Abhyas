import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ShieldCheck,
  BookOpen,
  GraduationCap,
  Users,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Check,
  Sparkles,
  UserPlus,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import cgLogo from '../../assets/cglogo.png';
import './LoginPage.css';

import RegisterPanel from './RegisterPanel';

const LoginScene = lazy(() => import('./LoginScene'));

// Student sign-in is a demo for now: on in development, elsewhere only when switched on
const STUDENT_LOGIN = import.meta.env.DEV || import.meta.env.VITE_STUDENT_LOGIN === 'true';

const ROLES = [
  { id: 'teacher', label: 'Teacher', hindi: 'शिक्षक', Icon: BookOpen, accent: '#047857', hint: 'All VSK staff: take tests, practise and track progress' },
  { id: 'admin', label: 'Admin', hindi: 'प्रशासक', Icon: ShieldCheck, accent: '#BE123C', hint: 'Developer, State and District officers: tests and reports' },
  {
    id: 'student', label: 'Student', hindi: 'छात्र', Icon: GraduationCap, accent: '#4F46E5', soon: !STUDENT_LOGIN,
    hint: STUDENT_LOGIN ? 'Class 10 practice with step-by-step help' : '',
    soonHi: 'छात्र पोर्टल जल्द आ रहा है',
    soonEn: 'Student sign-in opens soon.',
    perks: ['Full mock tests with a real exam timer', 'Topic-wise practice with explanations', 'Your results and progress in one place'],
  },
  {
    id: 'parent', label: 'Parent', hindi: 'अभिभावक', Icon: Users, accent: '#C2410C', soon: true,
    hint: '',
    soonHi: 'अभिभावक पोर्टल जल्द आ रहा है',
    soonEn: 'Parent sign-in opens soon.',
    perks: ["See your child's test results", 'Track progress subject by subject', 'Know which topics need more practice'],
  },
];

/* The OMR sheet on the left: the answer each row gets filled with. */
const SHEET = [1, 3, 0, 2, 1];
const KEYS = ['A', 'B', 'C', 'D'];

const FACTS = [
  { hi: 'हिंदी + English प्रश्न', en: 'Every question in Hindi and English' },
  { hi: 'असली परीक्षा जैसा टाइमर', en: 'Timer and question palette like the real exam' },
  { hi: 'हर उत्तर का स्पष्टीकरण', en: 'Explanations and subject-wise results' },
];

function useDesktop() {
  const query = '(min-width: 1101px)';
  const [desktop, setDesktop] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setDesktop(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return desktop;
}

function clock(total) {
  const h = String(Math.floor(total / 3600)).padStart(2, '0');
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const sec = String(total % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

function OmrSheet({ tilt }) {
  const reduce = useReducedMotion();
  const [answers, setAnswers] = useState(SHEET);
  const [left, setLeft] = useState(5988);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 3000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const tick = setInterval(() => setLeft((v) => (v > 0 ? v - 1 : 5988)), 1000);
    return () => clearInterval(tick);
  }, []);

  // after the first fill, a student "changes their mind" on one row now and then
  useEffect(() => {
    if (reduce) return undefined;
    let timer;
    const start = setTimeout(function step() {
      setAnswers((prev) => {
        const row = Math.floor(Math.random() * prev.length);
        const next = [...prev];
        next[row] = (prev[row] + 1 + Math.floor(Math.random() * 3)) % 4;
        return next;
      });
      timer = setTimeout(step, 3200);
    }, 4200);
    return () => {
      clearTimeout(start);
      clearTimeout(timer);
    };
  }, [reduce]);

  return (
    <motion.div
      className="omr"
      aria-hidden="true"
      initial={reduce ? false : { opacity: 0, y: 26, rotate: tilt * 4 }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      transition={{ delay: 0.25, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="omr-head">
        <span>उत्तर पत्रक</span>
        <span className="omr-timer">{clock(left)}</span>
      </div>
      <div className="omr-rows">
        {answers.map((answer, row) => (
          <div className="omr-row" key={row}>
            <span className="omr-num">{row + 1}</span>
            {KEYS.map((k, col) => {
              const filled = col === answer;
              return (
                <span key={k} className={`omr-bubble k-${k} ${filled ? 'is-filled' : ''}`}>
                  {filled && (
                    <motion.span
                      layoutId={`omr-ink-${row}`}
                      className="omr-ink"
                      initial={reduce || settled ? false : { scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        delay: settled ? 0 : 0.8 + row * 0.3,
                        type: 'spring',
                        stiffness: 420,
                        damping: 24,
                        layout: { type: 'spring', stiffness: 260, damping: 26 },
                      }}
                    />
                  )}
                  <span className="omr-key">{k}</span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <motion.div
        className="omr-stamp"
        initial={reduce ? false : { opacity: 0, scale: 1.6, rotate: -20 }}
        animate={{ opacity: 1, scale: 1, rotate: -8 }}
        transition={{ delay: 0.8 + SHEET.length * 0.3 + 0.25, duration: 0.4, ease: [0.2, 1.5, 0.4, 1] }}
      >
        <Check size={15} strokeWidth={3} /> Saved
      </motion.div>
    </motion.div>
  );
}

const HEADLINE = 'TET परीक्षा हेतु अभ्यास'.split(' ');

/* The mobile app is on its way: a phone whose answer sheet fills itself. */
function AppSoon({ reduce, delay }) {
  return (
    <motion.aside
      className="lp-app"
      aria-label="मोबाइल ऐप शीघ्र ही जारी किया जाएगा"
      initial={reduce ? false : { opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, type: 'spring', stiffness: 140, damping: 16 }}
    >
      <span className="lp-app-phone" aria-hidden="true">
        <i /><i /><i /><i />
      </span>
      <span className="lp-app-text">
        <strong>मोबाइल ऐप शीघ्र ही जारी किया जाएगा</strong>
        <small>अब अभ्यास आपके फ़ोन पर भी, कहीं भी, कभी भी।</small>
      </span>
      <span className="lp-app-tag">शीघ्र</span>
    </motion.aside>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, ssoError } = useAuth();
  const [role, setRole] = useState('teacher');
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [touched, setTouched] = useState(false);
  // Teachers without a VSK login register here; the account waits for admin approval
  const [mode, setMode] = useState('login');
  // A VSK browser sign-in that failed (e.g. not a teacher account) explains itself until the next try
  const shownError = error || (touched ? '' : ssoError);

  const current = ROLES.find((r) => r.id === role);
  const desktop = useDesktop();
  const reduce = useReducedMotion();

  const pickRole = (id) => {
    setRole(id);
    setError('');
  };

  const openRegister = () => {
    setRole('teacher');
    setError('');
    setMode('register');
  };

  // Back from registration; a known mobile number is filled in for sign-in
  const closeRegister = (phone) => {
    setMode('login');
    if (phone) setForm({ identifier: phone, password: '' });
    setTimeout(() => document.getElementById(phone ? 'password' : 'identifier')?.focus(), 80);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!form.identifier.trim() || !form.password) {
      setError(role === 'teacher' ? 'Enter your VSK teacher code (or email / phone) and your password.' : 'Enter your VSK username (or email / phone) and your password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // District officers sign in on the Admin tab, with their VSK username
      const user = await login(form.identifier.trim(), form.password, { allowRoles: role === 'admin' ? ['admin', 'district'] : [role] });
      navigate(`/${user.role}`);
    } catch (err) {
      if (err.code === 'ROLE_NOT_ALLOWED') {
        const right = ROLES.find((r) => r.id === (err.role === 'district' ? 'admin' : err.role));
        setError(
          right?.soon
            ? `This is a ${right.label} account. ${right.label} sign-in opens soon.`
            : `This is a ${right ? right.label : err.role} account. Choose ${right ? right.label : err.role} above and sign in again.`,
        );
      } else {
        setError(err.response?.data?.message || 'Sign in failed. Check your login ID and password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const demoEmail = `${role}@shiksha.local`;
  const demoPassword = `${role.charAt(0).toUpperCase() + role.slice(1)}@123`;
  const showDemo = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_LOGIN === 'true';

  return (
    <div className="lp" style={{ '--accent': current.accent }}>
      {/* ── Full-screen 3D exam desk (desktop) ───────────────────── */}
      {desktop && (
        <Suspense fallback={null}>
          <LoginScene />
        </Suspense>
      )}

      {/* ── Left: what this place is ─────────────────────────────── */}
      <section className="lp-story">
        <motion.div
          className="lp-brand"
          initial={reduce ? false : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="lp-cg"><img src={cgLogo} alt="छत्तीसगढ़ शासन" width="48" height="48" /></span>
          <span>
            <strong>Shiksha Abhyas</strong>
            <small>शिक्षा अभ्यास, छत्तीसगढ़</small>
          </span>
        </motion.div>

        <div className="lp-story-body">
          <h2 className="lp-headline" aria-label={HEADLINE.join(' ')}>
            {HEADLINE.map((w, i) => (
              <span className="lp-word" key={w} aria-hidden="true">
                <motion.span
                  initial={reduce ? false : { y: '105%' }}
                  animate={{ y: 0 }}
                  transition={{ delay: 0.15 + i * 0.09, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                >
                  {w}
                </motion.span>
              </span>
            ))}
          </h2>
          <motion.p
            className="lp-lede"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55, duration: 0.6 }}
          >
            समग्र शिक्षा एवं SCERT का संयुक्त प्रयास
          </motion.p>

          <ul className="lp-facts">
            {FACTS.map((f, i) => (
              <motion.li
                key={f.en}
                title={f.en}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 + i * 0.1, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="lp-tick"><Check size={12} strokeWidth={3} /></span>
                {f.hi}
              </motion.li>
            ))}
          </ul>

          {!desktop && <AppSoon reduce={reduce} delay={0.4} />}

          <OmrSheet tilt={desktop ? -2 : 0} />
        </div>

        <p className="lp-credit">A VSK education initiative, Chhattisgarh</p>
      </section>

      {/* ── Right: floating sign-in card ─────────────────────────── */}
      <main className="lp-auth">
        {desktop && <AppSoon reduce={reduce} delay={0.9} />}

        <motion.div
          className="lp-card"
          initial={reduce ? false : desktop ? { opacity: 0, x: 60, rotateY: -14, scale: 0.96 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, x: 0, y: 0, rotateY: 0, scale: 1 }}
          transition={{ delay: desktop ? 0.35 : 0.1, type: 'spring', stiffness: 120, damping: 18 }}
        >
          <span className="lp-card-glow" aria-hidden="true" />
          <div className="lp-brand lp-brand-mobile">
            <span className="lp-cg"><img src={cgLogo} alt="छत्तीसगढ़ शासन" width="44" height="44" /></span>
            <span>
              <strong>Shiksha Abhyas</strong>
              <small>शिक्षा अभ्यास</small>
            </span>
          </div>

          {mode === 'register' ? (
            <>
              <h1 className="lp-title">नया खाता बनाएँ</h1>
              <p className="lp-sub">VSK में खाता नहीं है? कोई बात नहीं। बस नाम, मोबाइल नंबर और पासवर्ड से पंजीकरण करें और TET की तैयारी शुरू करें।</p>
              <RegisterPanel onExit={closeRegister} />
            </>
          ) : (
          <>
          <h1 className="lp-title">Sign in</h1>
          <p className="lp-sub">{STUDENT_LOGIN ? 'Teachers, admins and Class 10 students can sign in.' : 'Teachers and admins can sign in now.'}</p>

          <div className="lp-roles" role="radiogroup" aria-label="I am a">
            {ROLES.map((r) => {
              const active = r.id === role;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`lp-role ${active ? 'is-active' : ''}`}
                  style={{ '--role': r.accent }}
                  onClick={() => pickRole(r.id)}
                >
                  {active && (
                    <motion.span
                      layoutId="lp-role-pill"
                      className="lp-role-pill"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                    />
                  )}
                  <motion.span
                    className="lp-role-icon"
                    animate={active && !reduce ? { y: [0, -5, 0], rotate: [0, -10, 0] } : { y: 0, rotate: 0 }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                  >
                    <r.Icon size={18} strokeWidth={2.1} />
                  </motion.span>
                  <span className="lp-role-en">{r.label}</span>
                  <span className="lp-role-hi">{r.hindi}</span>
                  {r.soon && <span className="lp-soon-tag">Soon</span>}
                </button>
              );
            })}
          </div>
          <div className="lp-role-hint">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={current.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                {current.hint}
              </motion.p>
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {current.soon ? (
              <motion.section
                key={`soon-${current.id}`}
                className="lp-soon"
                aria-live="polite"
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="lp-soon-art" aria-hidden="true">
                  <span className="lp-soon-ring" />
                  <span className="lp-soon-orbit"><i /><i /><i /><i /></span>
                  <span className="lp-soon-icon"><current.Icon size={30} strokeWidth={2} /></span>
                </div>
                <span className="lp-soon-chip"><Sparkles size={13} /> Coming soon</span>
                <h2 className="lp-soon-hi">{current.soonHi}</h2>
                <p className="lp-soon-en">{current.soonEn} Here is what you will get:</p>
                <ul className="lp-soon-perks">
                  {current.perks.map((p, i) => (
                    <motion.li
                      key={p}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.15 + i * 0.08, duration: 0.3 }}
                    >
                      <Check size={14} strokeWidth={3} /> {p}
                    </motion.li>
                  ))}
                </ul>
                <button type="button" className="lp-soon-switch" onClick={() => pickRole('teacher')}>
                  <BookOpen size={16} /> Sign in as a teacher instead
                </button>
              </motion.section>
            ) : (
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
              <form onSubmit={handleSubmit} className="lp-form" noValidate>
                <label className="lp-field">
                  <span className="lp-label">{role === 'teacher' ? 'VSK teacher code, email or phone' : role === 'admin' ? 'VSK username, email or phone' : 'Email or phone'}</span>
                  <span className="lp-input">
                    <Mail size={17} aria-hidden="true" />
                    <input
                      id="identifier"
                      type="text"
                      placeholder={role === 'teacher' ? 'VSK teacher code or mobile number' : role === 'admin' ? 'VSK username or name@example.com' : 'name@example.com'}
                      value={form.identifier}
                      onChange={(e) => setForm((f) => ({ ...f, identifier: e.target.value }))}
                      autoComplete="username"
                      autoFocus
                    />
                  </span>
                </label>

                <label className="lp-field">
                  <span className="lp-label">Password</span>
                  <span className="lp-input">
                    <Lock size={17} aria-hidden="true" />
                    <input
                      id="password"
                      type={showPass ? 'text' : 'password'}
                      placeholder="Your password"
                      value={form.password}
                      onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      className="lp-eye"
                      onClick={() => setShowPass((s) => !s)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>

                <AnimatePresence>
                  {shownError && (
                    <motion.div
                      className="lp-error"
                      role="alert"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <AlertCircle size={16} />
                      <span>{shownError}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <button type="submit" className="lp-submit" disabled={loading} id={`login-submit-${role}`}>
                  {loading ? (
                    <>
                      <span className="lp-spin" aria-hidden="true" />
                      Signing in…
                    </>
                  ) : (
                    `Sign in as ${current.label}`
                  )}
                </button>
              </form>

              {role === 'teacher' && (
                <div className="rg-cta">
                  <span className="rg-cta-or"><span>या</span></span>
                  <button type="button" className="rg-cta-btn" onClick={openRegister} id="open-register">
                    <span className="rg-cta-icon" aria-hidden="true"><UserPlus size={18} /></span>
                    <span className="rg-cta-text">
                      <strong>VSK में खाता नहीं है?</strong>
                      <small>मोबाइल नंबर से एक मिनट में अपना खाता बनाएँ</small>
                    </span>
                    <span className="rg-cta-pill">Sign up <ArrowRight size={14} aria-hidden="true" /></span>
                  </button>
                </div>
              )}

              {showDemo && (
                <div className="lp-demo">
                  <span>
                    Demo: <code>{demoEmail}</code> / <code>{demoPassword}</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ identifier: demoEmail, password: demoPassword });
                      setError('');
                    }}
                  >
                    Fill in
                  </button>
                </div>
              )}
              </motion.div>
            )}
          </AnimatePresence>
          </>
          )}
        </motion.div>

        <p className="lp-foot">© 2026 Shiksha Abhyas, a VSK education initiative</p>
      </main>
    </div>
  );
}
