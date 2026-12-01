import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clock, RotateCcw, Target, X, FileQuestion } from 'lucide-react';
import api from '../../services/api';
import KpiCard from './KpiCard';
import ReviewList from './exam/ReviewList';
import SubjectBreakdown from './exam/SubjectBreakdown';
import { statusOf } from './exam/reviewStatus';
import { LangSwitch, TextSize } from './exam/ReadingTools';
import useExamPrefs from './exam/useExamPrefs';
import { PageHeader, EmptyState, SkeletonList } from '../ui/Layout';
import { formatDate } from '../../utils/format';
import './TakeTest.css';
import './ExamTheme.css';

/* A submitted test opened again from My Results */
export default function AttemptReview({ role = 'student' }) {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { lang, setLang, scale, setScale } = useExamPrefs();
  const [state, setState] = useState({ loading: true, data: null, error: '' });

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

  const { attempt, review } = state.data;
  const count = (id) => review.filter((r) => statusOf(r) === id).length;
  const time = attempt.time_taken_sec || 0;

  return (
    <div className="fade-up" style={{ '--q-scale': scale }}>
      <PageHeader
        title={attempt.title || 'Test review'}
        subtitle={`Submitted ${formatDate(attempt.submitted_at, true)}`}
        actions={
          <>
            {back}
            <button type="button" className="btn btn-secondary" onClick={() => navigate(`/${role}/tests/${attempt.test_id}/take`)}>
              <RotateCcw size={15} /> Retake
            </button>
            {count('wrong') > 0 && (
              <button type="button" className="btn btn-primary" onClick={() => navigate(`/${role}/practice`)}>
                Practise wrong questions
              </button>
            )}
          </>
        }
      />

      <div className="stats-grid mb-6">
        <KpiCard icon={Target} label="Score" value={Math.round(Number(attempt.percentage) || 0)} suffix="%" sub={`${attempt.score} of ${attempt.total_marks} marks`} accent="#5F63EA" index={0} />
        <KpiCard icon={Check} label="Correct" value={count('correct')} sub={`of ${review.length} questions`} accent="#059669" index={1} />
        <KpiCard icon={X} label="Wrong" value={count('wrong')} sub={`${count('skipped')} skipped`} accent="#E11D48" index={2} />
        <KpiCard icon={Clock} label="Minutes taken" value={Math.floor(time / 60)} sub={`${time % 60} more seconds`} accent="#D97706" index={3} />
      </div>

      <div className="review-page">
        <SubjectBreakdown rows={review} />
        <div className="reading-bar">
          <LangSwitch lang={lang} onChange={setLang} />
          <TextSize scale={scale} onChange={setScale} />
        </div>
        <ReviewList rows={review} lang={lang} />
      </div>
    </div>
  );
}
