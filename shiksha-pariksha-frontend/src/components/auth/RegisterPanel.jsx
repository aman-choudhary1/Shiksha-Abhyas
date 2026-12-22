import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Phone,
  User,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  ShieldAlert,
  KeyRound,
  BadgeCheck,
} from 'lucide-react';
import api from '../../services/api';

const digitsOnly = (v) => v.replace(/\D/g, '').slice(0, 10);
const validPhone = (v) => /^[6-9]\d{9}$/.test(v);
const pretty = (v) => (v.length === 10 ? `${v.slice(0, 5)} ${v.slice(5)}` : v);

/* What the mobile-number check found, when it is not a new number */
const FOUND = {
  exists: {
    Icon: BadgeCheck,
    tone: 'ok',
    title: 'इस नंबर से आपका खाता पहले से है',
    text: 'नया खाता बनाने की ज़रूरत नहीं। इसी मोबाइल नंबर और अपने पासवर्ड से login करें।',
    action: 'Login करें',
  },
  pending: {
    Icon: Clock3,
    tone: 'wait',
    title: 'आपका पंजीकरण स्वीकृति की प्रतीक्षा में है',
    text: 'आपने इस नंबर से पहले ही पंजीकरण कर लिया है। Admin की स्वीकृति के बाद आप login कर सकेंगे।',
    action: 'Login पेज पर जाएँ',
  },
  rejected: {
    Icon: ShieldAlert,
    tone: 'bad',
    title: 'इस नंबर का पंजीकरण स्वीकृत नहीं हुआ',
    text: 'कृपया अपने विकासखंड या जिला कार्यालय के admin से संपर्क करें।',
    action: 'Login पेज पर जाएँ',
  },
  inactive: {
    Icon: ShieldAlert,
    tone: 'bad',
    title: 'इस नंबर का खाता अभी बंद है',
    text: 'खाता फिर से चालू कराने के लिए admin से संपर्क करें।',
    action: 'Login पेज पर जाएँ',
  },
};

