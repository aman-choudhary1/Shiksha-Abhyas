import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BadgeCheck, Ban, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Copy, KeyRound,
  Mail, Phone, Plus, RefreshCw, RotateCcw, Save, School, ShieldCheck, Trash2, UserCheck,
  UserPlus, Users, UserX, X, XCircle, Zap,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, EmptyState, SkeletonList, SearchInput } from '../ui/Layout';
import { useToast, useConfirm } from '../ui/Feedback';
import { formatDate, timeAgo } from '../../utils/format';
import './UserManager.css';

const ROLE_LABEL = { teacher: 'Teacher', student: 'Student', parent: 'Parent', student_plus: 'Student+', district: 'District officer', admin: 'Admin' };
// Roles an admin can give; a district officer comes from VSK with their district
const ROLE_OPTIONS = ['teacher', 'student', 'parent', 'student_plus', 'admin'];
const FILTER_ROLES = ['teacher', 'student', 'parent', 'student_plus', 'district', 'admin'];
const ROLE_BADGE = { student_plus: 'badge-student', district: 'badge-info' };
const roleBadge = (r) => ROLE_BADGE[r] || `badge-${r}`;
const SOURCE_LABEL = { vsk: 'VSK', self: 'Self-registered', admin: 'Added by admin' };
const STATUS = {
  pending:  { label: 'Waiting approval', badge: 'badge-warning', Icon: Clock3 },
  active:   { label: 'Active', badge: 'badge-success', Icon: CheckCircle2 },
  inactive: { label: 'Deactivated', badge: 'badge-muted', Icon: Ban },
  rejected: { label: 'Rejected', badge: 'badge-danger', Icon: XCircle },
};
const TILES = [
  { id: 'pending', label: 'Waiting approval', Icon: Clock3, tone: '#D97706', hint: 'New registrations' },
  { id: 'active', label: 'Active', Icon: UserCheck, tone: '#059669', hint: 'Can sign in' },
  { id: 'inactive', label: 'Deactivated', Icon: UserX, tone: '#64748B', hint: 'Signed out, kept' },
  { id: 'rejected', label: 'Rejected', Icon: XCircle, tone: '#DC2626', hint: 'Not approved' },
  { id: 'all', label: 'All accounts', Icon: Users, tone: '#4F46E5', hint: 'Everyone' },
];
const SORTS = [
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'name', label: 'Name A–Z' },
  { id: 'last_login', label: 'Last sign-in' },
  { id: 'tests', label: 'Most tests' },
];
const METHOD = { password: 'Mobile / email', vsk_password: 'VSK teacher code', vsk_sso: 'VSK single sign-on' };

const usersChanged = () => window.dispatchEvent(new Event('sp:users-changed'));
const errMsg = (err, fallback) => err.response?.data?.message || fallback;
const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const HUES = ['#4F46E5', '#059669', '#D97706', '#DB2777', '#0284C7', '#7C3AED', '#0D9488', '#C2410C'];
const hueOf = (id) => HUES[Number(id) % HUES.length];
const contactOf = (u) => u.phone || u.email || (u.sso_login ? `Teacher code ${u.sso_login}` : '—');

function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.active;
  return <span className={`badge ${s.badge}`}><s.Icon size={12} /> {s.label}</span>;
}

function Avatar({ user, size = 36 }) {
  return (
    <span className="um-avatar" style={{ '--hue': hueOf(user.id), width: size, height: size, fontSize: size * 0.36 }} aria-hidden="true">
      {initials(user.full_name)}
    </span>
  );
}

/* A small dialog: focus moves in, Escape closes */
function Modal({ title, onClose, children, width = 460 }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('input, select, textarea, button:not(.um-x)')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return createPortal(
    <div className="um-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div
        ref={ref}
        className="um-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ maxWidth: width }}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ duration: 0.18 }}
      >
        <header className="um-modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm btn-icon um-x" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>
        {children}
      </motion.div>
    </div>,
    document.body,
  );
}

