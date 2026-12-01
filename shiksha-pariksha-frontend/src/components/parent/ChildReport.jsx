import React, { useEffect, useState } from 'react';
import { CheckCircle2, TrendingUp, Trophy, Award, Users, BarChart3, History } from 'lucide-react';
import api from '../../services/api';
import KpiCard from '../common/KpiCard';
import { PageHeader, Panel, EmptyState, Loader, SkeletonList, ProgressBar } from '../ui/Layout';
import { formatDate } from '../../utils/format';

export default function ChildReport() {
  const [children, setChildren] = useState([]);
  const [selectedChild, setSelectedChild] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/parent/children')
      .then((res) => {
        const list = res.data.data || [];
        setChildren(list);
        if (list.length > 0) setSelectedChild(list[0]);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load student details'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedChild) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      if (active) setReportLoading(true);
      api.get(`/parent/children/${selectedChild.id}/report`)
        .then((res) => { if (active) setReport(res.data.data); })
        .catch(() => { if (active) setReport(null); })
        .finally(() => { if (active) setReportLoading(false); });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [selectedChild]);

  if (loading) return <Loader label="Loading report…" />;
  if (error) return <div className="form-error">{error}</div>;

  if (children.length === 0) {
    return (
      <div className="fade-up">
        <PageHeader title="Child's Report" />
        <div className="card">
          <EmptyState
            icon={Users}
            title="No child linked"
            message="No student is linked to your account yet. Please contact the school administrator."
          />
        </div>
      </div>
    );
  }

  const { overall, subjectBreakdown, recentTests } = report || {};
  const avgAccuracy = overall?.avg_percentage ? Number(parseFloat(overall.avg_percentage).toFixed(1)) : 0;
  const bestAccuracy = overall?.best_percentage ? Number(parseFloat(overall.best_percentage).toFixed(1)) : 0;
  const c = selectedChild;

  const facts = [
    ['Class', c?.class_level ? `${c.class_level}${c.section ? `-${c.section}` : ''}` : '—'],
    ['Roll no.', c?.roll_number || '—'],
    ['Board', c?.board || '—'],
  ];

  return (
    <div className="fade-up">
      <PageHeader
        title="Child's Report"
        subtitle="Practice test performance, subject-wise accuracy and recent attempts."
        actions={
          children.length > 1 && (
            <select
              className="input-field"
              aria-label="Select child"
              value={selectedChild?.id}
              onChange={(e) => setSelectedChild(children.find((ch) => String(ch.id) === e.target.value))}
              style={{ minWidth: 220 }}
            >
              {children.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.full_name}{ch.class_level ? ` · Class ${ch.class_level}` : ''}
                </option>
              ))}
            </select>
          )
        }
      />

      {c && (
        <div className="card mb-6" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          <div className="flex items-center gap-3" style={{ minWidth: 0 }}>
            <div className="avatar" style={{ width: 40, height: 40, background: '#5F63EA', fontSize: '0.9rem' }}>
              {c.full_name?.charAt(0) || 'S'}
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="fw-600 truncate">{c.full_name}</div>
              <div className="text-sm text-dim truncate">{c.school_name || 'School not set'}</div>
            </div>
          </div>
          <div className="flex gap-6">
            {facts.map(([k, v]) => (
              <div key={k}>
                <div className="text-xs text-dim">{k}</div>
                <div className="fw-600 text-sm">{v}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {reportLoading ? (
        <SkeletonList rows={3} height={80} />
      ) : !report ? (
        <div className="card">
          <EmptyState icon={BarChart3} title="No report yet" message="The report will appear once your child completes a practice test." />
        </div>
      ) : (
        <>
          <div className="stats-grid stats-grid-4 mb-6">
            <KpiCard icon={CheckCircle2} label="Tests completed" value={Number(overall?.completed || 0)} accent="#D97706" index={0} />
            <KpiCard
              icon={TrendingUp}
              label="Average accuracy"
              value={avgAccuracy}
              suffix="%"
              accent={avgAccuracy >= 60 ? '#059669' : '#D97706'}
              index={1}
            />
            <KpiCard icon={Trophy} label="Best score" value={bestAccuracy} suffix="%" accent="#059669" index={2} />
            <KpiCard icon={Award} label="Total marks earned" value={Number(overall?.total_score_earned || 0)} accent="#5F63EA" index={3} />
          </div>

          <div className="split-2col">
            <Panel title="Subject-wise accuracy" icon={BarChart3}>
              {!subjectBreakdown || subjectBreakdown.length === 0 ? (
                <EmptyState compact icon={BarChart3} title="No subject data yet" />
              ) : (
                <div className="flex-col gap-4">
                  {subjectBreakdown.map((sb) => {
                    const pct = Math.round(parseFloat(sb.avg_pct) || 0);
                    return (
                      <div key={sb.subject || 'general'}>
                        <div className="flex justify-between text-sm" style={{ marginBottom: 6 }}>
                          <span className="fw-600">{sb.subject || 'General'}</span>
                          <span className="text-dim">
                            <strong style={{ color: 'var(--clr-text)' }}>{pct}%</strong> · {sb.attempts} {String(sb.attempts) === '1' ? 'test' : 'tests'}
                          </span>
                        </div>
                        <ProgressBar value={pct} />
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>

            <Panel title="Recent attempts" icon={History} flush>
              {!recentTests || recentTests.length === 0 ? (
                <EmptyState compact icon={History} title="No attempts yet" />
              ) : (
                <div className="list">
                  {recentTests.map((t, idx) => {
                    const pct = parseFloat(t.percentage) || 0;
                    return (
                      <div key={`${t.title}-${idx}`} className="list-row">
                        <div className="list-main">
                          <div className="list-title truncate">{t.title}</div>
                          <div className="list-sub">{t.subject || 'Mixed'} · {formatDate(t.submitted_at)}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="fw-600 text-sm" style={{ color: pct >= 50 ? 'var(--clr-success)' : 'var(--clr-warning)' }}>
                            {Math.round(pct)}%
                          </div>
                          <div className="text-xs text-dim">{t.score}/{t.total_marks}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
