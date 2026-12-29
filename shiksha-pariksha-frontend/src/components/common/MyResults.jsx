import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CheckCircle2, Clock, Download, Eye, FileDown, Loader2, MessageSquareWarning, Play, RotateCcw,
  Target, TrendingDown, TrendingUp, Trophy,
} from 'lucide-react';
import api from '../../services/api';
import KpiCard from './KpiCard';
import { PageHeader, EmptyState, SkeletonList, SearchInput, Panel } from '../ui/Layout';
import { ColumnChart, BarList, ScoreRing } from '../ui/Charts';
import { formatDate } from '../../utils/format';
import { downloadCsv } from '../../utils/resultReport';
import { useToast } from '../ui/Feedback';
import { gradeOf, formatDuration } from './exam/resultStats';
import useResultDownload from './exam/useResultDownload';
import { ReportStatus, issueLabel, useMyReports } from './exam/ReportQuestion';
import Bilingual from './exam/QuestionText';
import './Results.css';
import { scoreTotal, skipNote, skippedSubject } from '../../utils/fairScore';

const SORTS = [
  { id: 'new', label: 'Newest first' },
  { id: 'high', label: 'Highest score' },
  { id: 'low', label: 'Lowest score' },
];

export default function MyResults({ role = 'student' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { download, busyId } = useResultDownload(role);
  const reports = useMyReports();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [sort, setSort] = useState('new');

  useEffect(() => {
    let active = true;
    api.get(`/${role}/results`, { params: { limit: 200 } })
      .then((res) => { if (active) setResults(res.data.data?.results || []); })
      .catch((err) => { if (active) toast.error(err.response?.data?.message || 'Failed to load results'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role, toast]);

  const stats = useMemo(() => {
    const pcts = results.map((r) => parseFloat(r.percentage) || 0);
    const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
    const best = pcts.length ? Math.round(Math.max(...pcts)) : 0;
    const time = results.reduce((t, r) => t + (r.time_taken_sec || 0), 0);
    // Oldest → newest, for the trend
    const chrono = [...results].sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at));
    const recent = chrono.slice(-5).map((r) => parseFloat(r.percentage) || 0);
    const earlier = chrono.slice(-10, -5).map((r) => parseFloat(r.percentage) || 0);
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const trend = recent.length && earlier.length ? Math.round(mean(recent) - mean(earlier)) : null;

    const bySubject = new Map();
    results.forEach((r) => {
      const name = r.subject_name || 'Mixed subjects';
      const s = bySubject.get(name) || { label: name, sum: 0, n: 0 };
      s.sum += parseFloat(r.percentage) || 0;
      s.n += 1;
      bySubject.set(name, s);
    });

    return {
      avg, best, time, trend,
      chart: chrono.slice(-15).map((r) => ({
        key: r.id,
        label: new Date(r.submitted_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        tooltip: r.title,
        value: Math.round(parseFloat(r.percentage) || 0),
      })),
      subjects: [...bySubject.values()]
        .map((s) => ({ label: s.label, value: Math.round(s.sum / s.n), note: `${s.n} test${s.n > 1 ? 's' : ''}` }))
        .sort((a, b) => b.value - a.value),
    };
  }, [results]);

  const subjects = [...new Set(results.map((r) => r.subject_name || 'Mixed subjects'))];
  const visible = results
    .filter((r) => !subject || (r.subject_name || 'Mixed subjects') === subject)
    .filter((r) => !search || r.title?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sort === 'high') return (parseFloat(b.percentage) || 0) - (parseFloat(a.percentage) || 0);
      if (sort === 'low') return (parseFloat(a.percentage) || 0) - (parseFloat(b.percentage) || 0);
      return new Date(b.submitted_at) - new Date(a.submitted_at);
    });

  const exportAll = () => {
    const header = ['Test', 'Subject', 'Attempt', 'Marks', 'Total marks', 'Score %', 'Correct', 'Wrong', 'Skipped', 'Time taken', 'Submitted on'];
    const rows = visible.map((r) => {
      const skipped = Math.max(0, (r.question_count || 0) - (r.correct_count || 0) - (r.wrong_count || 0));
      return [
        r.title, r.subject_name || 'Mixed subjects', r.attempt_no || 1, r.score, scoreTotal(r),
        Math.round(parseFloat(r.percentage) || 0), r.correct_count ?? '', r.wrong_count ?? '', skipped,
        formatDuration(r.time_taken_sec), formatDate(r.submitted_at, true),
      ];
    });
    downloadCsv(`My_Results_${new Date().toISOString().slice(0, 10)}.csv`, header, rows);
    toast.success('Results downloaded');
  };

  const TrendIcon = stats.trend !== null && stats.trend < 0 ? TrendingDown : TrendingUp;

  return (
    <div className="fade-up results-page">
      <PageHeader
        title="My Results"
        subtitle="Your scores, progress over time and a downloadable result card for every test."
        actions={results.length > 0 && (
          <button type="button" className="btn btn-secondary" onClick={exportAll}>
            <Download size={15} /> Download all (Excel)
          </button>
        )}
      />

      <div className="stats-grid stats-grid-4 mb-6">
        <KpiCard icon={CheckCircle2} label="Tests completed" value={results.length} sub="Total attempts" accent="#5F63EA" index={0} loading={loading} />
        <KpiCard
          icon={Target}
          label="Average score"
          value={stats.avg}
          suffix="%"
          sub="Across all attempts"
          accent={stats.avg >= 60 ? '#059669' : '#D97706'}
          index={1}
          loading={loading}
          spark={stats.chart.map((c) => c.value)}
        />
        <KpiCard icon={Trophy} label="Best score" value={stats.best} suffix="%" sub="Personal best" accent="#D97706" index={2} loading={loading} />
        <KpiCard
          icon={stats.trend === null ? Clock : TrendIcon}
          label={stats.trend === null ? 'Time practised' : 'Recent progress'}
          value={stats.trend === null ? formatDuration(stats.time) : `${stats.trend > 0 ? '+' : ''}${stats.trend}%`}
          sub={stats.trend === null ? 'Total time in tests' : 'Last 5 tests vs the 5 before'}
          accent={stats.trend !== null && stats.trend < 0 ? '#E11D48' : '#0284C7'}
          index={3}
          loading={loading}
        />
      </div>

      {!loading && results.length > 1 && (
        <div className={`results-charts mb-6 ${stats.subjects.length < 2 ? 'is-single' : ''}`}>
          <Panel title="Score trend" subtitle={`Your last ${stats.chart.length} tests, oldest to newest`} icon={TrendingUp}>
            <ColumnChart data={stats.chart} unit="%" max={100} height={180} labelEvery={stats.chart.length > 8 ? 2 : 1} ariaLabel="Score trend" />
          </Panel>
          {stats.subjects.length > 1 && (
            <Panel title="Average by subject" subtitle="Where you are strongest" icon={Target}>
              <BarList items={stats.subjects} unit="%" max={100} limit={5} />
            </Panel>
          )}
        </div>
      )}

      {loading ? (
        <SkeletonList rows={4} height={96} />
      ) : results.length === 0 ? (
        <div className="data-table-wrap">
          <EmptyState
            icon={Target}
            title="No attempts yet"
            message="Take your first practice test to start tracking your progress."
            action={(
              <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/${role}/tests`)}>
                <Play size={13} /> Browse tests
              </button>
            )}
          />
        </div>
      ) : (
        <section className="card results-list-card">
          <header className="results-toolbar">
            <h2 className="card-title">All results <span className="text-dim">{visible.length}</span></h2>
            <div className="results-filters">
              <SearchInput value={search} onChange={setSearch} placeholder="Search tests…" width={230} />
              {subjects.length > 1 && (
                <select className="input-field" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
                  <option value="">All subjects</option>
                  {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              )}
              <select className="input-field" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
                {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
          </header>

          {visible.length === 0 ? (
            <EmptyState compact icon={Target} title="No matching results" message="Try another search or subject." />
          ) : (
            <ul className="result-cards">
              {visible.map((r, i) => {
                const pct = Math.round(parseFloat(r.percentage) || 0);
                const grade = gradeOf(pct);
                const total = r.question_count || 0;
                const skipped = Math.max(0, total - (r.correct_count || 0) - (r.wrong_count || 0));
                const part = (n) => `${total ? (n / total) * 100 : 0}%`;
                return (
                  <motion.li
                    key={r.id}
                    className={`result-card tone-${grade.tone}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i, 10) * 0.03 }}
                  >
                    <ScoreRing value={pct} size={74} />
                    <div className="result-main">
                      <div className="result-title-row">
                        <h3 title={r.title}>{r.title}</h3>
                        <span className={`badge badge-${grade.tone === 'good' ? 'success' : grade.tone === 'warn' ? 'warning' : 'danger'}`}>{grade.label}</span>
                      </div>
                      <div className="result-meta">
                        <span>{r.subject_name || 'Mixed subjects'}</span>
                        {r.attempt_no > 1 && <span>Attempt {r.attempt_no}</span>}
                        <span>{formatDate(r.submitted_at, true)}</span>
                        <span><Clock size={12} /> {formatDuration(r.time_taken_sec)}</span>
                      </div>
                      {total > 0 && (
                        <>
                          <div className="result-split" aria-hidden="true">
                            <i className="is-correct" style={{ width: part(r.correct_count || 0) }} />
                            <i className="is-wrong" style={{ width: part(r.wrong_count || 0) }} />
                          </div>
                          <div className="result-counts">
                            <span className="is-correct">{r.correct_count || 0} correct</span>
                            <span className="is-wrong">{r.wrong_count || 0} wrong</span>
                            <span>{skipped} skipped</span>
                            <strong title={skipNote(r) || undefined}>{r.score}/{scoreTotal(r)} marks{skippedSubject(r) ? ` · ${skippedSubject(r)} not counted` : ''}</strong>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="result-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/${role}/results/${r.id}`)}>
                        <Eye size={13} /> Review
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => download(r.id)} disabled={busyId === r.id}>
                        {busyId === r.id ? <Loader2 size={13} className="spin-icon" /> : <FileDown size={13} />} PDF
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(`/${role}/tests/${r.test_id}/take`)}>
                        <RotateCcw size={13} /> Retake
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {reports.list.length > 0 && (
        <Panel
          className="mt-6"
          icon={MessageSquareWarning}
          title="Questions you reported"
          subtitle="Mistakes you told us about, and what the admin decided"
        >
          <ul className="my-reports">
            {reports.list.slice(0, 20).map((r) => (
              <li key={r.id}>
                <div className="my-report-q">
                  <Bilingual en={r.question_text_en} hi={r.question_text_hi} lang="both" />
                </div>
                <div className="my-report-meta">
                  <span>{issueLabel(r.issue_type)}{r.suggested_key ? ` · You suggested ${r.suggested_key}` : ''}</span>
                  <span className="text-dim">{formatDate(r.updated_at)}</span>
                </div>
                <ReportStatus report={r} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
