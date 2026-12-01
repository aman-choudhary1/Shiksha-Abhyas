import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, TrendingUp, Trophy, RotateCcw, Target, Clock, Play, Eye } from 'lucide-react';
import api from '../../services/api';
import KpiCard from './KpiCard';
import { PageHeader, EmptyState, SkeletonList, ProgressBar } from '../ui/Layout';
import { formatDate } from '../../utils/format';
import { useToast } from '../ui/Feedback';

function formatDuration(sec = 0) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m}m ${s}s` : `${s}s`;
}

export default function MyResults({ role = 'student' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.get(`/${role}/results`)
      .then((res) => { if (active) setResults(res.data.data?.results || []); })
      .catch((err) => { if (active) toast.error(err.response?.data?.message || 'Failed to load results'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role, toast]);

  const pcts = results.map((r) => parseFloat(r.percentage) || 0);
  const avgScore = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const highestScore = pcts.length ? Math.round(Math.max(...pcts)) : 0;

  return (
    <div className="fade-up">
      <PageHeader
        title="My Results"
        subtitle="Every test you've submitted, with your score, accuracy and time taken."
      />

      <div className="stats-grid stats-grid-3 mb-6">
        <KpiCard icon={CheckCircle2} label="Tests completed" value={results.length} sub="Total attempts" accent="#5F63EA" index={0} loading={loading} />
        <KpiCard
          icon={TrendingUp}
          label="Average accuracy"
          value={avgScore}
          suffix="%"
          sub="Across all attempts"
          accent={avgScore >= 60 ? '#059669' : '#D97706'}
          index={1}
          loading={loading}
        />
        <KpiCard icon={Trophy} label="Highest score" value={highestScore} suffix="%" sub="Personal best" accent="#D97706" index={2} loading={loading} />
      </div>

      <div className="data-table-wrap">
        {loading ? (
          <div style={{ padding: 16 }}><SkeletonList rows={4} /></div>
        ) : results.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No attempts yet"
            message="Take your first practice test to start tracking your progress."
            action={
              <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/${role}/tests`)}>
                <Play size={13} /> Browse tests
              </button>
            }
          />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Test</th>
                <th>Score</th>
                <th style={{ width: 200 }}>Accuracy</th>
                <th>Time taken</th>
                <th>Date</th>
                <th className="cell-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => {
                const pct = parseFloat(r.percentage) || 0;
                return (
                  <tr key={r.id}>
                    <td style={{ maxWidth: 340 }}>
                      <div className="cell-title truncate" title={r.title}>{r.title}</div>
                      <span className="cell-sub">{r.subject_name || 'Mixed subjects'}</span>
                    </td>
                    <td className="fw-600">{r.score} / {r.total_marks}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div style={{ flex: 1 }}><ProgressBar value={pct} /></div>
                        <span className="fw-600 text-sm" style={{ minWidth: 40, textAlign: 'right' }}>{Math.round(pct)}%</span>
                      </div>
                    </td>
                    <td className="cell-muted">
                      <span className="flex items-center gap-1"><Clock size={13} /> {formatDuration(r.time_taken_sec || 0)}</span>
                    </td>
                    <td className="cell-muted">{formatDate(r.submitted_at)}</td>
                    <td className="cell-right" style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ marginRight: 8 }}
                        onClick={() => navigate(`/${role}/results/${r.id}`)}
                      >
                        <Eye size={13} /> Review
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => navigate(`/${role}/tests/${r.test_id}/take`)}
                      >
                        <RotateCcw size={13} /> Retake
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
