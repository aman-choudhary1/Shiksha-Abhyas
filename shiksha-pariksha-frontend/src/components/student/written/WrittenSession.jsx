import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Lightbulb, LogOut, Play, Volume2, VolumeX } from 'lucide-react';
import api from '../../../services/api';
import Fullscreen from '../../common/exam/Fullscreen';
import Bilingual from '../../common/exam/QuestionText';
import { LangSwitch, TextSize } from '../../common/exam/ReadingTools';
import useExamPrefs from '../../common/exam/useExamPrefs';
import { canSpeak, speak, speakAll, stopSpeaking } from '../../common/exam/speak';
import { useToast } from '../../ui/Feedback';
import VidyaAvatar from '../../common/exam/VidyaAvatar';
import VidyaTutor from '../../common/exam/VidyaTutor';
import { examMinutes, marksText, WORD_LIMIT } from './vidya';

const CLOSING = {
  en: 'That is the complete answer. Now compare it with your copy and mark yourself.',
  hi: 'पूरा उत्तर यही है। अब अपनी कॉपी से मिलाइए और खुद अंक दीजिए।',
};

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* Moves through the questions of one subject */
export default function WrittenSession({ slots, startKey, onMarked, onExit, backLabel = 'Back to the paper' }) {
  const prefs = useExamPrefs();
  const [index, setIndex] = useState(() => Math.max(0, slots.findIndex((s) => s.key === startKey)));
  const [choice, setChoice] = useState(0);
  const areaRef = useRef(null);

  const slot = slots[index];
  const summary = slot.choices[choice] || slot.choices[0];

  const go = (i) => {
    stopSpeaking();
    setIndex(i);
    setChoice(0);
    areaRef.current?.scrollTo({ top: 0 });
  };

  return (
    <Fullscreen scale={prefs.scale}>
      <header className="exam-header">
        <div className="exam-heading">
          <button type="button" className="exam-icon-btn" onClick={onExit} title={backLabel} aria-label={backLabel}>
            <LogOut size={17} />
          </button>
          <div style={{ minWidth: 0 }}>
            <h1 className="exam-title">{summary.subject.replace(/^Class \d+ /, '')} · {slot.label}</h1>
            <div className="exam-sub"><span>{index + 1} of {slots.length} · {slot.marks} mark{slot.marks > 1 ? 's' : ''}</span></div>
          </div>
        </div>
        <div className="exam-tools">
          <LangSwitch lang={prefs.lang} onChange={prefs.setLang} />
          <TextSize scale={prefs.scale} onChange={prefs.setScale} />
        </div>
        <div className="exam-progress" aria-hidden="true">
          <motion.div animate={{ width: `${((index + 1) / slots.length) * 100}%` }} />
        </div>
      </header>

      <main className="exam-main practice-main">
        <div className="exam-scroll vd-scroll" ref={areaRef}>
          <Workspace
            key={summary.id}
            id={summary.id}
            slot={slot}
            choice={choice}
            onChoice={(i) => { stopSpeaking(); setChoice(i); }}
            lang={prefs.lang}
            onMarked={onMarked}
          />
        </div>
        <footer className="exam-footer">
          <button type="button" className="btn btn-secondary" onClick={() => go(index - 1)} disabled={index === 0}>
            <ArrowLeft size={15} /> Previous
          </button>
          <button type="button" className="btn btn-primary footer-next" onClick={() => (index === slots.length - 1 ? onExit() : go(index + 1))}>
            {index === slots.length - 1 ? backLabel : 'Next question'} <ArrowRight size={15} />
          </button>
        </footer>
      </main>
    </Fullscreen>
  );
}

