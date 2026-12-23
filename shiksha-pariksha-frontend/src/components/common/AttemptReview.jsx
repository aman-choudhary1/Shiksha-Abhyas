import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clock, RotateCcw, Target, X, FileQuestion, FileDown, Loader2, Users, ThumbsUp, AlertCircle, ChevronDown } from 'lucide-react';
import api from '../../services/api';
import KpiCard from './KpiCard';
import ReviewList from './exam/ReviewList';
import SubjectBreakdown from './exam/SubjectBreakdown';
import { statusOf } from './exam/reviewStatus';
import { LangSwitch, TextSize } from './exam/ReadingTools';
import useExamPrefs from './exam/useExamPrefs';
import { PageHeader, EmptyState, SkeletonList, Panel, ProgressBar } from '../ui/Layout';
import useResultDownload from './exam/useResultDownload';
import { summarize } from './exam/resultStats';
import { formatDate } from '../../utils/format';
import './TakeTest.css';
import './ExamTheme.css';
import './Results.css';
import { scoreTotal, skippedSubject } from '../../utils/fairScore';

/* A submitted test opened again from My Results */
export default function AttemptReview({ role = 'student' }) {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { lang, setLang, scale, setScale } = useExamPrefs();
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  const { download, busyId } = useResultDownload(role);

  useEffect(() => {
    let active = true;
    api.get(`/${role}/attempts/${attemptId}/review`)
      .then((res) => active && setState({ loading: false, data: res.data.data, error: '' }))
      .catch((err) => active && setState({ loading: false, data: null, error: err.response?.data?.message || 'Could not load the review' }));
    return () => { active = false; };
  }, [role, attemptId]);

  const back = (
    <button type="button" className="btn btn-secondary" onClick={() => navigate(`/${role}/results`)}>
      <ArrowLeft size={15} /> My results
    </button>
  );

  if (state.loading) return <div className="fade-up"><PageHeader title="Test review" actions={back} /><SkeletonList rows={6} height={64} /></div>;

  if (!state.data) {
    return (
      <div className="fade-up">
        <PageHeader title="Test review" actions={back} />
        <EmptyState icon={FileQuestion} title="Review not available" message={state.error} />
      </div>
    );
  }

  const { attempt, review, comparison } = state.data;
  const sum = summarize(review);
  const pdf = (detail) => download(attempt.id, detail, state.data);
  const count = (id) => review.filter((r) => statusOf(r) === id).length;
  const time = attempt.time_taken_sec || 0;

  return (
    <div className="fade-up results-page" style={{ '--q-scale': scale }}>
      <PageHeader
        title={attempt.title || 'Test review'}
        subtitle={`Submitted ${formatDate(attempt.submitted_at, true)}`}
        actions={
          <>
            {back}
            <details className="pdf-menu">
              <summary className="btn btn-secondary">
                {busyId ? <Loader2 size={15} className="spin-icon" /> : <FileDown size={15} />} Download PDF <ChevronDown size={14} />
              </summary>
              <div className="pdf-menu-list" role="menu">
                <button type="button" role="menuitem" onClick={(e) => { e.currentTarget.closest('details').open = false; pdf('mistakes'); }}>
                  <strong>Result card</strong><span>Score, subjects, answer sheet and solutions of wrong questions</span>
                </button>
                <button type="button" role="menuitem" onClick={(e) => { e.currentTarget.closest('details').open = false; pdf('all'); }}>
                  <strong>Full solutions</strong><span>Everything above plus every question with its answer</span>
                </button>
                <button type="button" role="menuitem" onClick={(e) => { e.currentTarget.closest('details').open = false; pdf('none'); }}>
                  <strong>Summary only</strong><span>One page: score, subjects and answer sheet</span>
                </button>
              </div>
            </details>
            <button type="button" className="btn btn-secondary" onClick={() => navigate(`/${role}/tests/${attempt.test_id}/take`)}>
              <RotateCcw size={15} /> Retake
            </button>
            {count('wrong') > 0 && (
              <button type="button" className="btn btn-primary" onClick={() => navigate(role === 'student' ? '/student/mistakes' : `/${role}/practice`)}>
                Practise wrong questions
              </button>
            )}
          </>
        }
      />

      <div className="stats-grid mb-6">
        <KpiCard icon={Target} label="Score" value={Math.round(Number(attempt.percentage) || 0)} suffix="%" sub={skippedSubject(attempt) ? `${attempt.score} of ${scoreTotal(attempt)} marks · ${skippedSubject(attempt)} not counted` : `${attempt.score} of ${attempt.total_marks} marks`} accent="#5F63EA" index={0} />
        <KpiCard icon={Check} label="Correct" value={count('correct')} sub={`of ${review.length} questions`} accent="#059669" index={1} />
        <KpiCard icon={X} label="Wrong" value={count('wrong')} sub={`${count('skipped')} skipped`} accent="#E11D48" index={2} />
        <KpiCard icon={Clock} label="Minutes taken" value={Math.floor(time / 60)} sub={`${time % 60} more seconds`} accent="#D97706" index={3} />
      </div>

      <div className="review-page">
        <div className="insight-grid">
          <Compare attempt={attempt} comparison={comparison} />
          <Topics sum={sum} onPractice={() => navigate(`/${role}/practice`)} />
        </div>
        <SubjectBreakdown rows={review} />
        <div className="reading-bar">
          <LangSwitch lang={lang} onChange={setLang} />
          <TextSize scale={scale} onChange={setScale} />
        </div>
        <ReviewList rows={review} lang={lang} attemptId={attempt.id} role={role} />
      </div>
    </div>
  );
}

