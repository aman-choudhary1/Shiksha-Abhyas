import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { EmptyState } from '../../ui/Layout';
import Bilingual from './QuestionText';
import { ReviewQuestion } from './QuestionBody';
import Explanation from './Explanation';
import SolutionCoach from './SolutionCoach';
import { statusOf } from './reviewStatus';
import ReportQuestion, { ReportStatus, useMyReports } from './ReportQuestion';
import '../TakeTest.css';

const PAGE = 20;
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'wrong', label: 'Wrong' },
  { id: 'skipped', label: 'Skipped' },
  { id: 'correct', label: 'Correct' },
];
const BADGE = { correct: 'badge-success', wrong: 'badge-danger', skipped: 'badge-muted' };
const NAMES = { correct: 'Correct', wrong: 'Wrong', skipped: 'Skipped' };

/**
 * Question-by-question review.
 * rows: [{ question_id, question_text_en, question_text_hi, options, selected_key, correct_key,
 *          is_correct, subject_name, topic, explanation_en, explanation_hi, has_solution }]
 * With role="student", questions that have a solution can be explained by Vidya.
 */
export default function ReviewList({ rows, lang, title = 'Answer review', attemptId, role, filters = true }) {
  const reports = useMyReports();
  const [filter, setFilter] = useState(() => (rows.some((r) => statusOf(r) === 'wrong') ? 'wrong' : 'all'));
  const [subject, setSubject] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const numbered = useMemo(() => rows.map((r, i) => ({ ...r, number: i + 1, status: statusOf(r) })), [rows]);
  const subjects = [...new Set(rows.map((r) => r.subject_name).filter(Boolean))];
  const inSubject = subject ? numbered.filter((r) => r.subject_name === subject) : numbered;
  const count = (id) => (id === 'all' ? inSubject.length : inSubject.filter((r) => r.status === id).length);
  const visible = filter === 'all' ? inSubject : inSubject.filter((r) => r.status === filter);

  return (
    <section className="card review-card">
      <header className="card-header review-head">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-subtitle">See the correct answer for every question</p>
        </div>
        <div className="review-controls">
          {subjects.length > 1 && (
            <select className="input-field review-subject" value={subject} onChange={(e) => { setSubject(e.target.value); setLimit(PAGE); }} aria-label="Subject">
              <option value="">All subjects</option>
              {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          {filters && <div className="filter-chips" style={{ marginBottom: 0 }}>
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className={`filter-chip ${filter === f.id ? 'active' : ''}`} onClick={() => { setFilter(f.id); setLimit(PAGE); }}>
                {f.label} <span className="text-dim">{count(f.id)}</span>
              </button>
            ))}
          </div>}
        </div>
      </header>

      <div className="review-list">
        {visible.length === 0 ? (
          <EmptyState compact icon={Check} title="Nothing here" message="No questions in this group." />
        ) : visible.slice(0, limit).map((r) => (
          <article key={r.question_id} className={`review-item is-${r.status}`}>
            <div className="review-meta">
              <span className="review-num">Q{r.number}</span>
              <span className={`badge ${BADGE[r.status]}`}>{NAMES[r.status]}</span>
              {(r.topic || r.subject_name) && <span className="review-topic">{[r.subject_name, r.topic].filter(Boolean).join(' · ')}</span>}
              <ReportQuestion question={{ id: r.question_id, options: r.options }} attemptId={attemptId} compact />
            </div>
            <ReviewQuestion en={r.question_text_en} hi={r.question_text_hi} lang={lang} />
            <ul className="review-options">
              {r.options?.map((o) => {
                const isCorrect = o.key === r.correct_key;
                const isMine = o.key === r.selected_key;
                return (
                  <li key={o.key} className={isCorrect ? 'is-correct' : isMine ? 'is-wrong' : ''}>
                    <span className="review-key">{o.key}</span>
                    <Bilingual en={o.text_en} hi={o.text_hi} lang={lang} />
                    {(isCorrect || isMine) && (
                      <span className="review-tag">
                        {isCorrect ? <Check size={13} /> : <X size={13} />}
                        {isMine ? 'Your answer' : 'Correct answer'}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <Explanation en={r.explanation_en} hi={r.explanation_hi} lang={lang} />
            {role === 'student' && r.has_solution && (
              <SolutionCoach
                role={role}
                question={{ id: r.question_id, question_text_en: r.question_text_en, question_text_hi: r.question_text_hi }}
                lang={lang}
                reviewing
              />
            )}
            <ReportStatus report={reports.get(r.question_id)} />
          </article>
        ))}
      </div>

      {visible.length > limit && (
        <div className="review-more">
          <button type="button" className="btn btn-secondary" onClick={() => setLimit(limit + PAGE)}>
            Show more ({visible.length - limit} left)
          </button>
        </div>
      )}
    </section>
  );
}
