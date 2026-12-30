import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AppWindow, CalendarX2, CheckCircle2, Clock, Expand, FileBarChart2, HelpCircle, Play, RotateCcw,
  ShieldAlert, ShieldCheck, Target,
} from 'lucide-react';
import api from '../../services/api';
import { EmptyState, SkeletonList } from '../ui/Layout';
import { useToast } from '../ui/Feedback';
import { formatDate } from '../../utils/format';
import './ExamCentre.css';

const HOW = { manual: 'Submitted by you', time: 'Submitted when time was over', violations: 'Submitted after too many warnings' };

function stateOf(e, now) {
  if (e.my_status === 'in_progress') return 'running';
  if (e.my_status) return 'done';
  if (e.expires_at && new Date(e.expires_at).getTime() < now) return 'closed';
  return 'ready';
}

export default function ExamCentre() {
  const navigate = useNavigate();
  const toast = useToast();
  const reduce = useReducedMotion();
  const [exams, setExams] = useState([]);
  const [limit, setLimit] = useState(3);
  const [loading, setLoading] = useState(true);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    api.get('/teacher/exams')
      .then((res) => {
        if (!active) return;
        setExams(res.data.data?.exams || []);
        setLimit(res.data.data?.warningLimit || 3);
      })
      .catch((err) => active && toast.error(err.response?.data?.message || 'Could not load exams'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [toast]);

  const open = (e) => navigate(`/teacher/exam-centre/${e.id}`);
  const ready = exams.filter((e) => stateOf(e, now) !== 'done' && stateOf(e, now) !== 'closed').length;

  return (
    <div className="fade-up ec">
      <section className="ec-hero">
        <div className="ec-hero-copy">
          <span className="ec-kicker"><ShieldCheck size={15} /> परीक्षा केंद्र</span>
          <h1>Exam Centre</h1>
          <p>Real exams, taken the way a real exam hall runs them: full screen, one attempt, and the clock never stops.</p>
          <p className="hindi">यहाँ परीक्षा असली परीक्षा की तरह होती है: पूरी स्क्रीन, केवल एक बार, और समय रुकता नहीं।</p>
        </div>
        <ul className="ec-hero-rules" aria-label="How the exam works">
          <li><Expand size={18} /><span><b>Full screen</b> from start to submit</span></li>
          <li><AppWindow size={18} /><span><b>Leaving</b> the window gives a warning</span></li>
          <li><ShieldAlert size={18} /><span><b>{limit} warnings</b> submit the paper</span></li>
        </ul>
        <div className="ec-hero-count" aria-label={`${ready} exams open`}>
          <strong>{loading ? '–' : ready}</strong>
          <span>{ready === 1 ? 'exam open' : 'exams open'}</span>
        </div>
      </section>

      {loading ? (
        <div className="ec-grid">
          {[0, 1, 2].map((i) => <div key={i} className="ec-ticket"><SkeletonList rows={3} height={22} /></div>)}
        </div>
      ) : exams.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ShieldCheck}
            title="No exams right now"
            message="When an exam is scheduled for teachers, it will appear here. Practice tests are in Practice Tests."
            action={<button type="button" className="btn btn-secondary" onClick={() => navigate('/teacher/tests')}>Go to practice tests</button>}
          />
        </div>
      ) : (
        <div className="ec-grid">
          {exams.map((e, i) => {
            const st = stateOf(e, now);
            const pct = e.percentage == null ? null : Math.round(Number(e.percentage));
            return (
              <motion.article
                key={e.id}
                className={`ec-ticket is-${st}`}
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="ec-ticket-head">
                  <span className="ec-subject">{e.subject_name || 'All subjects'}</span>
                  {st === 'ready' && <span className="ec-chip is-ready"><span className="ec-dot" /> Open</span>}
                  {st === 'running' && <span className="ec-chip is-running">Not finished</span>}
                  {st === 'done' && <span className="ec-chip is-done"><CheckCircle2 size={12} /> Taken</span>}
                  {st === 'closed' && <span className="ec-chip is-closed"><CalendarX2 size={12} /> Closed</span>}
                </div>
                <h2>{e.title}</h2>
                {e.description && <p className="ec-desc">{e.description}</p>}

                <div className="ec-facts">
                  <span><Clock size={14} /> {e.duration_mins} min</span>
                  <span><HelpCircle size={14} /> {e.question_count} questions</span>
                  <span><Target size={14} /> {e.total_marks} marks</span>
                </div>

                <div className="ec-perf" aria-hidden="true" />

                {st === 'done' ? (
                  <div className="ec-result">
                    <div className="ec-score">
                      <strong>{pct ?? '—'}<small>%</small></strong>
                      <span>{e.score}/{e.total_marks} marks</span>
                    </div>
                    <div className="ec-result-meta">
                      <span className={e.violations ? 'has-warn' : ''}>
                        <ShieldAlert size={13} /> {e.violations || 0} warning{e.violations === 1 ? '' : 's'}
                      </span>
                      <span>{HOW[e.submit_reason] || 'Submitted'}{e.submitted_at ? ` · ${formatDate(e.submitted_at)}` : ''}</span>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(`/teacher/results/${e.my_attempt_id}`)}>
                      <FileBarChart2 size={14} /> View result
                    </button>
                  </div>
                ) : st === 'closed' ? (
                  <p className="ec-foot-note">This exam closed on {formatDate(e.expires_at)}.</p>
                ) : st === 'running' ? (
                  <div className="ec-action">
                    <p className="ec-foot-note is-warn">
                      You left before submitting. Going back counts as one warning{e.violations ? ` (you have ${e.violations} of ${limit})` : ''}.
                    </p>
                    <button type="button" className="ec-go is-warn" onClick={() => open(e)}>
                      <RotateCcw size={16} /> Resume exam
                    </button>
                  </div>
                ) : (
                  <div className="ec-action">
                    <p className="ec-foot-note">One attempt only. Read the rules on the next screen.</p>
                    <button type="button" className="ec-go" onClick={() => open(e)}>
                      <Play size={16} /> Read rules & start
                    </button>
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
