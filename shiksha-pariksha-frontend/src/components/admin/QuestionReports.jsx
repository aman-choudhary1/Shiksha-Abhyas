import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check, CheckCircle2, ChevronDown, Flag, MessageSquareWarning, RefreshCw, Save, Users, XCircle,
} from 'lucide-react';
import api from '../../services/api';
import KpiCard from '../common/KpiCard';
import { PageHeader, EmptyState, SkeletonList, SearchInput } from '../ui/Layout';
import { useToast, useConfirm } from '../ui/Feedback';
import { formatDate, timeAgo } from '../../utils/format';
import { issueLabel } from '../common/exam/ReportQuestion';
import './QuestionReports.css';

const TABS = [
  { id: 'open', label: 'Open' },
  { id: 'fixed', label: 'Fixed' },
  { id: 'rejected', label: 'No change' },
  { id: 'all', label: 'All' },
];

const reportsChanged = () => window.dispatchEvent(new Event('sp:reports-changed'));

export default function QuestionReports() {
  const toast = useToast();
  const [status, setStatus] = useState('open');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ questions: [], pagination: { total: 0, limit: 20 } });
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    setLoading(true);
    return Promise.all([
      api.get('/admin/question-reports', { params: { status, search: query || undefined, page } }),
      api.get('/admin/question-reports/summary'),
    ])
      .then(([list, sum]) => { setData(list.data.data); setSummary(sum.data.data); })
      .catch((err) => toast.error(err.response?.data?.message || 'Could not load reports'))
      .finally(() => setLoading(false));
  }, [status, query, page, toast]);

  useEffect(() => { load(); }, [load]);

  const onResolved = () => { load(); reportsChanged(); };
  const pages = Math.max(1, Math.ceil((data.pagination.total || 0) / (data.pagination.limit || 20)));

  return (
    <div className="fade-up">
      <PageHeader
        title="Reported Questions"
        subtitle="Mistakes reported by students and teachers. Correct the question or the answer key; scores of past attempts are recalculated automatically."
        actions={<button type="button" className="btn btn-secondary" onClick={load}><RefreshCw size={15} /> Refresh</button>}
      />

      <div className="stats-grid mb-6">
        <KpiCard icon={Flag} label="Open reports" value={summary?.open_reports ?? 0} sub="Waiting for review" accent="#E11D48" index={0} loading={!summary} />
        <KpiCard icon={MessageSquareWarning} label="Questions reported" value={summary?.open_questions ?? 0} sub="With open reports" accent="#D97706" index={1} loading={!summary} />
        <KpiCard icon={CheckCircle2} label="Fixed" value={summary?.fixed ?? 0} sub="Reports closed with a fix" accent="#059669" index={2} loading={!summary} />
        <KpiCard icon={XCircle} label="No change" value={summary?.rejected ?? 0} sub="Checked, question was right" accent="#64748B" index={3} loading={!summary} />
      </div>

      <div className="qr-toolbar">
        <div className="filter-chips" style={{ marginBottom: 0 }}>
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`filter-chip ${status === t.id ? 'active' : ''}`} onClick={() => { setStatus(t.id); setPage(1); }}>
              {t.label}
            </button>
          ))}
        </div>
        <SearchInput value={search} onChange={setSearch} placeholder="Search question or comment…" width={300} />
      </div>

      {loading && !data.questions.length ? (
        <SkeletonList rows={3} height={160} />
      ) : data.questions.length === 0 ? (
        <div className="data-table-wrap">
          <EmptyState
            icon={CheckCircle2}
            title={status === 'open' ? 'No open reports' : 'Nothing here'}
            message={status === 'open' ? 'When learners report a mistake in a question, it shows up here.' : 'No reports match this filter.'}
          />
        </div>
      ) : (
        <div className="qr-list" style={{ opacity: loading ? 0.6 : 1 }}>
          {data.questions.map((g) => <ReportGroup key={g.question.id} group={g} onResolved={onResolved} />)}
        </div>
      )}

      {pages > 1 && (
        <div className="qr-pages">
          <button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button type="button" className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

function ReportGroup({ group, onResolved }) {
  const { question: q, reports, suggested, usage } = group;
  const [editing, setEditing] = useState(false);
  const open = reports.some((r) => r.status === 'open');
  const correct = q.options?.find((o) => o.is_correct)?.key;
  const accuracy = usage.answered ? Math.round((usage.correct / usage.answered) * 100) : null;
  const paper = [q.exam_name, q.exam_year, q.exam_shift].filter(Boolean).join(' · ');

  return (
    <article className={`qr-card ${open ? 'is-open' : ''}`}>
      <header className="qr-head">
        <div className="qr-tags">
          <span className="badge badge-danger"><Flag size={12} /> {group.report_count} report{group.report_count > 1 ? 's' : ''}</span>
          {paper && <span className="qr-paper">{paper}{q.question_number ? ` · Q${q.question_number}` : ''}</span>}
          {(q.subject_name || q.topic) && <span className="qr-sub">{[q.subject_name, q.topic].filter(Boolean).join(' · ')}</span>}
        </div>
        <div className="qr-usage">
          {accuracy !== null && (
            <span title="How learners answered this question in tests">
              <Users size={13} /> {usage.answered} answered · {accuracy}% matched the key
            </span>
          )}
          <span>{timeAgo(group.last_reported)}</span>
        </div>
      </header>

      <div className="qr-question">
        {q.question_text_en && <p>{q.question_text_en}</p>}
        {q.question_text_hi && <p className="hindi">{q.question_text_hi}</p>}
      </div>

      <ul className="qr-options">
        {q.options?.map((o) => (
          <li key={o.key} className={o.is_correct ? 'is-correct' : ''}>
            <b>{o.key}</b>
            <div>
              {o.text_en && <span>{o.text_en}</span>}
              {o.text_hi && <span className="hindi">{o.text_hi}</span>}
            </div>
            <span className="qr-option-tags">
              {o.is_correct && <em className="is-key"><Check size={12} /> Answer key</em>}
              {suggested[o.key] > 0 && <em className="is-suggested">{suggested[o.key]} say correct</em>}
            </span>
          </li>
        ))}
      </ul>

      {(q.explanation_en || q.explanation_hi) && (
        <div className="qr-expl"><strong>Explanation:</strong> {q.explanation_en} {q.explanation_hi && <span className="hindi">{q.explanation_hi}</span>}</div>
      )}

      <details className="qr-reports" open={reports.length <= 3}>
        <summary>What learners said ({reports.length}) <ChevronDown size={14} /></summary>
        <ul>
          {reports.map((r) => (
            <li key={r.id}>
              <div className="qr-report-top">
                <strong>{r.reporter}</strong>
                <span className="text-dim">{r.reporter_role}</span>
                <span className="badge badge-muted">{issueLabel(r.issue_type)}</span>
                {r.suggested_key && <span className="badge badge-success">Says {r.suggested_key}</span>}
                {r.status !== 'open' && <span className={`badge ${r.status === 'fixed' ? 'badge-success' : 'badge-muted'}`}>{r.status === 'fixed' ? 'Fixed' : 'No change'}</span>}
                <span className="qr-when" title={formatDate(r.updated_at, true)}>{timeAgo(r.updated_at)}</span>
              </div>
              {r.comment && <p className="qr-comment">“{r.comment}”</p>}
              {r.test_title && <p className="qr-test">From test: {r.test_title}</p>}
              {r.admin_note && <p className="qr-test">Admin note: {r.admin_note}</p>}
            </li>
          ))}
        </ul>
      </details>

      {open && (
        <div className="qr-actions">
          {!editing && (
            <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}>
              <Save size={15} /> Review &amp; fix
            </button>
          )}
        </div>
      )}

      <AnimatePresence initial={false}>
        {editing && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
            <FixForm question={q} currentKey={correct} suggested={suggested} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); onResolved(); }} />
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

function FixForm({ question: q, currentKey, suggested, onCancel, onDone }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [key, setKey] = useState(currentKey || '');
  const [text, setText] = useState({
    question_text_en: q.question_text_en || '',
    question_text_hi: q.question_text_hi || '',
    explanation_en: q.explanation_en || '',
    explanation_hi: q.explanation_hi || '',
  });
  const [options, setOptions] = useState(() => (q.options || []).map((o) => ({ key: o.key, text_en: o.text_en || '', text_hi: o.text_hi || '' })));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const keyChanged = key && key !== currentKey;

  const setOpt = (k, field, value) => setOptions((list) => list.map((o) => (o.key === k ? { ...o, [field]: value } : o)));

  const save = async (action) => {
    const body = { action, note: note.trim() || undefined };
    if (action === 'fix') {
      const changedText = Object.entries(text).filter(([f, v]) => v.trim() !== (q[f] || '').trim());
      changedText.forEach(([f, v]) => { body[f] = v; });
      const changedOptions = options.filter((o) => {
        const was = q.options.find((x) => x.key === o.key) || {};
        return o.text_en.trim() !== (was.text_en || '').trim() || o.text_hi.trim() !== (was.text_hi || '').trim();
      });
      if (changedOptions.length) body.options = changedOptions;
      if (keyChanged) body.correct_key = key;

      const changed = changedText.length > 0 || changedOptions.length > 0 || keyChanged;
      if (!changed) {
        const ok = await confirm({
          title: 'Nothing was changed',
          message: 'Close the reports as fixed anyway? Use this when the question was already corrected another way.',
          confirmLabel: 'Close as fixed',
        });
        if (!ok) return;
      }
      if (keyChanged) {
        const ok = await confirm({
          title: `Change the answer from ${currentKey || '—'} to ${key}?`,
          message: 'Every past test attempt and practice answer for this question will be re-checked and the scores recalculated.',
          confirmLabel: 'Change answer & recalculate',
        });
        if (!ok) return;
      }
    } else {
      const ok = await confirm({
        title: 'Close without changes?',
        message: 'The learners will see that the question was checked and found correct. Add a note to explain why.',
        confirmLabel: 'Close reports',
      });
      if (!ok) return;
    }

    setSaving(true);
    try {
      const res = await api.post(`/admin/question-reports/${q.id}/resolve`, body);
      const d = res.data.data;
      toast.success(d.answer_changed
        ? `Answer changed. ${d.rescored_attempts} attempt(s) re-scored, ${d.closed_reports} report(s) closed.`
        : `${d.closed_reports} report(s) closed.`);
      onDone();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const suggestion = Object.entries(suggested).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="qr-form">
      <h3>Correct the question</h3>

      <div className="qr-field">
        <span className="qr-label">Correct answer</span>
        <div className="report-keys qr-keys">
          {options.map((o) => (
            <button type="button" key={o.key} className={key === o.key ? 'is-on' : ''} aria-pressed={key === o.key} onClick={() => setKey(o.key)}>
              {o.key}
            </button>
          ))}
        </div>
        {suggestion && suggestion[0] !== currentKey && (
          <p className="qr-hint">{suggestion[1]} learner(s) suggest <b>{suggestion[0]}</b>. Current key is <b>{currentKey || '—'}</b>.</p>
        )}
        {keyChanged && <p className="qr-warn">Scores of past attempts will be recalculated with answer {key}.</p>}
      </div>

      <div className="qr-two">
        <label className="qr-field"><span className="qr-label">Question (English)</span>
          <textarea className="input-field" rows={3} value={text.question_text_en} onChange={(e) => setText({ ...text, question_text_en: e.target.value })} />
        </label>
        <label className="qr-field"><span className="qr-label">Question (Hindi)</span>
          <textarea className="input-field hindi" rows={3} value={text.question_text_hi} onChange={(e) => setText({ ...text, question_text_hi: e.target.value })} />
        </label>
      </div>

      {options.map((o) => (
        <div key={o.key} className="qr-two qr-opt">
          <label className="qr-field"><span className="qr-label">Option {o.key} (English)</span>
            <input className="input-field" value={o.text_en} onChange={(e) => setOpt(o.key, 'text_en', e.target.value)} />
          </label>
          <label className="qr-field"><span className="qr-label">Option {o.key} (Hindi)</span>
            <input className="input-field hindi" value={o.text_hi} onChange={(e) => setOpt(o.key, 'text_hi', e.target.value)} />
          </label>
        </div>
      ))}

      <div className="qr-two">
        <label className="qr-field"><span className="qr-label">Explanation (English)</span>
          <textarea className="input-field" rows={2} value={text.explanation_en} onChange={(e) => setText({ ...text, explanation_en: e.target.value })} />
        </label>
        <label className="qr-field"><span className="qr-label">Explanation (Hindi)</span>
          <textarea className="input-field hindi" rows={2} value={text.explanation_hi} onChange={(e) => setText({ ...text, explanation_hi: e.target.value })} />
        </label>
      </div>

      <label className="qr-field"><span className="qr-label">Note for the learners (optional)</span>
        <input className="input-field" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Answer corrected as per the official answer key" />
      </label>

      <div className="qr-form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="button" className="btn btn-secondary" onClick={() => save('reject')} disabled={saving}>
          <XCircle size={15} /> No change needed
        </button>
        <button type="button" className="btn btn-primary" onClick={() => save('fix')} disabled={saving}>
          <Save size={15} /> {saving ? 'Saving…' : 'Save fix & close reports'}
        </button>
      </div>
    </div>
  );
}
