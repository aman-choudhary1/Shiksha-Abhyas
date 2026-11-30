import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Clock, Flag, Keyboard, Languages, Play, RotateCcw, Save, Target } from 'lucide-react';

const RULES = [
  { icon: Clock, text: 'The timer starts when you press Start and keeps running even if you close the page.' },
  { icon: Save, text: 'Every answer is saved automatically. The test submits itself when time is over.' },
  { icon: Flag, text: 'Use "Mark for review" to come back to a question later.' },
  { icon: Languages, text: 'You can read questions in English, Hindi, or both.' },
  { icon: Keyboard, text: 'Keyboard: ← → to move, A B C D to answer, M to mark.' },
];

/* Instructions shown before the clock starts */
export default function ExamIntro({ test, starting, onStart, onBack }) {
  const resuming = test?.my_status === 'in_progress';
  return (
    <div className="exam-center">
      <motion.div
        className="intro-card"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="intro-head">
          <span className="intro-tag">{test?.subject_name || 'Practice test'}</span>
          <h1>{test?.title || 'Practice test'}</h1>
          {test?.description && <p>{test.description}</p>}
          {test && (
            <div className="intro-facts">
              <div><Clock size={18} /><strong>{test.duration_mins}</strong><span>minutes</span></div>
              <div><Target size={18} /><strong>{test.total_marks}</strong><span>total marks</span></div>
            </div>
          )}
        </div>

        <ul className="intro-rules">
          {RULES.map((r, i) => {
            const RuleIcon = r.icon;
            return (
              <motion.li
                key={r.text}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.07 }}
              >
                <span><RuleIcon size={15} /></span>
                {r.text}
              </motion.li>
            );
          })}
        </ul>

        <div className="intro-actions">
          <button type="button" className="btn btn-secondary" onClick={onBack} disabled={starting}>
            <ArrowLeft size={15} /> Back
          </button>
          <button type="button" className="btn btn-primary intro-start" onClick={onStart} disabled={starting}>
            {resuming ? <RotateCcw size={15} /> : <Play size={15} />}
            {starting ? 'Preparing paper…' : resuming ? 'Resume test' : 'Start test'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
