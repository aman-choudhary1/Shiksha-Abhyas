import React, { useCallback, useEffect, useState } from 'react';
import { BookOpenCheck, PlayCircle, Play, RotateCcw, Search } from 'lucide-react';
import api from '../../services/api';
import PracticeSession from './PracticeSession';
import ExamTour from './exam/ExamTour';
import Fullscreen from './exam/Fullscreen';
import { PageHeader, EmptyState, SkeletonList, ProgressBar, SearchInput } from '../ui/Layout';
import { useToast } from '../ui/Feedback';
import './Practice.css';

const SIZES = [10, 20, 30];

export default function Practice({ role = 'student' }) {
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [size, setSize] = useState(10);
  const [search, setSearch] = useState('');
  const [starting, setStarting] = useState('');
  const [session, setSession] = useState(null);
  const [tour, setTour] = useState(false);

  const load = useCallback(() => api.get(`/${role}/practice/overview`)
    .then((res) => setOverview(res.data.data))
    .catch((err) => toast.error(err.response?.data?.message || 'Failed to load practice'))
    .finally(() => setLoading(false)), [role, toast]);

  useEffect(() => { load(); }, [load]);

  const start = async (id, title, params) => {
    setStarting(id);
    try {
      const res = await api.get(`/${role}/practice/questions`, { params: { limit: size, ...params } });
      const questions = res.data.data.questions;
      if (!questions.length) {
        toast.info('No questions available here right now.');
        return;
      }
      setSession({ key: Date.now(), id, title, params, questions });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start practice');
    } finally {
      setStarting('');
    }
  };

  const close = () => { setSession(null); load(); };

  const subjects = overview?.subjects || [];
  const term = search.trim().toLowerCase();
  const visible = term
    ? subjects.filter((s) => s.subject.toLowerCase().includes(term) || s.topics.some((t) => t.topic.toLowerCase().includes(term)))
    : subjects;
  const hasTopics = subjects.some((s) => s.topics.length);
  const wrong = overview?.wrongTotal || 0;

  return (
    <div className="fade-up">
      {session && (
        <PracticeSession
          key={session.key}
          role={role}
          title={session.title}
          questions={session.questions}
          onExit={close}
          onAgain={() => { setSession(null); load(); start(session.id, session.title, session.params); }}
        />
      )}

      {tour && <Fullscreen><ExamTour onClose={() => setTour(false)} finishLabel="Got it" /></Fullscreen>}

      <PageHeader
        title="Practice"
        subtitle="No timer. Every answer is checked at once, with an explanation where available."
        actions={
          <div className="practice-size" role="group" aria-label="Questions per round">
            <button type="button" className="btn btn-secondary btn-sm practice-guide" onClick={() => setTour(true)}>
              <PlayCircle size={15} /> How it works
            </button>
            <span>Questions per round</span>
            {SIZES.map((n) => (
              <button key={n} type="button" className={`filter-chip ${size === n ? 'active' : ''}`} onClick={() => setSize(n)} aria-pressed={size === n}>{n}</button>
            ))}
          </div>
        }
      />

      <section className={`wrong-card ${wrong ? '' : 'is-empty'}`}>
        <span className="wrong-icon"><RotateCcw size={24} /></span>
        <div>
          <h2>Revise your wrong questions</h2>
          <p>
            {loading ? 'Checking your answers…'
              : wrong ? `${wrong} question${wrong > 1 ? 's' : ''} to fix. Answer one correctly and it leaves this list.`
              : 'Nothing to revise. Questions you get wrong in tests or practice will appear here.'}
          </p>
        </div>
        <button type="button" className="btn btn-primary" disabled={!wrong || starting !== ''} onClick={() => start('wrong', 'Revising wrong questions', { mode: 'wrong' })}>
          <Play size={15} /> {starting === 'wrong' ? 'Loading…' : `Revise ${Math.min(size, wrong) || ''}`}
        </button>
      </section>

      <div className="practice-head">
        <h2>{hasTopics ? 'Practise by subject and topic' : 'Practise by subject'}</h2>
        <SearchInput value={search} onChange={setSearch} placeholder="Search subject or topic…" />
      </div>

      {loading ? (
        <SkeletonList rows={4} height={110} />
      ) : subjects.length === 0 ? (
        <EmptyState icon={BookOpenCheck} title="No questions yet" message="Practice opens as soon as questions are added." />
      ) : visible.length === 0 ? (
        <EmptyState compact icon={Search} title="No match" message="Try a different search." />
      ) : (
        <div className="subject-cards">
          {visible.map((s) => {
            const id = `s${s.subject_id}`;
            const topics = term && !s.subject.toLowerCase().includes(term)
              ? s.topics.filter((t) => t.topic.toLowerCase().includes(term))
              : s.topics;
            return (
              <article key={s.subject_id} className="subject-card">
                <header>
                  <h3>{s.subject}</h3>
                  <span>{s.total} questions</span>
                </header>
                <div className="subject-progress">
                  <ProgressBar value={(s.attempted / s.total) * 100} tone="var(--clr-primary)" />
                  <small>{s.attempted} attempted</small>
                </div>
                {topics.length > 0 && (
                  <div className="topic-chips">
                    {topics.map((t) => (
                      <button
                        key={t.topic}
                        type="button"
                        disabled={starting !== ''}
                        onClick={() => start(`${id}:${t.topic}`, t.topic, { mode: 'topic', subject_id: s.subject_id, topic: t.topic })}
                      >
                        {t.topic}<em>{t.total}</em>
                      </button>
                    ))}
                  </div>
                )}
                <footer>
                  <button type="button" className="btn btn-primary btn-sm" disabled={starting !== ''} onClick={() => start(id, s.subject, { mode: 'topic', subject_id: s.subject_id })}>
                    <Play size={13} /> {starting === id ? 'Loading…' : 'Practise'}
                  </button>
                  {s.wrong > 0 && (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={starting !== ''} onClick={() => start(`w${s.subject_id}`, `Wrong questions · ${s.subject}`, { mode: 'wrong', subject_id: s.subject_id })}>
                      <RotateCcw size={13} /> Wrong ({s.wrong})
                    </button>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
