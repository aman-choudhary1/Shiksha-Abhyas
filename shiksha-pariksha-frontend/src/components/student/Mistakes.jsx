import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PartyPopper, Play, RotateCcw } from 'lucide-react';
import api from '../../services/api';
import PracticeSession from '../common/PracticeSession';
import ReviewList from '../common/exam/ReviewList';
import { LangSwitch } from '../common/exam/ReadingTools';
import useExamPrefs from '../common/exam/useExamPrefs';
import WrittenSession from './written/WrittenSession';
import { toSlots, marksText } from './written/vidya';
import { PageHeader, EmptyState, SkeletonList } from '../ui/Layout';
import { useToast } from '../ui/Feedback';
import '../common/Practice.css';
import '../common/ExamTheme.css';
import '../common/Results.css';
import './written/written.css';

const ROUND = 20;

/* Everything that went wrong, in one place: multiple choice answers and lost written marks */
export default function Mistakes() {
  const toast = useToast();
  const { lang, setLang } = useExamPrefs();
  const [data, setData] = useState(null);
  const [session, setSession] = useState(null);
  const [writtenAt, setWrittenAt] = useState(null); // slot key
  const [round, setRound] = useState([]); // written slots fixed while the session is open
  const [starting, setStarting] = useState(false);

  const load = useCallback(() => Promise.all([api.get('/student/practice/mistakes'), api.get('/student/written')])
    .then(([mcq, written]) => setData({ questions: mcq.data.data.questions, written: written.data.data.questions }))
    .catch((err) => {
      setData((d) => d || { questions: [], written: [], failed: true });
      toast.error(err.response?.data?.message || 'Could not load your mistakes');
    }), [toast]);

  useEffect(() => { load(); }, [load]);

  const lost = useMemo(
    () => toSlots(data?.written || []).filter((s) => s.awarded !== null && s.awarded < s.marks),
    [data],
  );

  const revise = async () => {
    setStarting(true);
    try {
      const res = await api.get('/student/practice/questions', { params: { mode: 'wrong', limit: ROUND } });
      const questions = res.data.data.questions;
      if (questions.length) setSession({ key: Date.now(), questions });
      else toast.info('Nothing to revise right now.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start revision');
    } finally {
      setStarting(false);
    }
  };

  const close = () => { setSession(null); load(); };

  const header = (
    <PageHeader
      title="My Mistakes"
      subtitle="मेरी गलतियाँ: understand them, try again, and watch this list shrink."
      actions={<LangSwitch lang={lang} onChange={setLang} />}
    />
  );

  if (!data) return <div className="fade-up">{header}<SkeletonList rows={4} height={110} /></div>;

  const count = data.questions.length;

  return (
    <div className="fade-up results-page">
      {session && (
        <PracticeSession
          key={session.key}
          role="student"
          title="Revising my mistakes"
          questions={session.questions}
          onExit={close}
          onAgain={() => { close(); revise(); }}
        />
      )}
      {writtenAt && (
        <div className="vd">
          <WrittenSession slots={round} startKey={writtenAt} onMarked={load} onExit={() => setWrittenAt(null)} backLabel="Back to my mistakes" />
        </div>
      )}

      {header}

      {data.failed ? (
        <EmptyState icon={RotateCcw} title="Could not load" message="Check your connection and open this page again." />
      ) : !count && !lost.length ? (
        <EmptyState icon={PartyPopper} title="No mistakes to revise" message="Wrong answers and lost written marks will appear here." />
      ) : (
        <>
          {count > 0 && (
            <section className="wrong-card">
              <span className="wrong-icon"><RotateCcw size={24} /></span>
              <div>
                <h2>{count} question{count > 1 ? 's' : ''} to fix</h2>
                <p>Answer one correctly and it leaves this list.</p>
              </div>
              <button type="button" className="btn btn-primary" onClick={revise} disabled={starting}>
                <Play size={15} /> {starting ? 'Loading…' : 'Try them again'}
              </button>
            </section>
          )}

          {lost.length > 0 && (
            <section className="vd vd-paper">
              <div className="vd-section">
                <header>
                  <h2>Written: marks you lost</h2>
                  <p>{lost.length} question{lost.length > 1 ? 's' : ''}</p>
                </header>
                <div className="vd-tiles">
                  {lost.map((s) => (
                    <button key={s.key} type="button" className="vd-tile is-part" onClick={() => { setRound(lost); setWrittenAt(s.key); }}>
                      <b>{s.label}</b>
                      <span>{s.choices[0].topic} · {s.choices[0].subject.replace(/^Class \d+ /, '')}</span>
                      <em>{marksText(s.awarded)}/{s.marks}</em>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {count > 0 && (
            <ReviewList rows={data.questions} lang={lang} role="student" filters={false} title="Understand each one" />
          )}
        </>
      )}
    </div>
  );
}
