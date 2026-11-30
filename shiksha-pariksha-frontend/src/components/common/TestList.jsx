import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Target, CheckCircle2, Play, RotateCcw, ClipboardList, HelpCircle } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, EmptyState, SkeletonList, SearchInput } from '../ui/Layout';
import { useToast } from '../ui/Feedback';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Not started' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'submitted', label: 'Completed' },
];

const matchesStatus = (t, f) => {
  if (f === 'all') return true;
  if (f === 'pending') return !t.my_status || t.my_status === 'not_started';
  return t.my_status === f;
};

export default function TestList({ role = 'student' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    let active = true;
    api.get(`/${role}/tests`)
      .then((res) => { if (active) setTests(res.data.data?.tests || []); })
      .catch((err) => { if (active) toast.error(err.response?.data?.message || 'Failed to load tests'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role, toast]);

  const q = search.toLowerCase();
  const filtered = tests.filter(
    (t) => matchesStatus(t, statusFilter)
      && (t.title?.toLowerCase().includes(q) || t.subject_name?.toLowerCase().includes(q))
  );

  return (
    <div className="fade-up">
      <PageHeader
        title="Practice Tests"
        subtitle="Choose a test and attempt it under timed exam conditions. Your progress is saved as you go."
      />

      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div className="filter-chips" style={{ marginBottom: 0 }}>
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-chip ${statusFilter === f.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(f.id)}
            >
              {f.label}{' '}
              <span className="text-dim" style={{ fontWeight: 500 }}>
                {tests.filter((t) => matchesStatus(t, f.id)).length}
              </span>
            </button>
          ))}
        </div>
        <SearchInput value={search} onChange={setSearch} placeholder="Search tests…" />
      </div>

      {loading ? (
        <div className="card-grid">
          {[0, 1, 2].map((i) => <div key={i} className="item-card"><SkeletonList rows={3} height={22} /></div>)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ClipboardList}
            title={tests.length === 0 ? 'No tests published yet' : 'No matching tests'}
            message={
              tests.length === 0
                ? 'New mock tests will appear here as soon as they are published.'
                : 'Try another filter or search term.'
            }
          />
        </div>
      ) : (
        <div className="card-grid">
          {filtered.map((t) => {
            const isCompleted = t.my_status === 'submitted';
            const isInProgress = t.my_status === 'in_progress';
            const qCount = t.question_count;
            return (
              <article key={t.id} className="item-card">
                <div className="flex items-center justify-between gap-2">
                  <span className="badge badge-muted truncate" style={{ maxWidth: '65%' }}>{t.subject_name || 'Mixed subjects'}</span>
                  {isCompleted && <span className="badge badge-success"><CheckCircle2 size={11} /> Completed</span>}
                  {isInProgress && <span className="badge badge-warning">In progress</span>}
                  {!isCompleted && !isInProgress && t.class_level && <span className="badge badge-muted">Class {t.class_level}</span>}
                </div>

                <div>
                  <h3 className="item-card-title">{t.title}</h3>
                  {t.description && <p className="item-card-desc" style={{ marginTop: 4 }}>{t.description}</p>}
                </div>

                <div className="item-meta">
                  <span><Clock size={13} /> {t.duration_mins} min</span>
                  {qCount ? <span><HelpCircle size={13} /> {qCount} questions</span> : null}
                  <span><Target size={13} /> {t.total_marks || 0} marks</span>
                </div>

                <div className="item-card-foot">
                  {isCompleted ? (
                    <>
                      <span className="fw-600 text-sm" style={{ color: parseFloat(t.percentage) >= 50 ? 'var(--clr-success)' : 'var(--clr-warning)' }}>
                        {t.score}/{t.total_marks} · {t.percentage}%
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => navigate(`/${role}/tests/${t.id}/take`)}
                      >
                        <RotateCcw size={13} /> Retake
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm w-full"
                      onClick={() => navigate(`/${role}/tests/${t.id}/take`)}
                    >
                      <Play size={13} /> {isInProgress ? 'Resume test' : 'Start test'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
