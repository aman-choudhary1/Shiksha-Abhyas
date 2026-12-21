import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb, Volume2, VolumeX, ChevronRight, GraduationCap } from 'lucide-react';
import api from '../../../services/api';
import Bilingual from './QuestionText';
import { canSpeak, speak, stopSpeaking } from './speak';
import './SolutionCoach.css';

/*
 * "I don't know how to solve this": one hint at a time, then one step at a time,
 * so the student gets to try again after each. Each line can also be read aloud.
 */
export default function SolutionCoach({ role, questionId, lang }) {
  const [solution, setSolution] = useState(null);
  const [shown, setShown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [voice, setVoice] = useState(() => localStorage.getItem('sp_coach_voice') === 'on');

  const endRef = useRef(null);

  useEffect(() => () => stopSpeaking(), []);
  // keep the newest line and the button in view, above the footer
  useEffect(() => { if (shown) endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [shown]);

  const items = solution
    ? [
      ...solution.hints.map((t, i) => ({ ...t, kind: 'hint', n: i + 1 })),
      ...solution.steps.map((t, i) => ({ ...t, kind: 'step', n: i + 1 })),
    ]
    : [];
  const next = items[shown];

  const say = useCallback((item) => speak(item, lang), [lang]);

  const open = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/${role}/practice/solution/${questionId}`);
      const data = res.data.data;
      setSolution(data);
      setShown(1);
      const first = data.hints[0] || data.steps[0];
      if (voice && first) say(first);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load the solution. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const reveal = () => {
    if (voice) say(next);
    setShown((n) => n + 1);
  };

  const toggleVoice = () => {
    const on = !voice;
    setVoice(on);
    localStorage.setItem('sp_coach_voice', on ? 'on' : 'off');
    if (!on) stopSpeaking();
    else if (items[shown - 1]) say(items[shown - 1]);
  };

  if (!solution) {
    return (
      <div className="coach-start">
        <button type="button" className="coach-open" onClick={open} disabled={loading}>
          <GraduationCap size={17} />
          <span>{loading ? 'Loading…' : 'How do I solve this?'}</span>
          <span className="hindi">कैसे हल करें?</span>
        </button>
        {error && <p className="coach-error" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <section className="coach" aria-label="Step by step help">
      <header className="coach-head">
        <h3><GraduationCap size={17} /> Solve it step by step</h3>
        {canSpeak && (
          <button type="button" className={`coach-voice ${voice ? 'is-on' : ''}`} onClick={toggleVoice} aria-pressed={voice}>
            {voice ? <Volume2 size={15} /> : <VolumeX size={15} />} {voice ? 'Voice on' : 'Voice off'}
          </button>
        )}
      </header>

      <ol className="coach-list" aria-live="polite">
        {items.slice(0, shown).map((item) => (
          <li key={`${item.kind}${item.n}`} className={`coach-item is-${item.kind}`}>
            <span className="coach-mark" aria-hidden="true">{item.kind === 'hint' ? <Lightbulb size={15} /> : item.n}</span>
            <div>
              <span className="coach-kind">{item.kind === 'hint' ? `Hint ${item.n}` : `Step ${item.n}`}</span>
              <Bilingual en={item.en} hi={item.hi} lang={lang} />
            </div>
            {canSpeak && (
              <button type="button" className="coach-say" onClick={() => say(item)} aria-label={`Read ${item.kind} ${item.n} aloud`}>
                <Volume2 size={15} />
              </button>
            )}
          </li>
        ))}
      </ol>

      {next ? (
        <button type="button" className="btn btn-primary btn-sm coach-next" onClick={reveal}>
          {next.kind === 'hint' ? 'Another hint' : next.n === 1 ? 'Show the first step' : 'Next step'} <ChevronRight size={14} />
        </button>
      ) : (
        <p className="coach-done">That is the full solution. Now pick your answer.</p>
      )}
      {!solution.verified && <p className="coach-note">Demo solution: a teacher has not checked it yet.</p>}
      <div ref={endRef} />
    </section>
  );
}
