import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Clock3, MessageSquareWarning, Send, X, XCircle } from 'lucide-react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../ui/Feedback';
import './ReportQuestion.css';

export const ISSUES = [
  { id: 'wrong_answer', en: 'Correct answer is different', hi: 'सही उत्तर कुछ और है' },
  { id: 'question_error', en: 'Mistake in the question', hi: 'प्रश्न में गलती है' },
  { id: 'option_error', en: 'Mistake in the options', hi: 'विकल्पों में गलती है' },
  { id: 'translation', en: 'Hindi and English do not match', hi: 'हिंदी-अंग्रेज़ी मेल नहीं खाते' },
  { id: 'other', en: 'Something else', hi: 'कुछ और' },
];
export const issueLabel = (id) => ISSUES.find((i) => i.id === id)?.en || id;

/* ── The learner's own reports, shared by every component on the page ── */
const store = { role: null, map: new Map(), loading: null, listeners: new Set(), version: 0 };
const emit = () => { store.version += 1; store.listeners.forEach((l) => l()); };
const subscribe = (l) => { store.listeners.add(l); return () => store.listeners.delete(l); };

function loadReports(role, force = false) {
  if (!role || !['student', 'teacher'].includes(role)) return;
  if (store.role === role && store.loading && !force) return;
  store.role = role;
  store.loading = api.get(`/${role}/reports`)
    .then((res) => {
      store.map = new Map((res.data.data?.reports || []).map((r) => [String(r.question_id), r]));
      emit();
    })
    .catch(() => { store.loading = null; });
}

export function useMyReports() {
  const { user } = useAuth();
  const role = user?.role;
  useEffect(() => { loadReports(role); }, [role]);
  useSyncExternalStore(subscribe, () => store.version);
  return {
    role,
    list: [...store.map.values()],
    get: useCallback((questionId) => store.map.get(String(questionId)), []),
    reload: () => loadReports(role, true),
  };
}

const STATUS = {
  open: { icon: Clock3, label: 'Reported · under review', cls: 'is-open' },
  fixed: { icon: CheckCircle2, label: 'Corrected by admin', cls: 'is-fixed' },
  rejected: { icon: XCircle, label: 'Checked · no change', cls: 'is-rejected' },
};

export function ReportStatus({ report, withNote = true }) {
  if (!report) return null;
  const s = STATUS[report.status] || STATUS.open;
  const Icon = s.icon;
  return (
    <div className={`report-status ${s.cls}`}>
      <span><Icon size={13} /> {s.label}</span>
      {withNote && report.admin_note && <em>Admin: {report.admin_note}</em>}
    </div>
  );
}

/**
 * A "Report" pill that opens a form to tell the admin what is wrong with a question.
 * question: { id, options: [{ key, text_en, text_hi }] }
 */
export default function ReportQuestion({ question, attemptId, context = 'review', compact = false }) {
  const { role, get } = useMyReports();
  const [open, setOpen] = useState(false);
  const existing = question ? get(question.id) : null;
  const reported = existing?.status === 'open';

  if (!question || !['student', 'teacher'].includes(role)) return null;
  return (
    <>
      <button
        type="button"
        className={`btn-report ${reported ? 'is-done' : ''} ${compact ? 'is-compact' : ''}`}
        onClick={() => setOpen(true)}
        title="Report a mistake in this question"
      >
        <MessageSquareWarning size={14} />
        <span>{reported ? 'Reported' : 'Report mistake'}</span>
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <ReportDialog
              role={role}
              question={question}
              attemptId={attemptId}
              context={context}
              existing={reported ? existing : null}
              onClose={() => setOpen(false)}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

function ReportDialog({ role, question, attemptId, context, existing, onClose }) {
  const toast = useToast();
  const [issue, setIssue] = useState(existing?.issue_type || '');
  const [key, setKey] = useState(existing?.suggested_key || '');
  const [comment, setComment] = useState(existing?.comment || '');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const needsComment = issue && issue !== 'wrong_answer';
  const ready = issue && (issue === 'wrong_answer' ? key || comment.trim() : comment.trim());

  const send = async () => {
    if (!ready) {
      setError(!issue ? 'Choose what is wrong / क्या गलत है, चुनें' : 'Please add a short description / थोड़ा विवरण लिखें');
      return;
    }
    setSending(true);
    setError('');
    try {
      await api.post(`/${role}/reports`, {
        question_id: question.id,
        issue_type: issue,
        suggested_key: issue === 'wrong_answer' ? key || null : null,
        comment: comment.trim() || null,
        attempt_id: attemptId || null,
      });
      loadReports(role, true);
      toast.success('Thank you! The admin will check this question.');
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send the report. Try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <motion.div
      className="report-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className="report-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      >
        <header className="report-head">
          <span className="report-icon"><MessageSquareWarning size={20} /></span>
          <div>
            <h2 id="report-title">Report a mistake</h2>
            <p className="hindi">इस प्रश्न में गलती बताएं</p>
          </div>
          <button type="button" className="report-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>

        <div className="report-body">
          {existing && <p className="report-note">You already reported this question. Sending again updates your report.</p>}

          <fieldset>
            <legend>What is wrong? <span className="hindi">क्या गलत है?</span></legend>
            <div className="report-issues">
              {ISSUES.map((i) => (
                <label key={i.id} className={`report-issue ${issue === i.id ? 'is-on' : ''}`}>
                  <input type="radio" name="issue" value={i.id} checked={issue === i.id} onChange={() => { setIssue(i.id); setError(''); }} />
                  <span>{i.en}<small className="hindi">{i.hi}</small></span>
                </label>
              ))}
            </div>
          </fieldset>

          <AnimatePresence initial={false}>
            {issue === 'wrong_answer' && (
              <motion.fieldset initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                <legend>Which option is correct? <span className="hindi">सही विकल्प कौन सा है?</span></legend>
                <div className="report-keys">
                  {(question.options || []).map((o) => (
                    <button
                      type="button"
                      key={o.key}
                      className={key === o.key ? 'is-on' : ''}
                      aria-pressed={key === o.key}
                      onClick={() => setKey(key === o.key ? '' : o.key)}
                      title={o.text_en || o.text_hi}
                    >
                      {o.key}
                    </button>
                  ))}
                </div>
              </motion.fieldset>
            )}
          </AnimatePresence>

          <label className="report-comment">
            <span>
              Details {needsComment ? '' : '(optional)'} <span className="hindi">विवरण</span>
            </span>
            <textarea
              rows={3}
              maxLength={1000}
              value={comment}
              onChange={(e) => { setComment(e.target.value); setError(''); }}
              placeholder="e.g. The answer should be B as per NCERT page 42 / उत्तर B होना चाहिए…"
            />
          </label>

          {error && <p className="report-error" role="alert">{error}</p>}
          {context === 'exam' && <p className="report-hint">The timer keeps running while this form is open.</p>}
        </div>

        <footer className="report-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={sending}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={send} disabled={sending}>
            <Send size={15} /> {sending ? 'Sending…' : 'Send report'}
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
}