/* One question: the answer sheet on the left, Vidya on the right */
function Workspace({ id, slot, choice, onChoice, lang, onMarked }) {
  const toast = useToast();
  const [q, setQ] = useState(null);
  const [failed, setFailed] = useState('');
  const [hints, setHints] = useState(0);
  const [lines, setLines] = useState(0); // lines of the model answer on show
  const [ticked, setTicked] = useState([]);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);
  const [voice, setVoice] = useState(() => localStorage.getItem('sp_coach_voice') === 'on');
  const [seconds, setSeconds] = useState(0);
  const [lesson, setLesson] = useState(false);
  const lineRef = useRef(null);
  const checkRef = useRef(null);

  useEffect(() => {
    let live = true;
    api.get(`/student/written/${id}`)
      .then((res) => live && setQ(res.data.data))
      .catch((err) => live && setFailed(err.response?.data?.message || 'Could not load this question. Go back and try again.'));
    return () => { live = false; stopSpeaking(); };
  }, [id]);

  const total = q?.answer.length || 0;
  const checking = total > 0 && lines >= total;

  useEffect(() => {
    if (!q || checking || lesson) return undefined;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [q, checking, lesson]);

  // keep the newest line in view
  useEffect(() => { if (lines && !checking) lineRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [lines, checking]);
  // on a narrow screen the checklist sits below the answer
  useEffect(() => { if (checking && window.innerWidth <= 900) checkRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [checking]);

  const say = useCallback((item) => { if (voice) speak(item, lang); }, [voice, lang]);

  if (failed) return <p className="vd-failed" role="alert">{failed}</p>;
  if (!q) return <p className="vd-loading">Opening the question…</p>;

  const score = ticked.reduce((sum, i) => sum + q.points[i].marks, 0);
  const stage = saved ? 2 : checking ? 1 : 0;

  const hint = () => { say(q.hints[hints]); setHints((n) => n + 1); };
  const oneLine = () => { say(q.answer[lines]); setLines((n) => n + 1); };
  const readAll = () => speakAll(q.answer, lang);

  const toggleVoice = () => {
    const on = !voice;
    setVoice(on);
    localStorage.setItem('sp_coach_voice', on ? 'on' : 'off');
    if (!on) stopSpeaking();
  };

  const toggle = (i) => {
    setSaved(null);
    setTicked((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]));
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.post(`/student/written/${id}/mark`, { ticked });
      setSaved(res.data.data);
      onMarked();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save your marks. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="vd-work">
      <article className="vd-sheet">
        {slot.choices.length > 1 && (
          <div className="vd-or" role="group" aria-label="Answer either one">
            {slot.choices.map((c, i) => (
              <button key={c.id} type="button" className={i === choice ? 'active' : ''} onClick={() => onChoice(i)} aria-pressed={i === choice}>
                Question {i === 0 ? 'A' : 'B'}
              </button>
            ))}
            <span className="hindi">कोई एक कीजिए (अथवा)</span>
          </div>
        )}

        <div className="vd-question">
          <Bilingual en={q.text_en} hi={q.text_hi} lang={lang} />
          <span className="vd-margin" aria-label={`${q.marks} marks`}>{q.marks}</span>
        </div>

        {q.table_data && (
          <div className="vd-table">
            <table>
              <tbody>
                {q.table_data.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => {
                      const content = typeof cell === 'string' ? cell : <Bilingual en={cell.en} hi={cell.hi} lang={lang} />;
                      return c === 0 ? <th key={c} scope="row">{content}</th> : <td key={c}>{content}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {lines > 0 ? (
          <section className="vd-answer" aria-label="Model answer" aria-live="polite">
            <h2>Model answer</h2>
            {q.answer.slice(0, lines).map((a, i) => (
              <motion.div key={i} className="vd-line" ref={i === lines - 1 ? lineRef : null} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: checking ? i * 0.05 : 0 }}>
                <Bilingual en={a.en} hi={a.hi} lang={lang} />
              </motion.div>
            ))}
          </section>
        ) : (
          <div className="vd-ruled" aria-hidden="true">
            <span className="hindi">अपनी कॉपी में लिखिए</span>
          </div>
        )}
      </article>

      <aside className="vd-panel" ref={checkRef}>
        <header className="vd-who">
          <VidyaAvatar size={38} />
          <div>
            <strong>Vidya <span className="hindi">विद्या</span></strong>
            <small>Your study guide</small>
          </div>
          {canSpeak && (
            <button type="button" className={`vd-voice ${voice ? 'is-on' : ''}`} onClick={toggleVoice} aria-pressed={voice}>
              {voice ? <Volume2 size={15} /> : <VolumeX size={15} />} {voice ? 'Voice on' : 'Voice off'}
            </button>
          )}
        </header>

        <ol className="vd-steps">
          {['Write', 'Check', 'Saved'].map((name, i) => (
            <li key={name} className={i === stage ? 'is-now' : i < stage ? 'is-past' : ''} aria-current={i === stage ? 'step' : undefined}>
              <span>{i < stage ? <Check size={12} strokeWidth={3} /> : i + 1}</span> {name}
            </li>
          ))}
        </ol>

        {!checking ? (
          <>
            <button type="button" className="vd-explain" onClick={() => { stopSpeaking(); setLesson(true); }}>
              <Play size={15} /> Explain it to me
            </button>
            <div className="vd-say">
              <p>Write your answer in your notebook first. If you get stuck, ask me.</p>
              <p className="hindi">पहले उत्तर कॉपी में लिखिए। अटकें तो मुझसे पूछिए।</p>
            </div>

            <div className="vd-facts">
              <span><b>{clock(seconds)}</b> your time</span>
              <span><b>{examMinutes(q.marks)} min</b> in the exam</span>
              {q.subject.includes('Science') && WORD_LIMIT[q.marks] && <span><b>{WORD_LIMIT[q.marks]}</b></span>}
            </div>

            {q.hints.slice(0, hints).map((h, i) => (
              <motion.div key={i} className="vd-say is-hint" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                <Lightbulb size={15} aria-hidden="true" />
                <Bilingual en={h.en} hi={h.hi} lang={lang} />
              </motion.div>
            ))}

            <div className="vd-actions">
              <button type="button" className="vd-primary" onClick={() => setLines(total)}>I have written it, show the answer</button>
              {hints < q.hints.length && (
                <button type="button" className="vd-quiet" onClick={hint}>{hints ? 'One more hint' : 'Give me a hint'}</button>
              )}
              <button type="button" className="vd-quiet" onClick={oneLine}>{lines ? 'Show the next line' : 'I am stuck, show one line'}</button>
            </div>
          </>
        ) : (
          <>
            <div className="vd-say">
              <p>Compare your copy with the answer. Tick only what you actually wrote.</p>
              <p className="hindi">अपनी कॉपी मिलाइए। जो आपने लिखा है, उसी पर निशान लगाइए।</p>
            </div>
            {canSpeak && (
              <button type="button" className="vd-listen" onClick={readAll}><Volume2 size={15} /> Read the answer to me</button>
            )}

            <ul className="vd-points">
              {q.points.map((p, i) => {
                const on = ticked.includes(i);
                return (
                  <li key={i}>
                    <label className={on ? 'is-on' : ''}>
                      <input type="checkbox" checked={on} onChange={() => toggle(i)} />
                      <span className="vd-box" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path d="M4 13.5c2.200 1.400 3.800 3.200 5 5.200C12.200 12 16 7.500 21 4.500" /></svg>
                      </span>
                      <Bilingual en={p.en} hi={p.hi} lang={lang} />
                      <em>{marksText(p.marks)}</em>
                    </label>
                  </li>
                );
              })}
            </ul>

            <div className="vd-score">
              <span className="vd-circle" aria-live="polite">
                <b>{marksText(score)}</b><i>{q.marks}</i>
              </span>
              <button type="button" className="vd-primary" onClick={save} disabled={saving || saved !== null}>
                {saved ? 'Marks saved' : saving ? 'Saving…' : 'Save my marks'}
              </button>
            </div>

            {saved && (
              <div className="vd-say" role="status">
                {saved.marks_awarded === saved.marks ? (
                  <><p>Full marks. Well written!</p><p className="hindi">पूरे अंक! बहुत बढ़िया लिखा।</p></>
                ) : saved.marks_awarded > 0 ? (
                  <><p>Good start. Write the points you missed once more.</p><p className="hindi">अच्छी शुरुआत। जो बिंदु छूटे, उन्हें एक बार और लिखिए।</p></>
                ) : (
                  <><p>That is all right. Read the answer, close it and write it again.</p><p className="hindi">कोई बात नहीं। उत्तर पढ़िए और बिना देखे फिर लिखिए।</p></>
                )}
              </div>
            )}
          </>
        )}

        {!q.verified && <p className="vd-note">This answer has not been checked by a teacher yet.</p>}
      </aside>

      {lesson && (
        <VidyaTutor
          question={{ en: q.text_en, hi: q.text_hi }}
          hints={q.hints}
          steps={q.answer}
          verified={q.verified}
          closing={CLOSING}
          lang={lang}
          onClose={(solved) => { setLesson(false); if (solved) setLines(total); }}
        />
      )}
    </div>
  );
}
