import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, ClipboardList, Clock, Globe, EyeOff, ShieldCheck } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, EmptyState, SkeletonList, SearchInput } from '../ui/Layout';
import { formatDate } from '../../utils/format';
import { useToast, useConfirm } from '../ui/Feedback';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Published' },
  { id: 'draft', label: 'Drafts' },
  { id: 'exam', label: 'Exam Centre' },
];

export default function ManageTests() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const loadTests = useCallback(() => {
    return api.get('/admin/tests')
      .then((r) => setTests(r.data.data || []))
      .catch((err) => toast.error(err.response?.data?.message || 'Failed to load tests'))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    loadTests();
  }, [loadTests]);

  const handleTogglePublish = async (t) => {
    setBusyId(t.id);
    try {
      await api.put(`/admin/tests/${t.id}/publish`, { publish: !t.is_published });
      toast.success(t.is_published ? `"${t.title}" moved to drafts` : `"${t.title}" is now live for ${t.target_role === 'both' ? 'students & teachers' : `${t.target_role}s`}`);
      await loadTests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  };

  // An exam is taken by teachers in the Exam Centre: full screen, with warnings, once per person
  const handleToggleExam = async (t) => {
    const toExam = !t.is_exam;
    if (toExam) {
      const ok = await confirm({
        title: 'Move this test to the Exam Centre?',
        message: `Teachers will take "${t.title}" in strict exam mode: full screen, only once, and the paper submits itself after 3 warnings for leaving the exam. It leaves the practice test list.${t.attempt_count ? ` ${t.attempt_count} attempt(s) already made on it stay, and those teachers cannot take it again.` : ''}`,
        confirmLabel: 'Move to Exam Centre',
      });
      if (!ok) return;
    }
    setBusyId(t.id);
    try {
      await api.put(`/admin/tests/${t.id}/exam`, { is_exam: toExam });
      toast.success(toExam ? `"${t.title}" is now an exam` : `"${t.title}" is a practice test again`);
      await loadTests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (t) => {
    const ok = await confirm({
      title: 'Delete this test?',
      message: `"${t.title}" and all attempts made on it will be permanently removed. Questions stay in the bank.`,
      confirmLabel: 'Delete test',
      danger: true,
    });
    if (!ok) return;
    setBusyId(t.id);
    try {
      await api.delete(`/admin/tests/${t.id}`);
      toast.success('Test deleted');
      await loadTests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  const q = search.toLowerCase();
  const filtered = tests.filter((t) => {
    if (filter === 'published' && !t.is_published) return false;
    if (filter === 'draft' && t.is_published) return false;
    if (filter === 'exam' && !t.is_exam) return false;
    return t.title?.toLowerCase().includes(q) || t.subject_name?.toLowerCase().includes(q);
  });

  const counts = {
    all: tests.length,
    published: tests.filter((t) => t.is_published).length,
    draft: tests.filter((t) => !t.is_published).length,
    exam: tests.filter((t) => t.is_exam).length,
  };

  return (
    <div className="fade-up">
      <PageHeader
        title="Practice Tests"
        subtitle="Create, publish and manage mock tests for students and teachers."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => navigate('/admin/tests/create')}>
            <Plus size={15} /> New Test
          </button>
        }
      />

      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div className="filter-chips" style={{ marginBottom: 0 }}>
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-chip ${filter === f.id ? 'active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label} <span className="text-dim" style={{ fontWeight: 500 }}>{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <SearchInput value={search} onChange={setSearch} placeholder="Search tests…" />
      </div>

      <div className="data-table-wrap">
        {loading ? (
          <div style={{ padding: 16 }}><SkeletonList rows={5} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={tests.length === 0 ? 'No practice tests yet' : 'No matching tests'}
            message={
              tests.length === 0
                ? 'Turn an imported exam paper into a mock test in one click.'
                : 'Try a different search or filter.'
            }
            action={
              tests.length === 0 && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/admin/tests/create')}>
                  <Plus size={14} /> Create first test
                </button>
              )
            }
          />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Test</th>
                <th>Audience</th>
                <th>Questions</th>
                <th>Duration</th>
                <th>Status</th>
                <th className="cell-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td style={{ maxWidth: 380 }}>
                    <div className="cell-title truncate" title={t.title}>{t.title}</div>
                    <span className="cell-sub">
                      {t.subject_name || 'Mixed subjects'} · Created {formatDate(t.created_at)}
                    </span>
                  </td>
                  <td>
                    <span className="badge badge-muted" style={{ textTransform: 'capitalize' }}>
                      {t.target_role === 'both' ? 'Students & teachers' : `${t.target_role}s`}
                    </span>
                    {t.is_exam && (
                      <span className="badge badge-warning" style={{ marginLeft: 6 }} title="Teachers take it in the Exam Centre">
                        <ShieldCheck size={11} /> Exam
                      </span>
                    )}
                  </td>
                  <td className="fw-600">{t.question_count || 0}</td>
                  <td className="cell-muted">
                    <span className="flex items-center gap-1"><Clock size={13} /> {t.duration_mins} min</span>
                  </td>
                  <td>
                    <span className={`badge badge-dot ${t.is_published ? 'badge-success' : 'badge-muted'}`}>
                      {t.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="cell-right">
                    <div className="cell-actions">
                      <button
                        type="button"
                        className={`btn btn-sm ${t.is_published ? 'btn-secondary' : 'btn-primary'}`}
                        onClick={() => handleTogglePublish(t)}
                        disabled={busyId === t.id}
                      >
                        {t.is_published ? <EyeOff size={13} /> : <Globe size={13} />}
                        {t.is_published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${t.is_exam ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => handleToggleExam(t)}
                        disabled={busyId === t.id}
                        aria-pressed={Boolean(t.is_exam)}
                        title={t.is_exam ? 'Move back to practice tests' : 'Teachers take it as a strict exam'}
                      >
                        <ShieldCheck size={13} />
                        {t.is_exam ? 'Exam: on' : 'Make exam'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm btn-icon"
                        onClick={() => handleDelete(t)}
                        disabled={busyId === t.id}
                        title="Delete test"
                        aria-label={`Delete ${t.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
