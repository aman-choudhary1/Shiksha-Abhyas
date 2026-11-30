import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Check, ClipboardList, Clock, MinusCircle, Target, Trophy, X } from 'lucide-react';
import { ScoreRing } from '../../ui/Charts';
import { EmptyState } from '../../ui/Layout';
import Bilingual from './QuestionText';

const PAGE = 20;
const CONFETTI_COLORS = ['#4F46E5', '#059669', '#D97706', '#E11D48', '#0284C7', '#A855F7'];

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'correct', label: 'Correct' },
  { id: 'wrong', label: 'Wrong' },
  { id: 'skipped', label: 'Skipped' },
];

function Confetti() {
  // Deterministic spread, so rendering stays pure
  const pieces = Array.from({ length: 60 }, (_, i) => ({
    left: (i * 37) % 100,
    delay: (i % 12) * 0.09,
    duration: 2.2 + (i % 5) * 0.35,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    spin: (i % 2 ? 1 : -1) * (360 + (i % 7) * 60),
  }));
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={i}
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            '--spin': `${p.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

const verdict = (pct) => {
  if (pct >= 80) return { title: 'Outstanding!', text: 'You have a strong command of this paper.' };
  if (pct >= 60) return { title: 'Great work!', text: 'A little more revision and you will master it.' };
  if (pct >= 40) return { title: 'Good attempt', text: 'Review the wrong answers below and try again.' };
  return { title: 'Keep practising', text: 'Go through the answers below. The next attempt will be better.' };
};

export default function ExamResult({ result, test, questions, lang, onResults, onTests }) {
  const [filter, setFilter] = useState('wrong');
  const [limit, setLimit] = useState(PAGE);

  const rows = useMemo(() => {
    const byId = new Map((result.review || []).map((r) => [String(r.question_id), r]));
    return questions.map((q, i) => {
      const r = byId.get(String(q.id)) || {};
      const status = !r.selected_key ? 'skipped' : r.is_correct ? 'correct' : 'wrong';
      return { q, number: i + 1, selected: r.selected_key, correct: r.correct_key, status };
    });
  }, [result, questions]);

  const count = (id) => (id === 'all' ? rows.length : rows.filter((r) => r.status === id).length);
  const visible = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
  const pct = Math.round(Number(result.percentage) || 0);
  const v = verdict(pct);
  const time = result.timeTakenSec || 0;

  const stats = [
    { icon: Target, label: 'Marks', value: `${result.score}/${result.totalMarks}`, tone: 'primary' },
    { icon: Check, label: 'Correct', value: count('correct'), tone: 'good' },
    { icon: X, label: 'Wrong', value: count('wrong'), tone: 'bad' },
    { icon: MinusCircle, label: 'Skipped', value: count('skipped'), tone: 'muted' },
    { icon: Clock, label: 'Time taken', value: `${Math.floor(time / 60)}m ${time % 60}s`, tone: 'info' },
  ];

  return (
    <div className="result-scroll">
      {pct >= 60 && <Confetti />}
      <div className="result-wrap">
        <motion.section
          className={`result-hero ${pct >= 60 ? 'is-good' : ''}`}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="hero">
            <div className="hero-copy">
              <div className="hero-date">Test submitted · {test?.title}</div>
              <h1>
                {pct >= 60 ? <Trophy size={24} /> : <BarChart3 size={24} />} {v.title}
              </h1>
              <p>{v.text}</p>
              <div className="hero-actions">
                <button type="button" className="btn btn-hero" onClick={onTests}><ClipboardList size={15} /> More tests</button>
                <button type="button" className="btn btn-hero-ghost" onClick={onResults}><BarChart3 size={15} /> All results</button>
              </div>
            </div>
            <div className="hero-aside"><ScoreRing value={pct} size={140} label="Score" /></div>
          </div>
        </motion.section>

        <div className="result-stats">
          {stats.map((s, i) => {
            const StatIcon = s.icon;
            return (
              <motion.div
                key={s.label}
                className={`rstat is-${s.tone}`}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.08 }}
              >
                <span className="rstat-icon"><StatIcon size={16} /></span>
                <strong>{s.value}</strong>
                <span>{s.label}</span>
              </motion.div>
            );
          })}
        </div>

        <section className="card">
          <header className="card-header review-head">
            <div>
              <h2 className="card-title">Answer review</h2>
              <p className="card-subtitle">See the correct answer for every question</p>
            </div>
            <div className="filter-chips" style={{ marginBottom: 0 }}>
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`filter-chip ${filter === f.id ? 'active' : ''}`}
                  onClick={() => { setFilter(f.id); setLimit(PAGE); }}
                >
                  {f.label} <span className="text-dim">{count(f.id)}</span>
                </button>
              ))}
            </div>
          </header>

          <div className="review-list">
            {visible.length === 0 ? (
              <EmptyState compact icon={Check} title="Nothing here" message="No questions in this group." />
            ) : visible.slice(0, limit).map((r) => (
              <article key={r.q.id} className={`review-item is-${r.status}`}>
                <div className="review-meta">
                  <span className="review-num">Q{r.number}</span>
                  <span className={`badge ${r.status === 'correct' ? 'badge-success' : r.status === 'wrong' ? 'badge-danger' : 'badge-muted'}`}>
                    {r.status === 'correct' ? 'Correct' : r.status === 'wrong' ? 'Wrong' : 'Skipped'}
                  </span>
                </div>
                <Bilingual className="review-q" en={r.q.question_text_en} hi={r.q.question_text_hi} lang={lang} />
                <ul className="review-options">
                  {r.q.options?.map((o) => {
                    const isCorrect = o.key === r.correct;
                    const isMine = o.key === r.selected;
                    return (
                      <li key={o.key} className={isCorrect ? 'is-correct' : isMine ? 'is-wrong' : ''}>
                        <span className="review-key">{o.key}</span>
                        <Bilingual en={o.text_en} hi={o.text_hi} lang={lang} />
                        {(isCorrect || isMine) && (
                          <span className="review-tag">
                            {isCorrect ? <Check size={13} /> : <X size={13} />}
                            {isCorrect && isMine ? 'Your answer' : isCorrect ? 'Correct answer' : 'Your answer'}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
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
      </div>
    </div>
  );
}
