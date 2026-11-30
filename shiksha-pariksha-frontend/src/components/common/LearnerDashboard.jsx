import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  CheckCircle2,
  TrendingUp,
  Trophy,
  Clock,
  Target,
  ArrowRight,
  Play,
  RotateCcw,
  BarChart3,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import KpiCard from './KpiCard';
import Hero from '../ui/Hero';
import { BarList, ColumnChart, ScoreRing } from '../ui/Charts';
import { Panel, EmptyState, SkeletonList, ProgressBar } from '../ui/Layout';
import { timeAgo } from '../../utils/format';

/**
 * Dashboard shared by the Student and Teacher portals.
 */
export default function LearnerDashboard({ role, accent = '#4F46E5', subtitle }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tests, setTests] = useState([]);
  const [results, setResults] = useState([]);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/${role}/tests`).then((r) => setTests(r.data.data?.tests || [])).catch(() => {}),
      api.get(`/${role}/results?limit=50`).then((r) => {
        const list = r.data.data?.results || [];
        setResults(list);
        setTotalAttempts(Number(r.data.data?.pagination?.total ?? list.length));
      }).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [role]);

  const pcts = results.map((r) => parseFloat(r.percentage) || 0);
  const avgScore = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const bestScore = pcts.length ? Math.round(Math.max(...pcts)) : 0;

  // In-progress first, then not-started, then completed
  const rank = (t) => (t.my_status === 'in_progress' ? 0 : t.my_status === 'submitted' ? 2 : 1);
  const upNext = [...tests].sort((a, b) => rank(a) - rank(b)).slice(0, 4);
  const pending = tests.filter((t) => t.my_status !== 'submitted').length;

  // Oldest to newest, so the chart reads left to right
  const trend = results.slice(0, 10).reverse().map((r, i) => ({
    key: r.id,
    label: `#${i + 1}`,
    tooltip: r.title,
    value: Math.round(parseFloat(r.percentage) || 0),
  }));

  const bySubject = Object.entries(results.reduce((map, r) => {
    const name = r.subject_name || 'Mixed';
    (map[name] ||= []).push(parseFloat(r.percentage) || 0);
    return map;
  }, {}))
    .map(([label, list]) => ({
      label,
      value: Math.round(list.reduce((a, b) => a + b, 0) / list.length),
      note: `${list.length} attempt${list.length === 1 ? '' : 's'}`,
    }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="fade-up">
      <Hero
        name={user?.name}
        subtitle={loading || pending === 0
          ? subtitle
          : `You have ${pending} test${pending === 1 ? '' : 's'} waiting. Keep your practice going.`}
        actions={
          <button type="button" className="btn btn-hero" onClick={() => navigate(`/${role}/tests`)}>
            <Play size={14} /> Start practising
          </button>
        }
        aside={!loading && results.length > 0 && <ScoreRing value={avgScore} label="Average" />}
      />

      <div className="stats-grid stats-grid-4 mb-6">
        <KpiCard
          icon={ClipboardList}
          label="Tests to take"
          value={pending}
          sub={`${tests.length} available`}
          accent={accent}
          index={0}
          loading={loading}
          onClick={() => navigate(`/${role}/tests`)}
        />
        <KpiCard
          icon={CheckCircle2}
          label="Completed"
          value={totalAttempts}
          sub="Attempts submitted"
          accent="#059669"
          index={1}
          loading={loading}
          onClick={() => navigate(`/${role}/results`)}
        />
        <KpiCard
          icon={TrendingUp}
          label="Average score"
          value={avgScore}
          suffix="%"
          sub={`Last ${results.length} attempt${results.length === 1 ? '' : 's'}`}
          accent="#0891B2"
          index={2}
          loading={loading}
        />
        <KpiCard
          icon={Trophy}
          label="Best score"
          value={bestScore}
          suffix="%"
          sub="Personal best"
          accent="#D97706"
          index={3}
          loading={loading}
        />
      </div>

      {!loading && results.length > 0 && (
        <div className="chart-grid">
          <Panel title="Score trend" subtitle={`Your latest ${trend.length} attempt${trend.length === 1 ? '' : 's'}, oldest first`} icon={TrendingUp}>
            <ColumnChart data={trend} max={100} unit="%" ariaLabel="Score trend" />
          </Panel>
          <Panel title="Average score by subject" subtitle="Practise the subjects at the bottom first" icon={BarChart3}>
            <BarList items={bySubject} max={100} unit="%" />
          </Panel>
        </div>
      )}

      <div className="dash-grid">
        <Panel
          title="Up next"
          icon={Target}
          actions={
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(`/${role}/tests`)}>
              All tests <ArrowRight size={13} />
            </button>
          }
        >
          {loading ? (
            <SkeletonList rows={3} height={64} />
          ) : upNext.length === 0 ? (
            <EmptyState
              compact
              icon={ClipboardList}
              title="No tests published yet"
              message="New mock tests from your administrator will appear here."
            />
          ) : (
            <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>
              {upNext.map((t) => {
                const done = t.my_status === 'submitted';
                const inProgress = t.my_status === 'in_progress';
                return (
                  <div key={t.id} className="item-card">
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-muted truncate" style={{ maxWidth: '70%' }}>{t.subject_name || 'Mixed'}</span>
                      {done && <span className="badge badge-success">Done</span>}
                      {inProgress && <span className="badge badge-warning">In progress</span>}
                    </div>
                    <div className="item-card-title">{t.title}</div>
                    <div className="item-meta">
                      <span><Clock size={13} /> {t.duration_mins} min</span>
                      <span><Target size={13} /> {t.total_marks || 0} marks</span>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm w-full ${done ? 'btn-secondary' : 'btn-primary'}`}
                      onClick={() => navigate(`/${role}/tests/${t.id}/take`)}
                    >
                      {done ? <RotateCcw size={13} /> : <Play size={13} />}
                      {done ? 'Retake' : inProgress ? 'Resume' : 'Start'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel
          title="Recent results"
          icon={BarChart3}
          actions={
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(`/${role}/results`)}>
              History <ArrowRight size={13} />
            </button>
          }
          flush
        >
          {loading ? (
            <div className="card-body"><SkeletonList rows={4} /></div>
          ) : results.length === 0 ? (
            <EmptyState compact icon={Trophy} title="No attempts yet" message="Your scores will show up here after your first test." />
          ) : (
            <div className="list">
              {results.slice(0, 5).map((r) => {
                const pct = parseFloat(r.percentage) || 0;
                return (
                  <div key={r.id} className="list-row">
                    <div className="list-main">
                      <div className="flex items-center justify-between gap-2">
                        <span className="list-title truncate">{r.title}</span>
                        <span className="fw-600 text-sm" style={{ color: pct >= 50 ? 'var(--clr-success)' : 'var(--clr-warning)' }}>
                          {Math.round(pct)}%
                        </span>
                      </div>
                      <div style={{ margin: '6px 0 3px' }}><ProgressBar value={pct} /></div>
                      <div className="list-sub">{r.score}/{r.total_marks} marks · {timeAgo(r.submitted_at)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
