import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CloudOff,
  Eraser,
  Flag,
  LayoutGrid,
  Loader2,
  LogOut,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { useToast, useConfirm } from '../ui/Feedback';
import useAnswerSync from './exam/useAnswerSync';
import ExamIntro from './exam/ExamIntro';
import ExamResult from './exam/ExamResult';
import Bilingual from './exam/QuestionText';
import QuestionBody from './exam/QuestionBody';
import Fullscreen from './exam/Fullscreen';
import { LangSwitch, TextSize } from './exam/ReadingTools';
import useExamPrefs from './exam/useExamPrefs';
import ReportQuestion from './exam/ReportQuestion';
import StrictGate from './exam/strict/StrictGate';
import StrictLock from './exam/strict/StrictLock';
import useStrictExam, { exitFullscreen } from './exam/strict/useStrictExam';
import './TakeTest.css';
import './ExamTheme.css';
import './ExamPro.css';

const PALETTE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Unanswered' },
  { id: 'marked', label: 'Marked' },
];

function formatTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

const slide = {
  enter: (dir) => ({ opacity: 0, x: dir * 48 }),
  center: { opacity: 1, x: 0 },
  exit: (dir) => ({ opacity: 0, x: dir * -48 }),
};

/* exam: a strict exam from the teachers' Exam Centre (full screen, warnings, once) */
export default function TakeTest({ role = 'student', exam = false }) {
  const { testId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();

  const [phase, setPhase] = useState('loading'); // loading | intro | exam | result | error
  const [error, setError] = useState('');
  const [test, setTest] = useState(null);
  const [starting, setStarting] = useState(false);
  const [attemptId, setAttemptId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [position, setPosition] = useState({ index: 0, dir: 1 });
  const [answers, setAnswers] = useState({});
  const [marked, setMarked] = useState({});
  const [visited, setVisited] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const { lang, setLang, scale, setScale } = useExamPrefs();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteFilter, setPaletteFilter] = useState('all');
  const [showSubmit, setShowSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [limit, setLimit] = useState(3);
  const [startWarnings, setStartWarnings] = useState(0);
  const [resumed, setResumed] = useState(false);

  const sync = useAnswerSync(role, attemptId);
  const deadline = useRef(0);
  const shownAt = useRef(0);
  const submittingRef = useRef(false);
  const stopStrict = useRef(null);
  const retryTimer = useRef(null);
  const warned = useRef(false);
  const paletteRef = useRef(null);
  const areaRef = useRef(null);
  const touch = useRef(null);

  const { index } = position;
  const current = questions[index];
  const backToTests = useCallback(() => navigate(exam ? `/${role}/exam-centre` : `/${role}/tests`), [navigate, role, exam]);

  // 1. Test details for the instruction screen (the clock has not started yet)
  useEffect(() => {
    let active = true;
    api.get(exam ? `/${role}/exams` : `/${role}/tests?limit=200`)
      .then((res) => {
        if (!active) return;
        const d = res.data.data || {};
        const found = ((exam ? d.exams : d.tests) || []).find((t) => String(t.id) === String(testId));
        if (exam && d.warningLimit) setLimit(d.warningLimit);
        setTest(found || null);
        setPhase('intro');
      })
      .catch(() => active && setPhase('intro'));
    return () => { active = false; };
  }, [role, testId, exam]);

  useEffect(() => () => clearTimeout(retryTimer.current), []);

  // 2. Start or resume the attempt. An exam waits for `hold` (its countdown) before showing the paper.
  const start = async (hold) => {
    setStarting(true);
    try {
      const startRes = await api.post(`/${role}/attempts/start`, exam ? { test_id: testId, exam: true } : { test_id: testId });
      const { attemptId: id, test: meta, resumed: wasResumed } = startRes.data.data;
      const qRes = await api.get(`/${role}/attempts/${id}/questions`);
      const list = qRes.data.data.questions || [];

      const saved = {};
      list.forEach((q) => { if (q.selected_key) saved[q.id] = q.selected_key; });
      let flags = {};
      try { flags = JSON.parse(localStorage.getItem(`sp_marked_${id}`)) || {}; } catch { /* ignore */ }

      // Remaining time follows the server, so refreshing does not reset it
      const remaining = Math.max(0, (meta.duration_mins || 30) * 60 - (qRes.data.data.elapsedSec || 0));
      deadline.current = Date.now() + remaining * 1000;
      shownAt.current = Date.now();

      const firstOpen = list.findIndex((q) => !saved[q.id]);
      setTest((t) => ({ ...t, ...meta }));
      setAttemptId(id);
      setQuestions(list);
      setAnswers(saved);
      setMarked(flags);
      setPosition({ index: Object.keys(saved).length && firstOpen > 0 ? firstOpen : 0, dir: 1 });
      setTimeLeft(remaining);
      if (exam) {
        setStartWarnings(qRes.data.data.attempt?.violations || 0);
        setResumed(Boolean(wasResumed));
        // The deadline is already fixed, so the countdown uses up its few seconds of exam time
        if (hold) await hold;
        shownAt.current = Date.now();
      }
      setPhase('exam');
    } catch (err) {
      if (exam) exitFullscreen();
      setError(err.response?.data?.message || 'Failed to load the test. Please try again.');
      setPhase('error');
    } finally {
      setStarting(false);
    }
  };

  // 3. Submit (manual, or automatic when time is over)
  const submit = useCallback(async function run(auto = false) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const unsaved = await sync.flush();
      if (unsaved > 0 && !auto) {
        const go = await confirm({
          title: `${unsaved} answer(s) are not saved`,
          message: 'They could not reach the server and will not be counted. Check your connection and try again, or submit without them.',
          confirmLabel: 'Submit anyway',
          cancelLabel: 'Go back',
          danger: true,
        });
        if (!go) return;
      }
      const res = await api.post(`/${role}/attempts/${attemptId}/submit`, exam ? { reason: auto ? 'time' : 'manual' } : undefined);
      localStorage.removeItem(`sp_marked_${attemptId}`);
      stopStrict.current?.();
      setResult(res.data.data);
      setShowSubmit(false);
      setPhase('result');
      if (auto) toast.info('Time is over. Your test was submitted.');
    } catch (err) {
      const status = err.response?.status;
      if (status === 400 || status === 409) {
        toast.info('This test was already submitted.');
        navigate(`/${role}/results`);
        return;
      }
      toast.error(auto
        ? 'Time is over, but the test could not be submitted. Retrying…'
        : err.response?.data?.message || 'Could not submit. Check your connection and try again.');
      if (auto) retryTimer.current = setTimeout(() => run(true), 5000);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [attemptId, role, sync, confirm, toast, navigate, exam]);

  // 3b. Strict exam: warnings, blocked keys, and the server submitting the paper at the limit
  const blockedAt = useRef(0);
  const onBlocked = useCallback((what) => {
    if (Date.now() - blockedAt.current < 2500) return;
    blockedAt.current = Date.now();
    toast.info(what);
  }, [toast]);
  const onServerSubmit = useCallback((res) => {
    submittingRef.current = true;
    setShowSubmit(false);
    if (attemptId) localStorage.removeItem(`sp_marked_${attemptId}`);
    if (!res) { navigate(`/${role}/results`); return; }
    setResult(res);
    setPhase('result');
    toast.error(`Your paper was submitted after ${res.violations || limit} warnings.`);
  }, [attemptId, navigate, role, toast, limit]);
  const strict = useStrictExam({
    active: exam && phase === 'exam',
    attemptId,
    limit,
    initial: startWarnings,
    resumed,
    onSubmitted: onServerSubmit,
    onBlocked,
  });
  useEffect(() => { stopStrict.current = strict.stop; }, [strict.stop]);
  // Full screen ends with the exam
  useEffect(() => { if (exam && phase === 'result') exitFullscreen(); }, [exam, phase]);
  useEffect(() => () => { if (exam) exitFullscreen(); }, [exam]);

  const submitRef = useRef(submit);
  useEffect(() => { submitRef.current = submit; }, [submit]);

  // 4. Countdown based on a fixed deadline (does not drift in background tabs)
  useEffect(() => {
    if (phase !== 'exam') return undefined;
    let done = false;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0 && !done) {
        done = true;
        submitRef.current(true);
      }
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 500);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [phase]);

  useEffect(() => {
    if (phase === 'exam' && !warned.current && timeLeft > 0 && timeLeft <= 300 && (test?.duration_mins || 0) > 5) {
      warned.current = true;
      toast.warning('Less than 5 minutes left.');
    }
  }, [phase, timeLeft, test, toast]);

  // 5. Warn before closing the tab during an exam
  useEffect(() => {
    if (phase !== 'exam') return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);

  useEffect(() => {
    if (attemptId && phase === 'exam') localStorage.setItem(`sp_marked_${attemptId}`, JSON.stringify(marked));
  }, [marked, attemptId, phase]);

  const goTo = useCallback((next) => {
    if (next < 0 || next >= questions.length || next === index) return;
    if (current) setVisited((v) => ({ ...v, [current.id]: true }));
    shownAt.current = Date.now();
    setPosition({ index: next, dir: next > index ? 1 : -1 });
    setPaletteOpen(false);
    areaRef.current?.scrollTo({ top: 0 });
  }, [questions.length, index, current]);

  // Keep the current number visible in the palette
  useEffect(() => {
    paletteRef.current?.querySelector('.is-current')?.scrollIntoView({ block: 'nearest' });
  }, [index, paletteFilter]);

  const choose = useCallback((key) => {
    if (!current || submittingRef.current) return;
    if (answers[current.id] === key) return;
    setAnswers((prev) => ({ ...prev, [current.id]: key }));
    sync.save(current.id, key, Math.round((Date.now() - shownAt.current) / 1000));
  }, [current, answers, sync]);

  const clearChoice = () => {
    if (!current || !answers[current.id]) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[current.id];
      return next;
    });
    sync.save(current.id, null);
  };

  const toggleMark = useCallback(() => {
    if (current) setMarked((prev) => ({ ...prev, [current.id]: !prev[current.id] }));
  }, [current]);

  // Swipe left / right on phones to change the question
  const onTouchStart = (e) => {
    const t = e.touches[0];
    touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touch.current.x;
    const dy = t.clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) goTo(index + (dx < 0 ? 1 : -1));
  };

  // 6. Keyboard shortcuts
  useEffect(() => {
    if (phase !== 'exam' || showSubmit) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (document.querySelector('[role="alertdialog"], .report-card')) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft') goTo(index - 1);
      else if (k === 'arrowright') goTo(index + 1);
      else if (k === 'm') toggleMark();
      else {
        const mapped = { 1: 'A', 2: 'B', 3: 'C', 4: 'D', a: 'A', b: 'B', c: 'C', d: 'D' }[k];
        if (mapped && current?.options?.some((o) => o.key === mapped)) choose(mapped);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, showSubmit, index, current, goTo, choose, toggleMark]);

  const leave = async () => {
    const ok = await confirm({
      title: 'Leave the test?',
      message: 'Your answers stay saved and you can resume later, but the timer keeps running.',
      confirmLabel: 'Leave test',
      cancelLabel: 'Stay',
    });
    if (!ok) return;
    const unsaved = await sync.flush();
    if (unsaved) toast.warning(`${unsaved} answer(s) could not be saved.`);
    backToTests();
  };

  if (phase === 'loading' || phase === 'error' || phase === 'intro') {
    return (
      <Fullscreen>
        {phase === 'intro' && exam ? (
          <StrictGate test={test} limit={limit} starting={starting} onStart={start} onBack={backToTests} />
        ) : phase === 'intro' ? (
          <ExamIntro test={test} starting={starting} onStart={start} onBack={backToTests} />
        ) : (
          <div className="exam-center">
            {phase === 'loading' ? (
              <div className="exam-message"><div className="spinner" /><p className="text-muted">Loading test…</p></div>
            ) : (
              <div className="intro-card exam-message">
                <span className="exam-error-icon"><AlertTriangle size={26} /></span>
                <h2>Unable to start the test</h2>
                <p className="text-muted">{error}</p>
                <button type="button" className="btn btn-primary" onClick={backToTests}>{exam ? 'Back to Exam Centre' : 'Back to tests'}</button>
              </div>
            )}
          </div>
        )}
      </Fullscreen>
    );
  }

  if (phase === 'result') {
    return (
      <Fullscreen scale={scale}>
        <ExamResult
          result={result}
          test={test}
          role={role}
          questions={questions}
          lang={lang}
          onTests={backToTests}
          onResults={() => navigate(`/${role}/results`)}
          onPractice={() => navigate(`/${role}/practice`)}
        />
      </Fullscreen>
    );
  }

  const total = questions.length;
  const answered = questions.filter((q) => answers[q.id]).length;
  const markedCount = questions.filter((q) => marked[q.id]).length;
  const duration = (test?.duration_mins || 30) * 60;
  const timeTone = timeLeft <= 60 ? 'critical' : timeLeft <= 300 ? 'warning' : '';
  const ringLength = 2 * Math.PI * 15;
  const isMarked = current && marked[current.id];
  const hasBoth = questions.some((q) => q.question_text_en && q.question_text_hi);

  const paletteItems = questions
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => (paletteFilter === 'open' ? !answers[q.id] : paletteFilter === 'marked' ? marked[q.id] : true));

  // Subjects of this paper, in the order they first appear
  const subjectOf = (q) => q?.subject_name || 'Other';
  const sections = [];
  questions.forEach((q, i) => {
    let s = sections.find((x) => x.name === subjectOf(q));
    if (!s) { s = { name: subjectOf(q), first: i, total: 0, answered: 0 }; sections.push(s); }
    s.total += 1;
    if (answers[q.id]) s.answered += 1;
  });

  const openSection = (section) => {
    const open = questions.findIndex((q) => subjectOf(q) === section.name && !answers[q.id]);
    goTo(open >= 0 ? open : section.first);
  };

  const paletteGroups = sections.length > 1
    ? sections.map((s) => ({ name: s.name, items: paletteItems.filter(({ q }) => subjectOf(q) === s.name) })).filter((g) => g.items.length)
    : [{ name: '', items: paletteItems }];

  return (
    <Fullscreen scale={scale} className={exam ? 'is-strict' : ''}>
      <header className="exam-header">
        <div className="exam-heading">
          {exam ? (
            <span className="sx-proctor" title="Strict exam: leaving full screen or this window gives a warning">
              <ShieldCheck size={17} aria-hidden="true" />
              <span className="sx-live" aria-hidden="true" />
              <span className="sx-proctor-text">
                <b>Proctored</b>
                <em className={strict.warnings ? 'has-warn' : ''}>{strict.warnings}/{limit} warnings</em>
              </span>
            </span>
          ) : (
            <button type="button" className="exam-icon-btn" onClick={leave} title="Leave test" aria-label="Leave test">
              <LogOut size={17} />
            </button>
          )}
          <div style={{ minWidth: 0 }}>
            <h1 className="exam-title" title={test?.title}>{test?.title}</h1>
            <div className="exam-sub">
              <span className="exam-sub-pos">Question {index + 1} of {total}</span>
              <span className="exam-sub-count">{answered} answered</span>
              <span className={`save-state ${sync.failedCount ? 'is-failed' : ''}`} role="status">
                {sync.failedCount ? (
                  <button type="button" onClick={() => sync.flush()}>
                    <CloudOff size={13} /> {sync.failedCount} not saved · Retry
                  </button>
                ) : sync.pending ? (
                  <><Loader2 size={13} className="spin-icon" /> Saving</>
                ) : (
                  <><Check size={13} /> Saved</>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="exam-tools">
          {hasBoth && <LangSwitch lang={lang} onChange={setLang} />}
          <TextSize scale={scale} onChange={setScale} />

          <div className={`exam-timer ${timeTone}`} role="timer" aria-label={`Time left ${formatTime(timeLeft)}`}>
            <svg viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="15" className="timer-track" />
              <circle cx="18" cy="18" r="15" className="timer-fill" strokeDasharray={ringLength} strokeDashoffset={ringLength * (1 - Math.min(1, timeLeft / duration))} />
            </svg>
            <div>
              <strong>{formatTime(timeLeft)}</strong>
              <span>time left</span>
            </div>
          </div>

          <button type="button" className="btn-finish desktop-submit" onClick={() => setShowSubmit(true)}>
            <Send size={15} /> Submit
          </button>
          <button type="button" className="exam-icon-btn palette-toggle" onClick={() => setPaletteOpen(true)} aria-label="Open question list">
            <LayoutGrid size={18} />
          </button>
        </div>

        <div className="exam-progress" aria-hidden="true">
          <motion.div animate={{ width: `${total ? (answered / total) * 100 : 0}%` }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} />
        </div>
      </header>

      <div className="exam-body">
        <main className="exam-main">
          {sections.length > 1 && (
            <nav className="section-tabs" aria-label="Subjects">
              {sections.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  className={s.name === subjectOf(current) ? 'active' : ''}
                  onClick={() => openSection(s)}
                  style={{ '--done': `${s.total ? (s.answered / s.total) * 100 : 0}%` }}
                >
                  {s.name}<em>{s.answered}/{s.total}</em>
                  <i className="tab-meter" aria-hidden="true" />
                </button>
              ))}
            </nav>
          )}
          <div className="exam-scroll" ref={areaRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {!current ? (
              <div className="question-card"><p className="text-muted">No questions found in this test.</p></div>
            ) : (
              <AnimatePresence mode="wait" custom={position.dir} initial={false}>
                <motion.article
                  key={current.id}
                  className={`question-card ${isMarked ? 'is-marked' : ''}`}
                  custom={position.dir}
                  variants={slide}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                >
                  <div className="question-meta">
                    <span className="q-number">
                      <span className="q-label">Question</span> <b>{index + 1}</b><em> / {total}</em>
                    </span>
                    {sections.length > 1 && <span className="q-subject">{subjectOf(current)}</span>}
                    <span className="q-marks">+{current.marks || 1} mark{current.marks > 1 ? 's' : ''}</span>
                    <button type="button" className={`btn-flag ${isMarked ? 'active' : ''}`} onClick={toggleMark} aria-pressed={Boolean(isMarked)}>
                      <Flag size={14} fill={isMarked ? 'currentColor' : 'none'} />
                      <span>{isMarked ? 'Marked' : 'Mark for review'}</span>
                    </button>
                    <ReportQuestion question={current} attemptId={attemptId} context="exam" />
                  </div>

                  <QuestionBody en={current.question_text_en} hi={current.question_text_hi} lang={lang}>

                  <div className="options" role="radiogroup" aria-label="Options">
                    {current.options?.map((opt, i) => {
                      const selected = answers[current.id] === opt.key;
                      return (
                        <motion.button
                          key={opt.key}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`option ${selected ? 'selected' : ''}`}
                          onClick={() => choose(opt.key)}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          whileTap={{ scale: 0.99 }}
                          transition={{ delay: 0.05 + i * 0.05 }}
                        >
                          <span className="option-key">{opt.key}</span>
                          <Bilingual className="option-text" en={opt.text_en} hi={opt.text_hi} lang={lang} />
                          <span className="option-check" aria-hidden="true">
                            {selected && (
                              <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
                                <Check size={14} strokeWidth={3} />
                              </motion.span>
                            )}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                  {exam && (
                    <p className="sx-sheet-foot" aria-live="polite">
                      {answers[current.id] ? (
                        <><Check size={14} aria-hidden="true" /> Your answer: <b>{answers[current.id]}</b> · saved</>
                      ) : (
                        <>Choose one answer · <span className="hindi">एक उत्तर चुनें</span></>
                      )}
                    </p>
                  )}
                  </QuestionBody>
                </motion.article>
              </AnimatePresence>
            )}
          </div>

          <footer className="exam-footer">
            <button type="button" className="btn btn-ghost" onClick={clearChoice} disabled={!current || !answers[current.id]}>
              <Eraser size={15} /> <span className="footer-label">Clear choice</span>
            </button>
            <span className="footer-keys" aria-hidden="true">
              <kbd>←</kbd><kbd>→</kbd> move <kbd>A</kbd>–<kbd>D</kbd> answer <kbd>M</kbd> mark
            </span>
            <div className="footer-nav">
              <button type="button" className="btn btn-secondary" disabled={index === 0} onClick={() => goTo(index - 1)}>
                <ArrowLeft size={15} /> <span className="footer-label">Previous</span>
              </button>
              {index < total - 1 ? (
                <button type="button" className="btn btn-primary footer-next" onClick={() => goTo(index + 1)}>
                  {current && answers[current.id] ? 'Save & next' : 'Skip'} <ArrowRight size={15} />
                </button>
              ) : (
                <button type="button" className="btn-finish footer-next" onClick={() => setShowSubmit(true)}>
                  Review & submit <Send size={14} />
                </button>
              )}
            </div>
          </footer>
        </main>

        {paletteOpen && <div className="palette-backdrop" onClick={() => setPaletteOpen(false)} />}
        <aside className={`palette ${paletteOpen ? 'open' : ''}`} aria-label="Question list">
          <div className="palette-head">
            <h3>Answer sheet <small className="hindi">उत्तर पत्रक</small></h3>
            <button type="button" className="exam-icon-btn palette-close" onClick={() => setPaletteOpen(false)} aria-label="Close question list">
              <X size={16} />
            </button>
          </div>

          <div className="palette-counts">
            <div className="count is-answered"><strong>{answered}</strong><span>Answered</span></div>
            <div className="count is-marked"><strong>{markedCount}</strong><span>Marked</span></div>
            <div className="count"><strong>{total - answered}</strong><span>Left</span></div>
          </div>

          <div className="palette-meter" role="img" aria-label={`${answered} of ${total} answered`}>
            <div className="palette-meter-bar">
              <motion.span animate={{ width: `${total ? (answered / total) * 100 : 0}%` }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} />
            </div>
            <span>{total ? Math.round((answered / total) * 100) : 0}% done</span>
          </div>

          <div className="filter-chips palette-filters">
            {PALETTE_FILTERS.map((f) => (
              <button key={f.id} type="button" className={`filter-chip ${paletteFilter === f.id ? 'active' : ''}`} onClick={() => setPaletteFilter(f.id)}>
                {f.label}
              </button>
            ))}
          </div>

          <div className="palette-scroll" ref={paletteRef}>
            {paletteItems.length === 0 ? (
              <p className="palette-empty">No questions here.</p>
            ) : (
              paletteGroups.map((group) => (
                <div key={group.name} className="palette-group">
                  {group.name && <h4>{group.name}</h4>}
                  <div className="palette-grid">
                    {group.items.map(({ q, i }) => {
                      const state = answers[q.id] ? 'is-answered' : visited[q.id] ? 'is-seen' : '';
                      return (
                        <button
                          type="button"
                          key={q.id}
                          className={`pnum ${state} ${marked[q.id] ? 'is-marked' : ''} ${i === index ? 'is-current' : ''}`}
                          onClick={() => goTo(i)}
                          aria-label={`Question ${i + 1}${answers[q.id] ? ', answered' : ''}${marked[q.id] ? ', marked' : ''}`}
                          aria-current={i === index ? 'true' : undefined}
                        >
                          {i + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="palette-legend">
            <span><i className="pnum is-answered" /> Answered</span>
            <span><i className="pnum is-seen" /> Skipped</span>
            <span><i className="pnum is-marked" /> Marked</span>
            <span><i className="pnum" /> Not seen</span>
          </div>

          <button type="button" className="btn-finish palette-submit" onClick={() => { setPaletteOpen(false); setShowSubmit(true); }}>
            <Send size={15} /> Submit test
          </button>
        </aside>
      </div>

      <AnimatePresence>
        {exam && strict.lock && !submitting && (
          <StrictLock
            key="lock"
            lock={strict.lock}
            warnings={strict.warnings}
            limit={limit}
            timeText={formatTime(timeLeft)}
            online={strict.online}
            onResume={strict.resume}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSubmit && (
          <motion.div className="exam-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              className="submit-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="submit-title"
              initial={{ opacity: 0, scale: 0.92, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            >
              <div className="submit-ring" aria-hidden="true">
                <svg viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="52" className="submit-ring-track" />
                  <motion.circle
                    cx="60"
                    cy="60"
                    r="52"
                    className="submit-ring-fill"
                    strokeDasharray={2 * Math.PI * 52}
                    initial={{ strokeDashoffset: 2 * Math.PI * 52 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 52 * (1 - (total ? answered / total : 0)) }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                  />
                </svg>
                <div>
                  <strong>{answered}<small>/{total}</small></strong>
                  <span>answered</span>
                </div>
              </div>
              <h2 id="submit-title">Submit your test?</h2>
              <p className="text-muted">
                {total - answered > 0
                  ? `You still have ${formatTime(timeLeft)} left. Once submitted, answers cannot be changed.`
                  : `All questions are answered and ${formatTime(timeLeft)} is left. Once submitted, answers cannot be changed.`}
              </p>
              {total - answered > 0 && (
                <div className="submit-warn">
                  <AlertTriangle size={16} />
                  <span>{total - answered} question{total - answered > 1 ? 's are' : ' is'} still unanswered.</span>
                </div>
              )}
              <div className="palette-counts submit-counts">
                <div className="count is-answered"><strong>{answered}</strong><span>Answered</span></div>
                <div className="count is-marked"><strong>{markedCount}</strong><span>Marked</span></div>
                <div className="count"><strong>{total - answered}</strong><span>Unanswered</span></div>
              </div>
              <div className="submit-actions">
                <button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => setShowSubmit(false)}>
                  Continue test
                </button>
                <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => submit(false)}>
                  {submitting ? 'Submitting…' : 'Yes, submit'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Fullscreen>
  );
}