/* A password shown once, with a copy button */
function PasswordShown({ password, who }) {
  const toast = useToast();
  return (
    <div className="um-pass">
      <KeyRound size={18} aria-hidden="true" />
      <div>
        <span>New password for {who}. It is shown only now.</span>
        <code>{password}</code>
      </div>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => navigator.clipboard?.writeText(password).then(() => toast.success('Password copied'))}
      >
        <Copy size={14} /> Copy
      </button>
    </div>
  );
}

function AddUser({ onClose, onCreated }) {
  const toast = useToast();
  const [f, setF] = useState({ full_name: '', phone: '', email: '', role: 'teacher', udise_code: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const set = (k) => (e) => { setF((v) => ({ ...v, [k]: e.target.value })); setError(''); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/admin/users', f);
      setCreated(data.data);
      onCreated();
      if (!data.data.password) { toast.success('Account created'); onClose(); }
    } catch (err) {
      setError(errMsg(err, 'Could not create the account'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={created ? 'Account created' : 'Add a user'} onClose={onClose}>
      {created ? (
        <div className="um-modal-body">
          <p className="um-muted">{created.full_name} can sign in now with <b>{contactOf(created)}</b> and this password.</p>
          <PasswordShown password={created.password} who={created.full_name} />
          <div className="um-modal-foot"><button type="button" className="btn btn-primary" onClick={onClose}>Done</button></div>
        </div>
      ) : (
        <form className="um-modal-body" onSubmit={submit} noValidate>
          <label className="um-field"><span className="form-label">Full name</span>
            <input className="input-field" value={f.full_name} onChange={set('full_name')} maxLength={150} required />
          </label>
          <div className="um-two">
            <label className="um-field"><span className="form-label">Mobile number</span>
              <input className="input-field" type="tel" inputMode="numeric" value={f.phone} onChange={set('phone')} placeholder="10 digits" />
            </label>
            <label className="um-field"><span className="form-label">Email <small>(optional)</small></span>
              <input className="input-field" type="email" value={f.email} onChange={set('email')} />
            </label>
          </div>
          <div className="um-two">
            <label className="um-field"><span className="form-label">Role</span>
              <select className="input-field" value={f.role} onChange={set('role')}>
                {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </label>
            <label className="um-field"><span className="form-label">School UDISE <small>(optional)</small></span>
              <input className="input-field" inputMode="numeric" value={f.udise_code} onChange={set('udise_code')} />
            </label>
          </div>
          <label className="um-field"><span className="form-label">Password <small>(leave empty to make one)</small></span>
            <input className="input-field" type="text" value={f.password} onChange={set('password')} placeholder="At least 6 characters" autoComplete="off" />
          </label>
          {error && <div className="form-error">{error}</div>}
          <div className="um-modal-foot">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}><UserPlus size={15} /> {busy ? 'Creating…' : 'Create account'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function RejectDialog({ count, onClose, onReject }) {
  const [note, setNote] = useState('');
  return (
    <Modal title={count > 1 ? `Reject ${count} registrations` : 'Reject this registration'} onClose={onClose}>
      <form className="um-modal-body" onSubmit={(e) => { e.preventDefault(); onReject(note); }}>
        <p className="um-muted">They will not be able to sign in. You can approve them later if this was a mistake.</p>
        <label className="um-field"><span className="form-label">Reason <small>(optional, only admins see it)</small></span>
          <textarea className="input-field" rows={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Not a teacher, duplicate account" />
        </label>
        <div className="um-modal-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-danger-solid"><XCircle size={15} /> Reject</button>
        </div>
      </form>
    </Modal>
  );
}

/* Side panel: one account, its activity and every action */
function UserDrawer({ id, meId, onClose, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [user, setUser] = useState(null);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState('');
  const [shownPassword, setShownPassword] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const panel = useRef(null);

  const load = useCallback(() => api.get(`/admin/users/${id}`)
    .then((r) => {
      const u = r.data.data;
      setUser(u);
      setEdit({ full_name: u.full_name || '', phone: u.phone || '', email: u.email || '', role: u.role, udise_code: u.udise_code || '' });
    })
    .catch((err) => { toast.error(errMsg(err, 'Could not open this account')); onClose(); }), [id, toast, onClose]);

  useEffect(() => { setUser(null); setShownPassword(''); load(); }, [load]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !rejecting) onClose(); };
    window.addEventListener('keydown', onKey);
    panel.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, rejecting]);

  const isMe = Number(id) === Number(meId);
  const vsk = user?.source === 'vsk';

  const run = async (key, fn, done) => {
    setBusy(key);
    try {
      const out = await fn();
      if (done) toast.success(done);
      await load();
      onChanged();
      return out;
    } catch (err) {
      toast.error(errMsg(err, 'That did not work'));
      return null;
    } finally {
      setBusy('');
    }
  };

  const act = (action, note) => run(action, () => api.post(`/admin/users/${id}/${action}`, { note }), {
    approve: 'Approved. They can sign in now.',
    reject: 'Registration rejected',
    activate: 'Account activated',
    deactivate: 'Account deactivated and signed out',
  }[action]);

  const save = () => {
    const body = {};
    ['full_name', 'role', 'udise_code'].forEach((k) => { if ((edit[k] || '') !== (user[k] || '')) body[k] = edit[k]; });
    if (!vsk) ['phone', 'email'].forEach((k) => { if ((edit[k] || '') !== (user[k] || '')) body[k] = edit[k]; });
    if (!Object.keys(body).length) { toast.info('Nothing changed'); return; }
    run('save', () => api.patch(`/admin/users/${id}`, body), 'Saved');
  };

  const resetPassword = async () => {
    const ok = await confirm({
      title: 'Make a new password?',
      message: `${user.full_name} will be signed out on every device and must use the new password.`,
      confirmLabel: 'Make new password',
    });
    if (!ok) return;
    const out = await run('password', () => api.post(`/admin/users/${id}/password`, {}));
    if (out) setShownPassword(out.data.data.password);
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${user.full_name}?`,
      message: 'The account, its test attempts and practice answers are removed for good. To only stop sign-in, deactivate instead.',
      confirmLabel: 'Delete for good',
      danger: true,
    });
    if (!ok) return;
    setBusy('delete');
    try {
      await api.delete(`/admin/users/${id}`);
      toast.success('Account deleted');
      onChanged();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, 'Could not delete'));
      setBusy('');
    }
  };

  const s = user?.stats || {};
  // Rendered on <body>: the page's entrance animation would otherwise trap position: fixed
  return createPortal(
    <>
      <motion.div className="um-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.aside
        ref={panel}
        tabIndex={-1}
        className="um-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Account details"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      >
        <button type="button" className="btn btn-ghost btn-sm btn-icon um-drawer-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        {!user ? (
          <div className="um-drawer-body"><SkeletonList rows={5} height={56} /></div>
        ) : (
          <div className="um-drawer-body">
            <header className="um-d-head">
              <Avatar user={user} size={54} />
              <div>
                <h2>{user.full_name}{isMe && <span className="um-you">You</span>}</h2>
                <p>{contactOf(user)}</p>
                <div className="um-d-tags">
                  <StatusBadge status={user.status} />
                  <span className={`badge ${roleBadge(user.role)}`}>{ROLE_LABEL[user.role] || user.role}</span>
                  <span className={`um-src src-${user.source}`}>{SOURCE_LABEL[user.source]}</span>
                </div>
              </div>
            </header>

            {user.status === 'pending' && (
              <div className="um-d-pending">
                <Clock3 size={18} aria-hidden="true" />
                <div>
                  <b>Registered {timeAgo(user.created_at)} and waiting for you.</b>
                  <span>Check the name and number. Approve to let them sign in.</span>
                </div>
                <div className="um-d-pending-actions">
                  <button type="button" className="btn btn-success btn-sm" disabled={!!busy} onClick={() => act('approve')}><Check size={14} /> Approve</button>
                  <button type="button" className="btn btn-danger btn-sm" disabled={!!busy} onClick={() => setRejecting(true)}><X size={14} /> Reject</button>
                </div>
              </div>
            )}
            {user.status === 'rejected' && (
              <div className="um-d-note tone-bad">
                <XCircle size={16} aria-hidden="true" />
                <span>Rejected {user.reviewed_at ? timeAgo(user.reviewed_at) : ''}{user.reviewed_by_name ? ` by ${user.reviewed_by_name}` : ''}{user.review_note ? `: “${user.review_note}”` : '.'}</span>
              </div>
            )}

            <section className="um-d-stats">
              <div><b>{s.submitted ?? 0}</b><span>Tests done</span></div>
              <div><b>{s.avg_score != null ? `${Math.round(s.avg_score)}%` : '—'}</b><span>Average</span></div>
              <div><b>{s.best_score != null ? `${Math.round(s.best_score)}%` : '—'}</b><span>Best</span></div>
              <div><b>{s.answers ?? 0}</b><span>Practice answers</span></div>
              <div><b>{s.accuracy != null ? `${Math.round(s.accuracy)}%` : '—'}</b><span>Practice correct</span></div>
              <div><b>{user.last_login_at ? timeAgo(user.last_login_at) : 'Never'}</b><span>Last sign-in</span></div>
            </section>

            <section className="um-d-section">
              <h3>Profile</h3>
              <label className="um-field"><span className="form-label">Full name</span>
                <input className="input-field" value={edit.full_name} maxLength={150} onChange={(e) => setEdit((v) => ({ ...v, full_name: e.target.value }))} />
              </label>
              <div className="um-two">
                <label className="um-field"><span className="form-label">Mobile number</span>
                  <input className="input-field" type="tel" value={edit.phone} disabled={vsk} onChange={(e) => setEdit((v) => ({ ...v, phone: e.target.value }))} />
                </label>
                <label className="um-field"><span className="form-label">Email</span>
                  <input className="input-field" type="email" value={edit.email} disabled={vsk} onChange={(e) => setEdit((v) => ({ ...v, email: e.target.value }))} />
                </label>
              </div>
              <div className="um-two">
                <label className="um-field"><span className="form-label">Role</span>
                  <select className="input-field" value={edit.role} disabled={isMe || !ROLE_OPTIONS.includes(user.role)} onChange={(e) => setEdit((v) => ({ ...v, role: e.target.value }))}>
                    {(ROLE_OPTIONS.includes(user.role) ? ROLE_OPTIONS : [user.role, ...ROLE_OPTIONS]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r] || r}</option>)}
                  </select>
                </label>
                <label className="um-field"><span className="form-label">School UDISE</span>
                  <input className="input-field" inputMode="numeric" value={edit.udise_code} onChange={(e) => setEdit((v) => ({ ...v, udise_code: e.target.value }))} />
                </label>
              </div>
              {vsk && <p className="form-hint">A VSK account signs in with teacher code {user.sso_login || ''} and its VSK password; its mobile and email are not kept here.</p>}
              <button type="button" className="btn btn-primary btn-sm um-save" disabled={!!busy} onClick={save}><Save size={14} /> {busy === 'save' ? 'Saving…' : 'Save changes'}</button>
            </section>

            <section className="um-d-section">
              <h3>Sign-in and access</h3>
              {shownPassword && <PasswordShown password={shownPassword} who={user.full_name} />}
              <div className="um-d-actions">
                {user.status === 'rejected' && (
                  <button type="button" className="btn btn-success btn-sm" disabled={!!busy} onClick={() => act('approve')}><BadgeCheck size={14} /> Approve after all</button>
                )}
                {user.status === 'active' && !isMe && (
                  <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => act('deactivate')}><Ban size={14} /> Deactivate</button>
                )}
                {user.status === 'inactive' && (
                  <button type="button" className="btn btn-success btn-sm" disabled={!!busy} onClick={() => act('activate')}><RotateCcw size={14} /> Activate again</button>
                )}
                {!vsk && (
                  <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={resetPassword}><KeyRound size={14} /> New password</button>
                )}
                {!isMe && (
                  <button type="button" className="btn btn-danger btn-sm" disabled={!!busy} onClick={remove}><Trash2 size={14} /> Delete</button>
                )}
              </div>
              <dl className="um-d-meta">
                <div><dt>Account made</dt><dd>{formatDate(user.created_at, true)}</dd></div>
                <div><dt>How</dt><dd>{SOURCE_LABEL[user.source]}</dd></div>
                {user.reviewed_at && user.status !== 'rejected' && (
                  <div><dt>Approved</dt><dd>{formatDate(user.reviewed_at, true)}{user.reviewed_by_name ? ` by ${user.reviewed_by_name}` : user.review_note === 'Auto-approved' ? ' (automatically)' : ''}</dd></div>
                )}
              </dl>
            </section>

            <section className="um-d-section">
              <h3>Latest tests</h3>
              {user.recent_tests.length ? (
                <ul className="um-d-list">
                  {user.recent_tests.map((t) => (
                    <li key={t.id}><span>{t.title}</span><b>{t.percentage != null ? `${Math.round(t.percentage)}%` : '—'}</b><small>{timeAgo(t.submitted_at)}</small></li>
                  ))}
                </ul>
              ) : <p className="um-muted">No tests submitted yet.</p>}
            </section>

            <section className="um-d-section">
              <h3>Latest sign-ins</h3>
              {user.logins.length ? (
                <ul className="um-d-list">
                  {user.logins.map((l) => (
                    <li key={l.created_at}><span>{METHOD[l.method] || l.method}</span><b className="um-dev">{l.device}</b><small>{timeAgo(l.created_at)}</small></li>
                  ))}
                </ul>
              ) : <p className="um-muted">No sign-ins recorded yet.</p>}
            </section>
          </div>
        )}
      </motion.aside>
      <AnimatePresence>
        {rejecting && <RejectDialog count={1} onClose={() => setRejecting(false)} onReject={(note) => { setRejecting(false); act('reject', note); }} />}
      </AnimatePresence>
    </>,
    document.body,
  );
}

/* How new registrations are let in: wait for an admin, or approved straight away */
function ApprovalMode({ pending, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [mode, setMode] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/admin/settings/registration')
      .then((r) => setMode(r.data.data))
      .catch(() => setMode(false));
  }, []);

  if (mode === false) return null;
  const auto = !!mode?.auto_approve;

  const pick = async (next) => {
    if (!mode || next === auto || busy) return;
    const ok = await confirm(next ? {
      title: 'Turn on auto approve?',
      message: 'Every new registration will be approved straight away and can sign in at once, until you switch back to manual approval.',
      confirmLabel: 'Turn on auto approve',
    } : {
      title: 'Switch back to manual approval?',
      message: 'New registrations will wait on this page until you approve them. Accounts approved so far stay approved.',
      confirmLabel: 'Use manual approval',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { data } = await api.put('/admin/settings/registration', { auto_approve: next });
      setMode(data.data);
      toast.success(next ? 'Auto approve is on. New registrations can sign in at once.' : 'Manual approval is on. New registrations will wait for you.');
    } catch (err) {
      toast.error(errMsg(err, 'Could not change the approval mode'));
    } finally {
      setBusy(false);
    }
  };

  const approveWaiting = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/admin/users/approve-pending');
      const n = data.data.changed;
      toast.success(`${n} waiting ${n === 1 ? 'registration' : 'registrations'} approved`);
      onChanged();
    } catch (err) {
      toast.error(errMsg(err, 'Could not approve'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`um-mode ${auto ? 'is-auto' : ''}`} aria-busy={!mode || busy}>
      <span className="um-mode-icon" aria-hidden="true">{auto ? <Zap size={20} /> : <ShieldCheck size={20} />}</span>
      <div className="um-mode-copy">
        <b>{!mode ? 'Approval mode' : auto ? 'Auto approve is on' : 'Manual approval is on'}</b>
        <span>
          {auto
            ? 'New registrations are approved straight away and can sign in at once.'
            : 'New registrations wait here until you approve them.'}
          {mode?.updated_by_name && <> Changed {timeAgo(mode.updated_at)} by {mode.updated_by_name}.</>}
        </span>
      </div>
      <div className="um-mode-switch" role="radiogroup" aria-label="Approval mode for new registrations">
        <button type="button" role="radio" aria-checked={mode ? !auto : false} disabled={!mode || busy} className={mode && !auto ? 'is-on' : ''} onClick={() => pick(false)}>
          <ShieldCheck size={15} /> Manual
        </button>
        <button type="button" role="radio" aria-checked={auto} disabled={!mode || busy} className={auto ? 'is-on' : ''} onClick={() => pick(true)}>
          <Zap size={15} /> Auto approve
        </button>
      </div>
      {auto && pending > 0 && (
        <div className="um-mode-extra">
          <Clock3 size={15} aria-hidden="true" />
          <span>{pending} {pending === 1 ? 'registration' : 'registrations'} from before {pending === 1 ? 'is' : 'are'} still waiting.</span>
          <button type="button" className="btn btn-success btn-sm" disabled={busy} onClick={approveWaiting}>
            <Check size={14} /> Approve {pending === 1 ? 'it' : `all ${pending}`}
          </button>
        </div>
      )}
    </section>
  );
}

export default function UserManager() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'pending';
  const role = params.get('role') || 'all';
  const source = params.get('source') || 'all';
  const sort = params.get('sort') || 'newest';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const openId = params.get('user');

  const [search, setSearch] = useState(params.get('q') || '');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [rejectIds, setRejectIds] = useState(null);
  const { user: me } = useAuth();
  const meId = me?.id;

  const update = useCallback((patch) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([k, v]) => {
        if (v === null || v === undefined || v === '' || (v === 'all' && k !== 'status') || (k === 'page' && v === 1)) next.delete(k);
        else next.set(k, String(v));
      });
      return next;
    }, { replace: true });
  }, [setParams]);

  // Search waits for typing to pause
  const q = params.get('q') || '';
  useEffect(() => {
    const t = setTimeout(() => { if (search.trim() !== q) update({ q: search.trim(), page: 1 }); }, 350);
    return () => clearTimeout(t);
  }, [search, q, update]);

  const load = useCallback(() => {
    setLoading(true);
    return api.get('/admin/users', { params: { status, role, source, sort, page, q: q || undefined, limit: 25 } })
      .then((r) => setData(r.data.data))
      .catch((err) => toast.error(errMsg(err, 'Could not load users')))
      .finally(() => setLoading(false));
  }, [status, role, source, sort, page, q, toast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setSelected(new Set()); }, [status, role, source, q, page]);

  const changed = useCallback(() => { load(); usersChanged(); }, [load]);
  const closeDrawer = useCallback(() => update({ user: null }), [update]);

  const rows = data?.rows || [];
  const counts = data?.counts || {};
  const pages = Math.max(1, Math.ceil((data?.total || 0) / (data?.limit || 25)));
  const allOnPage = rows.length > 0 && rows.every((u) => selected.has(u.id));
  const toggle = (id) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(allOnPage ? new Set() : new Set(rows.map((u) => u.id)));

  const bulk = async (action, ids = [...selected], note) => {
    if (!ids.length) return;
    setBusy(true);
    try {
      const { data: res } = await api.post('/admin/users/bulk', { ids, action, note });
      const n = res.data.changed;
      const verb = { approve: 'approved', reject: 'rejected', activate: 'activated', deactivate: 'deactivated' }[action];
      toast.success(`${n} ${n === 1 ? 'account' : 'accounts'} ${verb}${res.data.skipped ? ' (your own account was skipped)' : ''}`);
      setSelected(new Set());
      changed();
    } catch (err) {
      toast.error(errMsg(err, 'That did not work'));
    } finally {
      setBusy(false);
    }
  };

  const selectedRows = rows.filter((u) => selected.has(u.id));
  const can = {
    approve: selectedRows.some((u) => u.status === 'pending' || u.status === 'rejected'),
    reject: selectedRows.some((u) => u.status === 'pending'),
    activate: selectedRows.some((u) => u.status === 'inactive'),
    deactivate: selectedRows.some((u) => u.status === 'active'),
  };

  const filtered = q || role !== 'all' || source !== 'all';

  return (
    <div className="fade-up um">
      <PageHeader
        title="Users"
        subtitle="Approve new registrations and manage every account: role, school, sign-in and password."
        actions={(
          <>
            <button type="button" className="btn btn-secondary" onClick={changed}><RefreshCw size={15} /> Refresh</button>
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={15} /> Add user</button>
          </>
        )}
      />

      <ApprovalMode pending={counts.pending || 0} onChanged={changed} />

      <div className="um-tiles" role="tablist" aria-label="Account status">
        {TILES.map((t) => {
          const n = t.id === 'all' ? counts.all : counts[t.id];
          const active = status === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`um-tile ${active ? 'is-active' : ''} ${t.id === 'pending' && n > 0 ? 'has-pending' : ''}`}
              style={{ '--tone': t.tone }}
              onClick={() => update({ status: t.id, page: 1 })}
            >
              <span className="um-tile-icon"><t.Icon size={18} /></span>
              <span className="um-tile-n">{data ? (n ?? 0).toLocaleString('en-IN') : '…'}</span>
              <span className="um-tile-label">{t.label}</span>
              <span className="um-tile-hint">{t.hint}</span>
            </button>
          );
        })}
      </div>

      {data && (
        <p className="um-mix">
          <span><ShieldCheck size={14} /> {counts.vsk ?? 0} via VSK</span>
          <span><UserPlus size={14} /> {counts.self ?? 0} self-registered</span>
          <span><Users size={14} /> {counts.admin_made ?? 0} added by admin</span>
          <span><Clock3 size={14} /> {counts.new_week ?? 0} new in the last 7 days</span>
        </p>
      )}

      <div className="um-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, mobile, email, teacher code, UDISE…" width={380} />
        <div className="um-selects">
          <select className="input-field" value={role} onChange={(e) => update({ role: e.target.value, page: 1 })} aria-label="Role">
            <option value="all">All roles</option>
            {FILTER_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
          <select className="input-field" value={source} onChange={(e) => update({ source: e.target.value, page: 1 })} aria-label="How the account was made">
            <option value="all">Any source</option>
            <option value="self">Self-registered</option>
            <option value="vsk">VSK</option>
            <option value="admin">Added by admin</option>
          </select>
          <select className="input-field" value={sort} onChange={(e) => update({ sort: e.target.value, page: 1 })} aria-label="Sort">
            {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
      </div>

      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div className="um-bulk" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <b>{selected.size} selected</b>
            <div>
              {can.approve && <button type="button" className="btn btn-success btn-sm" disabled={busy} onClick={() => bulk('approve')}><Check size={14} /> Approve</button>}
              {can.reject && <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => setRejectIds([...selected])}><X size={14} /> Reject</button>}
              {can.activate && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => bulk('activate')}><RotateCcw size={14} /> Activate</button>}
              {can.deactivate && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => bulk('deactivate')}><Ban size={14} /> Deactivate</button>}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set())}>Clear</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {loading && !data ? (
        <SkeletonList rows={6} height={60} />
      ) : rows.length === 0 ? (
        <div className="data-table-wrap">
          <EmptyState
            icon={status === 'pending' && !filtered ? CheckCircle2 : Users}
            title={status === 'pending' && !filtered ? 'No one is waiting' : 'No accounts found'}
            message={status === 'pending' && !filtered
              ? 'When a teacher without a VSK login registers, they show up here for approval.'
              : 'Try another search or filter.'}
          />
        </div>
      ) : (
        <div className="data-table-wrap um-table-wrap" style={{ opacity: loading ? 0.6 : 1 }}>
          <table className="data-table um-table">
            <thead>
              <tr>
                <th className="um-check"><input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all on this page" /></th>
                <th>User</th>
                <th className="um-hide-sm">Role</th>
                <th className="um-hide-md">How</th>
                <th className="um-hide-md">School</th>
                <th className="um-hide-sm">Status</th>
                <th className="um-num um-hide-sm">Tests</th>
                <th className="um-hide-sm">{status === 'pending' ? 'Registered' : 'Last sign-in'}</th>
                <th className="um-act"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className={selected.has(u.id) ? 'is-selected' : ''}>
                  <td className="um-check"><input type="checkbox" checked={selected.has(u.id)} onChange={() => toggle(u.id)} aria-label={`Select ${u.full_name}`} /></td>
                  <td>
                    <button type="button" className="um-who" onClick={() => update({ user: u.id })}>
                      <Avatar user={u} />
                      <span>
                        <b>{u.full_name}</b>
                        <small>{u.phone ? <Phone size={11} /> : u.email ? <Mail size={11} /> : <KeyRound size={11} />} {contactOf(u)}</small>
                        {status === 'all' && <span className="um-only-sm"><StatusBadge status={u.status} /></span>}
                      </span>
                    </button>
                  </td>
                  <td className="um-hide-sm"><span className={`badge ${roleBadge(u.role)}`}>{ROLE_LABEL[u.role] || u.role}</span></td>
                  <td className="um-hide-md"><span className={`um-src src-${u.source}`}>{SOURCE_LABEL[u.source]}</span></td>
                  <td className="um-hide-md um-dim">{u.udise_code ? <><School size={12} /> {u.udise_code}</> : '—'}</td>
                  <td className="um-hide-sm"><StatusBadge status={u.status} /></td>
                  <td className="um-num um-hide-sm">{u.tests ? <>{u.tests}<small> · {Math.round(u.avg_score ?? 0)}%</small></> : <span className="um-dim">0</span>}</td>
                  <td className="um-hide-sm um-dim" title={formatDate(status === 'pending' ? u.created_at : u.last_login_at, true)}>
                    {status === 'pending' ? timeAgo(u.created_at) : (u.last_login_at ? timeAgo(u.last_login_at) : 'Never')}
                  </td>
                  <td className="um-act">
                    {u.status === 'pending' ? (
                      <span className="um-quick">
                        <button type="button" className="btn btn-success btn-sm" disabled={busy} onClick={() => bulk('approve', [u.id])} aria-label={`Approve ${u.full_name}`}><Check size={14} /> <span className="um-hide-sm">Approve</span></button>
                        <button type="button" className="btn btn-danger btn-sm btn-icon" disabled={busy} onClick={() => setRejectIds([u.id])} aria-label={`Reject ${u.full_name}`} title="Reject"><X size={14} /></button>
                      </span>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-sm um-manage" onClick={() => update({ user: u.id })}>Manage</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <footer className="um-pager">
            <span>{((page - 1) * (data.limit || 25)) + 1}–{Math.min(page * (data.limit || 25), data.total)} of {data.total.toLocaleString('en-IN')}</span>
            <div>
              <button type="button" className="btn btn-secondary btn-sm btn-icon" disabled={page <= 1} onClick={() => update({ page: page - 1 })} aria-label="Previous page"><ChevronLeft size={15} /></button>
              <span>Page {page} of {pages}</span>
              <button type="button" className="btn btn-secondary btn-sm btn-icon" disabled={page >= pages} onClick={() => update({ page: page + 1 })} aria-label="Next page"><ChevronRight size={15} /></button>
            </div>
          </footer>
        </div>
      )}

      <AnimatePresence>
        {openId && <UserDrawer key={openId} id={openId} meId={meId} onClose={closeDrawer} onChanged={changed} />}
      </AnimatePresence>
      <AnimatePresence>
        {adding && <AddUser onClose={() => setAdding(false)} onCreated={changed} />}
      </AnimatePresence>
      <AnimatePresence>
        {rejectIds && (
          <RejectDialog
            count={rejectIds.length}
            onClose={() => setRejectIds(null)}
            onReject={(note) => { const ids = rejectIds; setRejectIds(null); bulk('reject', ids, note); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
