import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, FileText, Layers, Lock, Trash2, UploadCloud, ClipboardList, Download, X } from 'lucide-react';
import api from '../../services/api';
import KpiCard from '../common/KpiCard';
import { PageHeader, EmptyState, SkeletonList, SearchInput } from '../ui/Layout';
import { useToast, useConfirm } from '../ui/Feedback';
import { formatDate } from '../../utils/format';
import TopicsPanel from './TopicsPanel';
import { openQuestionReport } from '../../utils/questionReport';

export default function QuestionBank() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [showPdf, setShowPdf] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(null);
  const [pdf, setPdf] = useState({ exam: '', subject: '', lang: 'both', explanations: true, answerKey: true });
  const [subjects, setSubjects] = useState([]);

  const load = useCallback(() => {
    return api.get('/admin/question-bank')
      .then((r) => setPapers(r.data.data || []))
      .catch(() => toast.error('Failed to load question bank'))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // Subjects for the chosen paper (or the whole bank)
  useEffect(() => {
    if (!showPdf) return;
    api.get('/admin/subjects', { params: pdf.exam ? { exam_id: pdf.exam } : {} })
      .then((r) => setSubjects((r.data.data || []).filter((x) => x.question_count > 0)))
      .catch(() => setSubjects([]));
  }, [showPdf, pdf.exam]);

  const downloadPdf = async (opts, busyKey) => {
    const paper = papers.find((p) => String(p.id) === String(opts.exam));
    const subject = subjects.find((x) => String(x.id) === String(opts.subject));
    setPdfBusy(busyKey);
    try {
      await openQuestionReport(
        async () => (await api.get('/admin/question-bank/report', {
          params: { exam_id: opts.exam || undefined, subject_id: opts.subject || undefined },
          timeout: 120000,
        })).data.data.questions,
        {
          paperLabel: paper ? paper.label : 'All papers',
          subjectLabel: subject ? subject.name : 'All subjects',
          lang: opts.lang || 'both',
          explanations: opts.explanations !== false,
          answerKey: opts.answerKey !== false,
        },
      );
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Could not prepare the PDF');
    } finally {
      setPdfBusy(null);
    }
  };

  const setOpt = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setPdf((o) => ({ ...o, [k]: v, ...(k === 'exam' ? { subject: '' } : {}) }));
  };
  const pdfCount = pdf.subject
    ? subjects.find((x) => String(x.id) === String(pdf.subject))?.question_count
    : pdf.exam ? papers.find((p) => String(p.id) === String(pdf.exam))?.question_count : null;

  const handleDelete = async (p) => {
    if (p.test_count > 0) {
      toast.warning(`"${p.label}" is used in ${p.test_count} practice test(s). Delete those tests first.`);
      return;
    }
    const ok = await confirm({
      title: 'Delete this paper?',
      message: `This permanently deletes ${p.question_count} question(s) of "${p.label}" with their options. It cannot be undone. You can import the updated Excel afterwards.`,
      confirmLabel: `Delete ${p.question_count} questions`,
      requireText: p.name,
      danger: true,
    });
    if (!ok) return;

    setDeletingId(p.id);
    try {
      const r = await api.delete(`/admin/exams/${p.id}`);
      toast.success(r.data.message || 'Paper deleted');
      setPapers((list) => list.filter((x) => x.id !== p.id));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
      load();
    } finally {
      setDeletingId(null);
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = q ? papers.filter((p) => p.label.toLowerCase().includes(q)) : papers;
  const totalQuestions = papers.reduce((s, p) => s + p.question_count, 0);
  const lockedCount = papers.filter((p) => p.test_count > 0).length;

  return (
    <div className="fade-up">
      <PageHeader
        title="Question Bank"
        subtitle="All imported exam papers. Delete an old paper here, then import its updated Excel."
        actions={
          <>
            <SearchInput value={search} onChange={setSearch} placeholder="Search papers…" width={220} />
            <button type="button" className="btn btn-secondary" onClick={() => setShowPdf((v) => !v)} disabled={!papers.length} aria-expanded={showPdf}>
              <Download size={15} /> Download PDF
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/admin/import')}>
              <UploadCloud size={15} /> Import Excel
            </button>
          </>
        }
      />

      <div className="stats-grid stats-grid-3 mb-6">
        <KpiCard icon={Layers} label="Exam papers" value={papers.length} sub="In the question bank" accent="#5F63EA" index={0} loading={loading} />
        <KpiCard icon={FileText} label="Total questions" value={totalQuestions} sub="Across all papers" accent="#059669" index={1} loading={loading} />
        <KpiCard
          icon={Lock}
          label="Used in tests"
          value={lockedCount}
          sub={lockedCount ? 'Locked from deletion' : 'All papers can be deleted'}
          accent="#D97706"
          index={2}
          loading={loading}
        />
      </div>

      {showPdf && (
        <div className="card qb-pdf mb-6">
          <div className="qb-pdf-head">
            <div>
              <h3>Download questions as PDF</h3>
              <p className="text-xs text-dim">Every question with its options and the correct answer. A new tab opens; choose “Save as PDF” in the print window.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPdf(false)} aria-label="Close"><X size={15} /></button>
          </div>
          <div className="qb-pdf-grid">
            <label><span className="form-label">Exam paper</span>
              <select className="input-field" value={pdf.exam} onChange={setOpt('exam')}>
                <option value="">All papers ({totalQuestions} questions)</option>
                {papers.map((p) => <option key={p.id} value={p.id}>{p.label} ({p.question_count})</option>)}
              </select>
            </label>
            <label><span className="form-label">Subject</span>
              <select className="input-field" value={pdf.subject} onChange={setOpt('subject')}>
                <option value="">All subjects</option>
                {subjects.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.question_count})</option>)}
              </select>
            </label>
            <label><span className="form-label">Language</span>
              <select className="input-field" value={pdf.lang} onChange={setOpt('lang')}>
                <option value="both">Hindi + English</option>
                <option value="hi">हिंदी only</option>
                <option value="en">English only</option>
              </select>
            </label>
          </div>
          <div className="qb-pdf-foot">
            <label className="qb-check"><input type="checkbox" checked={pdf.explanations} onChange={setOpt('explanations')} /> Explanations</label>
            <label className="qb-check"><input type="checkbox" checked={pdf.answerKey} onChange={setOpt('answerKey')} /> Answer key at the end</label>
            <span className="text-xs text-dim" style={{ marginLeft: 'auto' }}>
              {(pdfCount ?? totalQuestions) > 1500 ? 'Large file: the print window may take a minute to open.' : ''}
            </span>
            <button type="button" className="btn btn-primary" onClick={() => downloadPdf(pdf, 'panel')} disabled={pdfBusy === 'panel'}>
              <Download size={15} /> {pdfBusy === 'panel' ? 'Preparing…' : `Download PDF${pdfCount != null ? ` (${pdfCount})` : ''}`}
            </button>
          </div>
        </div>
      )}

      {!loading && papers.length > 0 && <TopicsPanel />}

      <div className="data-table-wrap">
        {loading ? (
          <div style={{ padding: 16 }}><SkeletonList rows={6} /></div>
        ) : papers.length === 0 ? (
          <EmptyState
            icon={Database}
            title="Question bank is empty"
            message="Import an Excel file to add exam papers."
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('/admin/import')}>
                <UploadCloud size={15} /> Import Excel
              </button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState compact icon={Database} title="No matching papers" message="Try a different search." />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Exam paper</th>
                <th>Year</th>
                <th>Shift / Session</th>
                <th className="cell-right">Questions</th>
                <th className="cell-right">Subjects</th>
                <th>Status</th>
                <th>Added</th>
                <th className="cell-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const locked = p.test_count > 0;
                return (
                  <tr key={p.id}>
                    <td style={{ maxWidth: 280 }}>
                      <span className="cell-title truncate" style={{ display: 'block' }} title={p.name}>{p.name}</span>
                    </td>
                    <td className="cell-muted">{p.year || '—'}</td>
                    <td className="cell-muted" style={{ maxWidth: 200 }}>
                      <span className="truncate" style={{ display: 'block' }} title={p.shift || ''}>{p.shift || '—'}</span>
                    </td>
                    <td className="cell-right fw-600">{p.question_count}</td>
                    <td className="cell-right cell-muted">{p.subject_count}</td>
                    <td>
                      {locked ? (
                        <span className="badge badge-warning" title="Questions from this paper are in practice tests">
                          <ClipboardList size={12} /> In {p.test_count} test{p.test_count > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="badge badge-muted">Not used</span>
                      )}
                    </td>
                    <td className="cell-muted">{formatDate(p.created_at)}</td>
                    <td className="cell-right" style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => downloadPdf({ exam: p.id }, p.id)}
                        disabled={pdfBusy === p.id || !p.question_count}
                        title="Questions, options and correct answers as PDF"
                        aria-label={`Download PDF of ${p.label}`}
                      >
                        <Download size={13} /> {pdfBusy === p.id ? 'Preparing…' : 'PDF'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-danger"
                        onClick={() => handleDelete(p)}
                        disabled={deletingId === p.id}
                        title={locked ? 'Used in practice tests — delete those tests first' : 'Delete this paper'}
                        aria-label={`Delete ${p.label}`}
                        style={locked ? { opacity: 0.5 } : undefined}
                      >
                        {locked ? <Lock size={13} /> : <Trash2 size={13} />}
                        {deletingId === p.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>


      {lockedCount > 0 && (
        <p className="text-xs text-dim" style={{ marginTop: 10 }}>
          Papers used in practice tests are locked so student results stay intact. Delete those tests from Practice Tests first.
        </p>
      )}
    </div>
  );
}
