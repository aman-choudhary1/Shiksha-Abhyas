import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Check, ClipboardList, Clock, FileDown, Loader2, MinusCircle, RotateCcw, ShieldAlert, ShieldCheck, Target, Trophy, X } from 'lucide-react';
import useResultDownload from './useResultDownload';
import { ScoreRing } from '../../ui/Charts';
import { HeroDeco } from '../../ui/Hero';
import ReviewList from './ReviewList';
import SubjectBreakdown from './SubjectBreakdown';
import { statusOf } from './reviewStatus';
import { scoreTotal, skipNote } from '../../../utils/fairScore';

const CONFETTI_COLORS = ['#5F63EA', '#059669', '#D97706', '#E11D48', '#0284C7', '#B58CF8'];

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

export default function ExamResult({ result, test, questions, lang, role, onResults, onTests, onPractice }) {
  const { download, busyId } = useResultDownload(role);
  // The server review has everything; the loaded questions fill any gap
  const rows = useMemo(() => {
    const byId = new Map(questions.map((q) => [String(q.id), q]));
    return (result.review || []).map((r) => ({ ...byId.get(String(r.question_id)), ...r }));
  }, [result, questions]);

  const count = (id) => rows.filter((r) => statusOf(r) === id).length;
  const pct = Math.round(Number(result.percentage) || 0);
  // An exam cannot be taken again, so its message does not talk about the next attempt
  const v = result.isExam && pct < 60 ? { ...verdict(pct), text: 'Go through the answers below to see where the marks were lost.' } : verdict(pct);
  const time = result.timeTakenSec || 0;

  const stats = [
    { icon: Target, label: 'Marks', value: `${result.score}/${scoreTotal(result)}`, tone: 'primary' },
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
            <HeroDeco />
            <div className="hero-copy">
              <div className="hero-date">{result.isExam ? 'Exam submitted' : 'Test submitted'} · {test?.title}</div>
              <h1>
                {pct >= 60 ? <Trophy size={24} /> : <BarChart3 size={24} />} {v.title}
              </h1>
              <p>{v.text}</p>
              {skipNote(result) && <p className="hero-skip">{skipNote(result)}</p>}
              <div className="hero-actions">
                {count('wrong') > 0 && (
                  <button type="button" className="btn btn-hero" onClick={onPractice}><RotateCcw size={15} /> Practise wrong questions</button>
                )}
                <button type="button" className="btn btn-hero-ghost" onClick={() => download(result.attemptId)} disabled={Boolean(busyId)}>
                  {busyId ? <Loader2 size={15} className="spin-icon" /> : <FileDown size={15} />} Download result PDF
                </button>
                <button type="button" className="btn btn-hero-ghost" onClick={onTests}><ClipboardList size={15} /> {result.isExam ? 'Exam Centre' : 'More tests'}</button>
                <button type="button" className="btn btn-hero-ghost" onClick={onResults}><BarChart3 size={15} /> All results</button>
              </div>
            </div>
            <div className="hero-aside"><ScoreRing value={pct} size={140} label="Score" /></div>
          </div>
        </motion.section>

        {result.isExam && (
          <div className={`exam-proctor-note ${result.submitReason === 'violations' ? 'is-bad' : result.violations ? 'is-warn' : ''}`} role="note">
            {result.submitReason === 'violations' ? <ShieldAlert size={18} /> : <ShieldCheck size={18} />}
            <span>
              {result.submitReason === 'violations'
                ? `The paper was submitted by the system after ${result.violations} warnings for leaving the exam.`
                : result.submitReason === 'time'
                  ? 'Time was over, so the paper was submitted.'
                  : 'You submitted the exam.'}
              {' '}Warnings: <b>{result.violations || 0}</b>. This exam cannot be taken again.
            </span>
          </div>
        )}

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

        <SubjectBreakdown rows={rows} />
        <ReviewList rows={rows} lang={lang} attemptId={result.attemptId} role={role} />
      </div>
    </div>
  );
}
