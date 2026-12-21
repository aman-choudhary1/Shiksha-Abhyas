import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, LogOut, RotateCcw, X, PartyPopper } from 'lucide-react';
import api from '../../services/api';
import Fullscreen from './exam/Fullscreen';
import Bilingual from './exam/QuestionText';
import QuestionBody from './exam/QuestionBody';
import Explanation from './exam/Explanation';
import ReviewList from './exam/ReviewList';
import { LangSwitch, TextSize } from './exam/ReadingTools';
import useExamPrefs from './exam/useExamPrefs';
import ReportQuestion from './exam/ReportQuestion';
import SolutionCoach from './exam/SolutionCoach';
import { ScoreRing } from '../ui/Charts';
import { useToast } from '../ui/Feedback';

/* One question at a time, untimed, with the answer and explanation straight away */
export default function PracticeSession({ role, title, questions, onExit, onAgain }) {
  const toast = useToast();
  const { lang, setLang, scale, setScale } = useExamPrefs();
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState({}); // question id -> { selected_key, ...check result }
  const [checking, setChecking] = useState(null);
  const [finished, setFinished] = useState(false);
  const busy = useRef(false);
  const areaRef = useRef(null);

  const total = questions.length;
  const q = questions[index];
  const answer = done[q.id];
  const answered = Object.keys(done).length;
  const correct = Object.values(done).filter((d) => d.is_correct).length;
  const hasBoth = questions.some((x) => x.question_text_en && x.question_text_hi);

  const choose = useCallback(async (key) => {
    if (busy.current || done[q.id]) return;
    busy.current = true;
    setChecking(key);
    try {
      const res = await api.post(`/${role}/practice/check`, { question_id: q.id, selected_key: key });
      setDone((d) => ({ ...d, [q.id]: { selected_key: key, ...res.data.data } }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not check the answer. Try again.');
    } finally {
      busy.current = false;
      setChecking(null);
    }
  }, [q, done, role, toast]);

  const next = useCallback(() => {
    if (index < total - 1) {
      setIndex(index + 1);
      areaRef.current?.scrollTo({ top: 0 });
    } else {
      setFinished(true);
    }
  }, [index, total]);

  useEffect(() => {
    if (finished) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || document.querySelector('.report-card, .vt')) return;
      const k = e.key.toLowerCase();
      const mapped = { 1: 'A', 2: 'B', 3: 'C', 4: 'D', a: 'A', b: 'B', c: 'C', d: 'D' }[k];
      if (mapped) choose(mapped);
      else if (k === 'arrowright') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, choose, next]);

  if (finished) {
    const pct = answered ? Math.round((correct / answered) * 100) : 0;
    const rows = questions
      .filter((x) => done[x.id])
      .map((x) => ({ ...x, question_id: x.id, ...done[x.id] }));
    return (
      <Fullscreen scale={scale}>
        <div className="result-scroll">
          <div className="result-wrap">
            <section className="practice-summary">
              <ScoreRing value={pct} size={120} label="Correct" />
              <div>
                <h1><PartyPopper size={22} /> Practice finished</h1>
                <p>{answered ? `${correct} of ${answered} correct.` : 'No questions answered.'} {total - answered > 0 && `${total - answered} skipped.`}</p>
                <div className="practice-actions">
                  <button type="button" className="btn btn-primary" onClick={onAgain}><RotateCcw size={15} /> Practise more</button>
                  <button type="button" className="btn btn-secondary" onClick={onExit}>Back to practice</button>
                </div>
              </div>
            </section>
            {rows.length > 0 && <ReviewList rows={rows} lang={lang} title="What you answered" role={role} />}
          </div>
        </div>
      </Fullscreen>
    );
  }

  return (
    <Fullscreen scale={scale}>
      <header className="exam-header">
        <div className="exam-heading">
          <button type="button" className="exam-icon-btn" onClick={answered ? () => setFinished(true) : onExit} title="Finish practice" aria-label="Finish practice">
            <LogOut size={17} />
          </button>
          <div style={{ minWidth: 0 }}>
            <h1 className="exam-title" title={title}>{title}</h1>
            <div className="exam-sub"><span>{correct} correct of {answered} answered</span></div>
          </div>
        </div>
        <div className="exam-tools">
          {hasBoth && <LangSwitch lang={lang} onChange={setLang} />}
          <TextSize scale={scale} onChange={setScale} />
        </div>
        <div className="exam-progress" aria-hidden="true">
          <motion.div animate={{ width: `${(answered / total) * 100}%` }} />
        </div>
      </header>

      <main className="exam-main practice-main">
        <div className="exam-scroll" ref={areaRef}>
          <motion.article key={q.id} className="question-card" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
            <div className="question-meta">
              <span className="q-number"><span className="q-label">Question</span> <b>{index + 1}</b><em> / {total}</em></span>
              <span className="review-topic">{[q.subject_name, q.topic].filter(Boolean).join(' · ')}</span>
              <ReportQuestion question={q} context="practice" />
            </div>
            <QuestionBody en={q.question_text_en} hi={q.question_text_hi} lang={lang}>

            <div className="options">
              {q.options?.map((o) => {
                const isCorrect = answer && o.key === answer.correct_key;
                const isWrong = answer && o.key === answer.selected_key && !answer.is_correct;
                return (
                  <button
                    type="button"
                    key={o.key}
                    className={`option ${isCorrect ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''} ${checking === o.key ? 'selected' : ''}`}
                    onClick={() => choose(o.key)}
                    disabled={Boolean(answer) || checking !== null}
                  >
                    <span className="option-key">{o.key}</span>
                    <Bilingual className="option-text" en={o.text_en} hi={o.text_hi} lang={lang} />
                    <span className="option-check" aria-hidden="true">
                      {isCorrect && <Check size={14} strokeWidth={3} />}
                      {isWrong && <X size={14} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>

            {q.has_solution && <SolutionCoach key={q.id} role={role} question={q} lang={lang} />}

            {answer && (
              <div role="status">
                <div className={`practice-verdict ${answer.is_correct ? 'is-good' : 'is-bad'}`}>
                  {answer.is_correct ? <><Check size={16} /> Correct!</> : <><X size={16} /> Not quite. The correct answer is {answer.correct_key}.</>}
                </div>
                <Explanation en={answer.explanation_en} hi={answer.explanation_hi} lang={lang} />
              </div>
            )}
            </QuestionBody>
          </motion.article>
        </div>

        <footer className="exam-footer">
          <button type="button" className="btn btn-secondary" onClick={() => setFinished(true)}>Finish</button>
          <button type="button" className={`btn footer-next ${answer ? 'btn-primary' : 'btn-ghost'}`} onClick={next}>
            {index === total - 1 ? 'See summary' : answer ? 'Next question' : 'Skip'} <ArrowRight size={15} />
          </button>
        </footer>
      </main>
    </Fullscreen>
  );
}