function Steps({ step }) {
  const at = step === 'phone' ? 0 : step === 'details' ? 1 : 3;
  return (
    <ol className="rg-steps" aria-label="पंजीकरण के चरण">
      {['मोबाइल नंबर', 'नाम और पासवर्ड', 'स्वीकृति'].map((label, i) => (
        <li key={label} className={i < at ? 'is-done' : i === at ? 'is-now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="rg-step-dot">{i < at ? <CheckCircle2 size={14} strokeWidth={2.6} /> : i + 1}</span>
          <span className="rg-step-label">{label}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Registration for teachers who have no VSK login: mobile number first (an existing account
 * is sent to sign in), then name and password. The account waits for an admin to approve it.
 * onExit(phone?) goes back to the sign-in form, with the number filled in when given.
 */
export default function RegisterPanel({ onExit }) {
  const [step, setStep] = useState('phone'); // phone | found | details | done
  const [phone, setPhone] = useState('');
  const [found, setFound] = useState(null);
  const [form, setForm] = useState({ name: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState(false); // auto-approve was on: can sign in at once
  const [error, setError] = useState('');
  const nameRef = useRef(null);

  const message = (err, fallback) => err.response?.data?.message || (err.code === 'ERR_NETWORK' ? 'सर्वर से संपर्क नहीं हो पाया। इंटरनेट जाँचें और फिर कोशिश करें।' : fallback);

  const check = async (e) => {
    e.preventDefault();
    if (!validPhone(phone)) {
      setError('सही 10 अंकों का मोबाइल नंबर लिखें (6, 7, 8 या 9 से शुरू)।');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/register/check', { phone });
      const status = data.data?.status;
      if (status === 'new') {
        setStep('details');
        setTimeout(() => nameRef.current?.focus(), 60);
      } else {
        setFound(FOUND[status] ? status : 'exists');
        setStep('found');
      }
    } catch (err) {
      setError(message(err, 'जाँच नहीं हो पाई। फिर से कोशिश करें।'));
    } finally {
      setBusy(false);
    }
  };

  const register = async (e) => {
    e.preventDefault();
    const name = form.name.replace(/\s+/g, ' ').trim();
    if (name.length < 2) { setError('अपना पूरा नाम लिखें।'); return; }
    if (form.password.length < 6) { setError('पासवर्ड कम से कम 6 अक्षर का रखें।'); return; }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/register', { full_name: name, phone, password: form.password });
      setApproved(data.data?.approval_status === 'approved');
      setStep('done');
    } catch (err) {
      if (err.response?.data?.code === 'ALREADY_REGISTERED') {
        setFound('exists');
        setStep('found');
      } else {
        setError(message(err, 'पंजीकरण नहीं हो पाया। फिर से कोशिश करें।'));
      }
    } finally {
      setBusy(false);
    }
  };

  const errorBox = (
    <AnimatePresence>
      {error && (
        <motion.div
          className="lp-error"
          role="alert"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
        >
          <AlertCircle size={16} />
          <span>{error}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const card = found ? FOUND[found] : null;

  return (
    <div className="rg">
      <button type="button" className="rg-back" onClick={() => onExit()}>
        <ArrowLeft size={16} /> Sign in पर वापस जाएँ
      </button>

      <Steps step={step === 'found' ? 'phone' : step} />

      <AnimatePresence mode="wait" initial={false}>
        {step === 'phone' && (
          <motion.form
            key="phone"
            className="lp-form"
            onSubmit={check}
            noValidate
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.22 }}
          >
            <label className="lp-field">
              <span className="lp-label">मोबाइल नंबर</span>
              <span className="lp-input rg-phone">
                <Phone size={17} aria-hidden="true" />
                <span className="rg-cc" aria-hidden="true">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="10 अंकों का नंबर"
                  value={pretty(phone)}
                  onChange={(e) => { setPhone(digitsOnly(e.target.value)); setError(''); }}
                  autoFocus
                />
              </span>
              <span className="rg-hint">हम जाँचेंगे कि इस नंबर से खाता पहले से तो नहीं है।</span>
            </label>
            {errorBox}
            <button type="submit" className="lp-submit" disabled={busy}>
              {busy ? <><span className="lp-spin" aria-hidden="true" /> जाँच हो रही है…</> : <>आगे बढ़ें <ArrowRight size={18} /></>}
            </button>
            <p className="rg-vsk">
              <KeyRound size={15} aria-hidden="true" />
              <span>VSK teacher code पहले से है? तो पंजीकरण की ज़रूरत नहीं, उसी code और VSK पासवर्ड से सीधे login करें।</span>
            </p>
          </motion.form>
        )}

        {step === 'found' && card && (
          <motion.section
            key="found"
            className={`rg-result tone-${card.tone}`}
            aria-live="polite"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.22 }}
          >
            <span className="rg-result-icon"><card.Icon size={26} strokeWidth={2.2} /></span>
            <h2>{card.title}</h2>
            <p className="rg-result-phone">+91 {pretty(phone)}</p>
            <p>{card.text}</p>
            <button type="button" className="lp-submit" onClick={() => onExit(phone)}>{card.action}</button>
            <button type="button" className="rg-link" onClick={() => { setStep('phone'); setFound(null); }}>
              दूसरा नंबर डालें
            </button>
          </motion.section>
        )}

        {step === 'details' && (
          <motion.form
            key="details"
            className="lp-form"
            onSubmit={register}
            noValidate
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.22 }}
          >
            <div className="rg-chip">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>+91 {pretty(phone)} <small>नया नंबर, आगे बढ़ें</small></span>
              <button type="button" onClick={() => { setStep('phone'); setError(''); }}>बदलें</button>
            </div>

            <label className="lp-field">
              <span className="lp-label">पूरा नाम</span>
              <span className="lp-input">
                <User size={17} aria-hidden="true" />
                <input
                  ref={nameRef}
                  type="text"
                  autoComplete="name"
                  placeholder="जैसे: सुनीता वर्मा"
                  maxLength={150}
                  value={form.name}
                  onChange={(e) => { setForm((f) => ({ ...f, name: e.target.value })); setError(''); }}
                />
              </span>
            </label>

            <label className="lp-field">
              <span className="lp-label">पासवर्ड बनाएँ</span>
              <span className="lp-input">
                <Lock size={17} aria-hidden="true" />
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="कम से कम 6 अक्षर"
                  value={form.password}
                  onChange={(e) => { setForm((f) => ({ ...f, password: e.target.value })); setError(''); }}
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
              <span className="rg-hint">इसी नंबर और पासवर्ड से आप login करेंगे। इसे याद रखें।</span>
            </label>

            {errorBox}
            <button type="submit" className="lp-submit" disabled={busy}>
              {busy ? <><span className="lp-spin" aria-hidden="true" /> पंजीकरण हो रहा है…</> : 'पंजीकरण करें'}
            </button>
          </motion.form>
        )}

        {step === 'done' && (
          <motion.section
            key="done"
            className="rg-result tone-ok"
            aria-live="polite"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
          >
            <span className="rg-result-icon"><CheckCircle2 size={28} strokeWidth={2.2} /></span>
            <h2>{approved ? 'आपका खाता तैयार है!' : 'पंजीकरण हो गया!'}</h2>
            <p className="rg-result-phone">+91 {pretty(phone)}</p>
            <p>
              {approved
                ? 'अब इसी मोबाइल नंबर और अपने पासवर्ड से login करें और अभ्यास शुरू करें।'
                : 'Admin आपका खाता स्वीकृत करेंगे। स्वीकृति के बाद इसी मोबाइल नंबर और अपने पासवर्ड से login करें।'}
            </p>
            <button type="button" className="lp-submit" onClick={() => onExit(phone)}>{approved ? 'अभी Login करें' : 'Login पेज पर जाएँ'}</button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
