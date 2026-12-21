import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PenLine, ArrowRight } from 'lucide-react';
import api from '../../../services/api';
import { EmptyState, SkeletonList } from '../../ui/Layout';
import { useToast } from '../../ui/Feedback';
import VidyaAvatar from '../../common/exam/VidyaAvatar';
import WrittenSession from './WrittenSession';
import { toSlots, marksText } from './vidya';
import './written.css';

/* The written part of the board paper, laid out section by section as it is printed */
export default function WrittenHome() {
  const toast = useToast();
  const [questions, setQuestions] = useState(null);
  const [subjectId, setSubjectId] = useState(null);
  const [openAt, setOpenAt] = useState(null); // slot key

  const load = useCallback(() => api.get('/student/written')
    .then((res) => setQuestions(res.data.data.questions))
    .catch((err) => {
      setQuestions([]);
      toast.error(err.response?.data?.message || 'Could not load written questions');
    }), [toast]);

  useEffect(() => { load(); }, [load]);

  const slots = useMemo(() => toSlots(questions || []), [questions]);
  const subjects = useMemo(
    () => [...new Map((questions || []).map((q) => [q.subject_id, q.subject])).entries()],
    [questions],
  );
  const activeId = subjectId ?? subjects[0]?.[0];
  const mine = slots.filter((s) => s.subjectId === activeId);
  const sections = [...new Set(mine.map((s) => s.marks))].sort((a, b) => a - b);
  const total = mine.reduce((sum, s) => sum + s.marks, 0);
  const got = mine.reduce((sum, s) => sum + (s.awarded || 0), 0);
  const done = mine.filter((s) => s.awarded !== null).length;
  const next = mine.find((s) => s.awarded === null) || mine.find((s) => s.awarded < s.marks);

  if (questions === null) return <SkeletonList rows={4} height={110} />;
  if (!questions.length) {
    return <EmptyState icon={PenLine} title="No written questions yet" message="They will appear here as soon as they are added." />;
  }

  return (
    <div className="vd fade-up">
      {openAt && (
        <WrittenSession
          slots={mine}
          startKey={openAt}
          onMarked={load}
          onExit={() => setOpenAt(null)}
        />
      )}

      <section className="vd-hero">
        <VidyaAvatar size={64} />
        <div className="vd-hero-copy">
          <h1>Write it on paper. Check it with Vidya.</h1>
          <p className="hindi">कॉपी में उत्तर लिखिए, फिर विद्या के साथ मिलाकर अंक जाँचिए।</p>
          {next && (
            <button type="button" className="vd-go" onClick={() => setOpenAt(next.key)}>
              {done ? 'Continue with' : 'Start with'} {next.label} <span>{next.marks} mark{next.marks > 1 ? 's' : ''}</span> <ArrowRight size={16} />
            </button>
          )}
        </div>
        <div className="vd-tally" aria-label={`${marksText(got)} of ${total} marks collected`}>
          <strong>{marksText(got)}</strong>
          <span>out of {total}</span>
          <small>{done} of {mine.length} questions marked</small>
        </div>
      </section>

      <div className="vd-subjects" role="group" aria-label="Subject">
        {subjects.map(([id, name]) => (
          <button key={id} type="button" className={id === activeId ? 'active' : ''} onClick={() => setSubjectId(id)} aria-pressed={id === activeId}>
            {name.replace(/^Class \d+ /, '')}
          </button>
        ))}
        <span className="vd-source">{mine[0]?.choices[0].source}</span>
      </div>

      <div className="vd-paper">
        {sections.map((marks) => {
          const row = mine.filter((s) => s.marks === marks);
          return (
            <section key={marks} className="vd-section">
              <header>
                <h2>{marks} mark{marks > 1 ? 's' : ''} each</h2>
                <p>{marks === 1 ? 'One-word answers' : `${row.length} question${row.length > 1 ? 's' : ''}`}</p>
              </header>
              <div className="vd-tiles">
                {row.map((s) => {
                  const state = s.awarded === null ? 'new' : s.awarded === s.marks ? 'full' : 'part';
                  return (
                    <button key={s.key} type="button" className={`vd-tile is-${state}`} onClick={() => setOpenAt(s.key)}>
                      <b>{s.label}</b>
                      <span>{s.choices[0].topic}{s.choices.length > 1 ? ' · either one' : ''}</span>
                      {s.awarded !== null && (
                        <em aria-label={`You gave yourself ${marksText(s.awarded)} of ${s.marks}`}>{marksText(s.awarded)}/{s.marks}</em>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <p className="vd-note">Marks here are your own marking against the model answer, so treat them as an estimate.</p>
    </div>
  );
}
