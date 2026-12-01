import React, { useMemo } from 'react';
import { ProgressBar } from '../../ui/Layout';
import { statusOf } from './reviewStatus';
import '../TakeTest.css';

/* Score per subject, shown when a paper covers more than one */
export default function SubjectBreakdown({ rows }) {
  const subjects = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      const name = r.subject_name || 'Other';
      const s = map.get(name) || { name, total: 0, correct: 0 };
      s.total += 1;
      if (statusOf(r) === 'correct') s.correct += 1;
      map.set(name, s);
    });
    return [...map.values()];
  }, [rows]);

  if (subjects.length < 2) return null;
  return (
    <section className="card">
      <header className="card-header">
        <div>
          <h2 className="card-title">Subject-wise result</h2>
          <p className="card-subtitle">Correct answers in each subject</p>
        </div>
      </header>
      <div className="subject-grid">
        {subjects.map((s) => (
          <div key={s.name} className="subject-score">
            <div><strong title={s.name}>{s.name}</strong><span>{s.correct}/{s.total}</span></div>
            <ProgressBar value={(s.correct / s.total) * 100} />
          </div>
        ))}
      </div>
    </section>
  );
}
