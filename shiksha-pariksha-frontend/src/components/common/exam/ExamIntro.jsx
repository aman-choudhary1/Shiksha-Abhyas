import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Clock, Flag, Keyboard, Languages, Play, PlayCircle, RotateCcw, Save, Target } from 'lucide-react';
import ExamTour from './ExamTour';

const TOUR_SEEN = 'sp_exam_tour_seen';

const RULES = [
  { icon: Clock, text: 'The timer starts when you press Start and keeps running even if you close the page.', hi: 'Start दबाते ही समय शुरू होगा और पेज बंद करने पर भी चलता रहेगा।' },
  { icon: Save, text: 'Every answer is saved automatically. The test submits itself when time is over.', hi: 'हर उत्तर अपने आप सेव होता है। समय पूरा होने पर टेस्ट अपने आप जमा हो जाएगा।' },
  { icon: Flag, text: 'Use "Mark for review" to come back to a question later.', hi: 'किसी प्रश्न पर बाद में लौटने के लिए "Mark for review" दबाएँ।' },
  { icon: Languages, text: 'You can read questions in English, Hindi, or both.', hi: 'प्रश्न अंग्रेज़ी, हिंदी या दोनों में पढ़ें। A− / A+ से अक्षर छोटे-बड़े करें।' },
  { icon: Keyboard, text: 'Keyboard: ← → to move, A B C D to answer, M to mark.', hi: 'मोबाइल पर बाएँ-दाएँ स्वाइप करें।' },
];

/* A small answer sheet on the ink panel; bubbles fill in one by one */
const SHEET = [1, 3, 0, 2];
function IntroSheet() {
  const reduce = useReducedMotion();
  return (
    <div className="intro-omr" aria-hidden="true">
      {SHEET.map((answer, row) => (
        <div className="intro-omr-row" key={row}>
          <span className="intro-omr-num">{row + 1}</span>
          {['A', 'B', 'C', 'D'].map((k, col) => (
            <span key={k} className={`intro-omr-bubble k-${k}`}>
              {col === answer && (
                <motion.i
                  initial={reduce ? false : { scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.6 + row * 0.25, type: 'spring', stiffness: 420, damping: 22 }}
                />
              )}
              <b>{k}</b>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/* Instructions shown before the clock starts */
export default function ExamIntro({ test, starting, onStart, onBack }) {
  const resuming = test?.my_status === 'in_progress';
  // The guide opens by itself before the very first test on this device
  const [tour, setTour] = useState(() => !resuming && !localStorage.getItem(TOUR_SEEN));
  const closeTour = () => { localStorage.setItem(TOUR_SEEN, '1'); setTour(false); };
  return (
    <div className="exam-center">
      <AnimatePresence>
        {tour && <ExamTour onClose={closeTour} onFinish={() => { closeTour(); if (!starting) onStart(); }} finishLabel={resuming ? 'Resume test' : 'Start test'} />}
      </AnimatePresence>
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
          <IntroSheet />
          <p className="intro-wish">शुभकामनाएँ! All the best.</p>
        </div>

        <motion.button
          type="button"
          className="intro-guide"
          onClick={() => setTour(true)}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <span className="intro-guide-icon"><PlayCircle size={24} /></span>
          <span>
            <strong>How to take the test · 1-minute guide</strong>
            <small className="hindi">टेस्ट कैसे दें, देखकर सीखें</small>
          </span>
          <span className="intro-guide-go">Watch</span>
        </motion.button>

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
                <div>
                  {r.text}
                  <small className="hindi">{r.hi}</small>
                </div>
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