/* Rank, average and topper, and the change since the last attempt */
function Compare({ attempt, comparison: c }) {
  const pct = Math.round(Number(attempt.percentage) || 0);
  if (!c) return null;
  const change = c.previous_percentage === null ? null : Math.round(pct - c.previous_percentage);
  const others = c.takers > 1;
  const items = [
    others && { label: `Rank among ${c.takers} learners`, value: `#${c.rank}` },
    c.percentile !== null && { label: 'Scored better than', value: `${c.percentile}%` },
    others && c.average !== null && { label: 'Average score', value: `${Math.round(c.average)}%` },
    others && c.top !== null && { label: 'Top score', value: `${Math.round(c.top)}%` },
    change !== null && {
      label: `Change since attempt ${c.attempt_no - 1}`,
      value: `${change > 0 ? '+' : ''}${change}%`,
      tone: change > 0 ? 'is-up' : change < 0 ? 'is-down' : '',
    },
    { label: 'Attempt number', value: c.attempt_no || 1 },
  ].filter(Boolean);

  return (
    <Panel icon={Users} title="How you compare" subtitle={others ? 'Your score against everyone who took this test' : 'You are the first to take this test'}>
      {others && (
        <div className="compare-bar" aria-hidden="true">
          {c.average !== null && <i style={{ left: `${c.average}%` }}><em>Avg</em></i>}
          {c.top !== null && c.top !== pct && <i style={{ left: `${c.top}%` }}><em>Top</em></i>}
          <i className={`is-you ${pct > 85 ? 'at-end' : pct < 15 ? 'at-start' : ''}`} style={{ left: `${pct}%` }}><em>You {pct}%</em></i>
        </div>
      )}
      <ul className="compare-list">
        {items.map((it) => (
          <li key={it.label} className={it.tone || ''}><strong>{it.value}</strong><span>{it.label}</span></li>
        ))}
      </ul>
    </Panel>
  );
}

/* Weak and strong topics of this attempt */
function Topics({ sum, onPractice }) {
  const list = (items) => items.slice(0, 5).map((t) => (
    <li key={`${t.subject}-${t.name}`}>
      <div><span>{t.name} <small>· {t.subject}</small></span><strong>{t.correct}/{t.total}</strong></div>
      <ProgressBar value={t.pct} />
    </li>
  ));
  return (
    <Panel
      icon={Target}
      title="Topic analysis"
      subtitle={sum.topics.length ? 'Topics with two or more questions in this test' : 'Topics are not set for these questions yet'}
      actions={sum.weak.length > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={onPractice}>Practise topics</button>}
    >
      <div className="topic-cols">
        <div className="is-weak">
          <h4><AlertCircle size={15} /> Needs more practice</h4>
          {sum.weak.length ? <ul>{list(sum.weak)}</ul> : <p className="empty">No weak topic in this test.</p>}
        </div>
        <div className="is-strong">
          <h4><ThumbsUp size={15} /> Strong topics</h4>
          {sum.strong.length ? <ul>{list(sum.strong)}</ul> : <p className="empty">Score 75% or more in a topic to see it here.</p>}
        </div>
      </div>
    </Panel>
  );
}
